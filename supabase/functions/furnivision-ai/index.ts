/**
 * FurniVision AI — server-side Edge Function.
 *
 * SECURITY INVARIANTS
 *  - AI provider credentials are read from Supabase secrets via Deno.env and
 *    never leave this function. No key is ever returned to the browser.
 *  - Every request must carry a valid Supabase user JWT; it is verified here,
 *    not trusted from the client.
 *  - Supabase clients are created with the caller's JWT, so existing RLS is
 *    the authoritative authorisation layer for catalog and storage access.
 *  - Recommendations are restricted to product ids that came from the live
 *    catalog query in this same request. Invented products are dropped.
 */

import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  AI_FUNCTION_NAME,
  buildRecommendationPrompt,
  buildRoomAnalysisPrompt,
  parseRecommendationOutput,
  parseRoomAnalysisOutput,
  sanitizeText,
  validateRecommendationRequest,
  validateRoomAnalysisRequest,
  isSafeHttpHeaderValue,
  isSafeHttpUrl,
  type AiErrorEnvelope,
  type CatalogItem,
  type RecommendationResponse,
  type RoomAnalysisResponse,
} from './contracts.ts';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function fail(status: number, code: string, message: string): Response {
  const envelope: AiErrorEnvelope = { code, message };
  return json(envelope, status);
}

function env(name: string): string {
  return (Deno.env.get(name) ?? '').trim();
}

function mapCatalogItem(row: Record<string, unknown>): CatalogItem {
  const category = row.category as { name?: string } | null | undefined;
  const manufacturer = row.manufacturer as { business_name?: string } | null | undefined;
  const width = Number(row.width ?? 0) || 0;
  const height = Number(row.height ?? 0) || 0;
  const depth = Number(row.depth ?? 0) || 0;
  const dimensions = width && height && depth ? `${width} x ${depth} x ${height} cm` : null;

  return {
    id: String(row.id ?? ''),
    name: sanitizeText(row.name, 160),
    category: sanitizeText(category?.name, 80) || 'General Furniture',
    price: Number(row.price ?? 0) || 0,
    material: sanitizeText(row.material, 160) || null,
    dimensions,
    description: sanitizeText(row.description, 400) || null,
    city: sanitizeText(row.city, 80),
    manufacturer: sanitizeText(manufacturer?.business_name, 120) || 'Verified Workshop',
    stockStatus: sanitizeText(row.stock_status, 32) || 'in_stock',
  };
}

interface LlmConfig {
  apiKey: string;
  apiUrl: string;
  textModel: string;
  visionModel: string;
}

const DEFAULT_AI_API_URL = 'https://api.openai.com/v1/chat/completions';

/**
 * Validates configuration BEFORE fetch() builds any header. A secret that
 * contains CR/LF or non-ASCII characters would otherwise make Deno's fetch
 * throw "failed to parse header value". Only a safe, non-secret description is
 * returned to the caller; the credential itself is never logged or echoed.
 */
function validateAiConfiguration(): { valid: boolean; message: string } {
  const apiKey = env('AI_API_KEY');
  if (!apiKey) {
    return {
      valid: false,
      message: 'AI credentials are not configured. Ask the administrator to set the AI_API_KEY Supabase secret.',
    };
  }
  if (!isSafeHttpHeaderValue(apiKey)) {
    return {
      valid: false,
      message:
        'The configured AI credential contains characters that are not valid in an HTTP header ' +
        '(line breaks, whitespace or non-ASCII characters). Re-set the AI_API_KEY secret with a single-line value.',
    };
  }
  if (!isSafeHttpUrl(env('AI_API_URL') || DEFAULT_AI_API_URL)) {
    return { valid: false, message: 'AI_API_URL is not a valid HTTP(S) URL.' };
  }
  return { valid: true, message: '' };
}

function readLlmConfig(): LlmConfig | null {
  const apiKey = env('AI_API_KEY');
  if (!apiKey) return null;
  return {
    apiKey,
    apiUrl: env('AI_API_URL') || DEFAULT_AI_API_URL,
    textModel: env('AI_TEXT_MODEL') || 'gpt-4o-mini',
    visionModel: env('AI_VISION_MODEL') || 'gpt-4o-mini',
  };
}

async function callLlm(
  config: LlmConfig,
  messages: Array<Record<string, unknown>>,
  model: string
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        max_tokens: 1400,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Log server-side only; never return provider details to the browser.
      console.error('AI provider rejected the request:', response.status);
      throw new Error(`AI provider returned ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('AI provider returned no content');
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return fail(405, 'INVALID_REQUEST', 'Only POST requests are supported.');
  }

  // 1. Authenticate the caller. A missing/invalid JWT is rejected before any
  //    catalog, storage or provider work happens.
  const authorization = req.headers.get('Authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return fail(401, 'UNAUTHORIZED', 'Please sign in to use FurniVision AI.');

  const supabaseUrl = env('SUPABASE_URL');
  const anonKey = env('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !anonKey) {
    console.error(`${AI_FUNCTION_NAME}: Supabase environment is incomplete.`);
    return fail(500, 'SERVER_MISCONFIGURED', 'The AI service is misconfigured.');
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData?.user) {
    return fail(401, 'UNAUTHORIZED', 'Your session is invalid or has expired. Please sign in again.');
  }
  const userId = authData.user.id;

  // 2. Parse and validate the request.
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return fail(400, 'INVALID_REQUEST', 'Request body must be a JSON object.');
  }
  const action = (body as Record<string, unknown>).action;
  if (action !== 'recommend' && action !== 'analyze_room') {
    return fail(400, 'INVALID_REQUEST', 'Unknown AI action.');
  }

  // 3. Configuration is checked SERVER SIDE, before any header is built.
  //    The browser can never pretend an analysis succeeded when credentials
  //    are absent or malformed.
  const configCheck = validateAiConfiguration();
  if (!configCheck.valid) {
    return fail(503, 'AI_NOT_CONFIGURED', configCheck.message);
  }
  const llm = readLlmConfig();
  if (!llm) {
    return fail(
      503,
      'AI_NOT_CONFIGURED',
      'AI credentials are not configured. Ask the administrator to set the AI_API_KEY Supabase secret before using this feature.'
    );
  }

  try {
    if (action === 'recommend') {
      const validated = validateRecommendationRequest(body);
      if (!validated.ok) return fail(400, 'INVALID_REQUEST', validated.error);

      // RLS allows any visitor to read active products; the caller's JWT is
      // forwarded so these guarantees remain unchanged.
      const { data, error } = await userClient
        .from('products')
        .select(
          'id,name,price,material,width,height,depth,description,city,stock_status,category:categories(name),manufacturer:manufacturers(business_name)'
        )
        .eq('is_active', true)
        .neq('stock_status', 'out_of_stock')
        .limit(200);

      if (error) {
        console.error('Catalog query failed:', error.message);
        return fail(502, 'CATALOG_UNAVAILABLE', 'The live catalogue could not be loaded.');
      }

      const catalog = ((data ?? []) as Array<Record<string, unknown>>).map(mapCatalogItem);
      if (catalog.length === 0) {
        const empty: RecommendationResponse = {
          items: [],
          summary: 'There are no active furniture pieces in the catalogue right now.',
          model: llm.textModel,
        };
        return json(empty);
      }

      const prompt = buildRecommendationPrompt(
        validated.value,
        catalog
      );
      const raw = await callLlm(
        llm,
        [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
        llm.textModel
      );
      const parsed = parseRecommendationOutput(
        raw,
        catalog.map((item) => item.id),
        validated.value.limit
      );

      const response: RecommendationResponse = {
        items: parsed.items,
        summary:
          parsed.summary ||
          (parsed.items.length === 0
            ? 'No pieces in the current catalogue closely match this brief.'
            : 'These live catalogue pieces are the closest match to your brief.'),
        model: llm.textModel,
      };
      return json(response);
    }

    // action === 'analyze_room'
    const validated = validateRoomAnalysisRequest(body, userId);
    if (!validated.ok) return fail(400, 'INVALID_REQUEST', validated.error);

    // createSignedUrl honours the owner-only SELECT policy on the private
    // bucket: a path outside this user's folder cannot be resolved. The URL is
    // short-lived and is sent only to the AI provider, never to the browser.
    const { data: signed, error: signedError } = await userClient.storage
      .from('room-images')
      .createSignedUrl(validated.value.imagePath, 60);

    if (signedError || !signed?.signedUrl) {
      return fail(404, 'IMAGE_NOT_FOUND', 'Room image not found or access denied.');
    }

    const prompt = buildRoomAnalysisPrompt(Boolean(validated.value.notes));
    const raw = await callLlm(
      llm,
      [
        { role: 'system', content: prompt.system },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt.user },
            ...(validated.value.notes ? [{ type: 'text', text: validated.value.notes }] : []),
            { type: 'image_url', image_url: { url: signed.signedUrl, detail: 'high' } },
          ],
        },
      ],
      llm.visionModel
    );

    const analysis = parseRoomAnalysisOutput(raw);
    if (!analysis) {
      return fail(502, 'AI_PROVIDER_ERROR', 'The analyser returned an unusable response. Please try again.');
    }

    const response: RoomAnalysisResponse = { analysis, model: llm.visionModel };
    return json(response);
  } catch (err) {
    console.error(`${AI_FUNCTION_NAME} error:`, err);
    const message = err instanceof Error && err.name === 'AbortError'
      ? 'The AI provider took too long to respond. Please try again.'
      : 'The AI service could not complete this request. Please try again.';
    return fail(502, 'AI_PROVIDER_ERROR', message);
  }
});
