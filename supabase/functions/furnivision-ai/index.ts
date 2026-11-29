/**
 * FurniVision AI — server-side Edge Function (Phase 5: AI Intelligence).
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
  buildComparisonPrompt,
  buildExplanationPrompt,
  buildIntentExtractionPrompt,
  buildRoomAnalysisPrompt,
  extractBudgetFromText,
  filterProductsByMaxBudget,
  parseComparisonOutput,
  parseIntentExtractionOutput,
  parseRecommendationOutput,
  parseRoomAnalysisOutput,
  rankProductsByCompatibility,
  resolveBudgetPrecedence,
  sanitizeText,
  validateComparisonRequest,
  validateRecommendationRequest,
  validateRoomAnalysisRequest,
  isSafeHttpHeaderValue,
  isSafeHttpUrl,
  type AiErrorEnvelope,
  type CatalogItem,
  type ComparisonResponse,
  type ExtractedIntent,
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
  const length = Number(row.length ?? 0) || 0;
  const dimensions = width && height && depth ? `${width} x ${depth} x ${height} cm` : null;

  return {
    id: String(row.id ?? ''),
    name: sanitizeText(row.name, 160),
    category: sanitizeText(category?.name, 80) || 'General Furniture',
    price: Number(row.price ?? 0) || 0,
    material: sanitizeText(row.material, 160) || null,
    dimensions,
    width,
    height,
    depth,
    length: length || null,
    description: sanitizeText(row.description, 400) || null,
    city: sanitizeText(row.city, 80),
    manufacturer: sanitizeText(manufacturer?.business_name, 120) || 'Verified Workshop',
    stockStatus: sanitizeText(row.stock_status, 32) || 'in_stock',
    style: sanitizeText(row.style, 80) || null,
    color: sanitizeText(row.color, 80) || null,
    roomSuitability: Array.isArray(row.room_suitability)
      ? row.room_suitability.map((r) => sanitizeText(r, 60)).filter(Boolean)
      : [],
    productTags: Array.isArray(row.product_tags)
      ? row.product_tags.map((t) => sanitizeText(t, 60)).filter(Boolean)
      : [],
    weight: Number(row.weight ?? 0) || null,
  };
}

interface LlmConfig {
  apiKey: string;
  apiUrl: string;
  textModel: string;
  fallbackModel: string;
  visionModel: string;
}

const DEFAULT_AI_API_URL = 'https://api.openai.com/v1/chat/completions';
const GEMINI_OPENAI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';

function resolveDefaultApiUrl(apiKey: string): string {
  const custom = env('AI_API_URL');
  if (custom) return custom;
  if (apiKey.startsWith('AIza')) {
    return GEMINI_OPENAI_URL;
  }
  return DEFAULT_AI_API_URL;
}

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
  const apiUrl = env('AI_API_URL') || resolveDefaultApiUrl(apiKey);
  if (!isSafeHttpUrl(apiUrl)) {
    return { valid: false, message: 'AI_API_URL is not a valid HTTP(S) URL.' };
  }
  return { valid: true, message: '' };
}

function readLlmConfig(): LlmConfig | null {
  const apiKey = env('AI_API_KEY');
  if (!apiKey) return null;
  const isGemini = apiKey.startsWith('AIza');
  const primaryModel = env('AI_MODEL') || env('AI_TEXT_MODEL') || (isGemini ? 'gemini-1.5-flash' : 'gpt-4o-mini');
  const fallbackModel = env('AI_MODEL_FALLBACK') || (isGemini ? 'gemini-1.5-pro' : 'gpt-4o-mini');

  return {
    apiKey,
    apiUrl: env('AI_API_URL') || resolveDefaultApiUrl(apiKey),
    textModel: primaryModel,
    fallbackModel,
    visionModel: env('AI_VISION_MODEL') || (isGemini ? 'gemini-1.5-flash' : 'gpt-4o-mini'),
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
      console.error('AI provider rejected the request:', response.status);
      // Attempt fallback model if different
      if (model !== config.fallbackModel && config.fallbackModel) {
        console.warn(`Attempting fallback model: ${config.fallbackModel}`);
        return callLlm(config, messages, config.fallbackModel);
      }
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

/** Fallback rule-based extractor when LLM call is unavailable or fails */
function ruleBasedIntentExtractor(prompt: string, notes?: string): ExtractedIntent {
  const text = `${prompt} ${notes ?? ''}`.toLowerCase();

  // Category identification
  let category: string | null = null;
  if (/sofa|couch|sectional/.test(text)) category = 'sofas_couches';
  else if (/bed|king bed|queen bed/.test(text)) category = 'beds_bedroom';
  else if (/dining|dining table|dinner table/.test(text)) category = 'dining_furniture';
  else if (/chair|armchair|seating|lounge chair/.test(text)) category = 'chairs_seating';
  else if (/mattress|orthopedic mattress/.test(text)) category = 'mattresses';
  else if (/coffee table|center table/.test(text)) category = 'coffee_tables';
  else if (/wardrobe|armoire|closet/.test(text)) category = 'storage_wardrobes';

  // Room type identification
  let room_type: string | null = null;
  if (/living room|drawing room/.test(text)) room_type = 'living_room';
  else if (/bedroom/.test(text)) room_type = 'bedroom';
  else if (/dining room/.test(text)) room_type = 'dining_room';
  else if (/office|study/.test(text)) room_type = 'home_office';
  else if (/guest room/.test(text)) room_type = 'guest_room';

  // Style identification
  let style: string | null = null;
  if (/modern/.test(text)) style = 'Modern';
  else if (/minimalist|minimal/.test(text)) style = 'Minimalist';
  else if (/scandinavian|nordic/.test(text)) style = 'Scandinavian';
  else if (/royal|heritage|traditional|carved/.test(text)) style = 'Royal Heritage';
  else if (/contemporary/.test(text)) style = 'Contemporary';

  // Material preferences
  let material: string | null = null;
  if (/sheesham/.test(text)) material = 'Sheesham';
  else if (/teak|teakwood/.test(text)) material = 'Teak';
  else if (/oak/.test(text)) material = 'Oak';
  else if (/wood|wooden|solid wood/.test(text)) material = 'Wood';
  else if (/boucle|bouclé/.test(text)) material = 'Bouclé';
  else if (/velvet/.test(text)) material = 'Velvet';
  else if (/brass/.test(text)) material = 'Brass';
  else if (/leather/.test(text)) material = 'Leather';

  // Budget extraction: only currency markers, budget cues or Indian magnitude
  // words count. Room dimensions such as "14x16 ft" are never treated as money.
  const max_budget = extractBudgetFromText(text);

  // Room size
  let room_size: 'small' | 'medium' | 'large' | null = null;
  if (/small|compact|apartment|studio/.test(text)) room_size = 'small';
  else if (/spacious|large|grand/.test(text)) room_size = 'large';

  return {
    room_type,
    category,
    style,
    material,
    max_budget,
    min_budget: null,
    room_size,
    dimensions: null,
    keywords: text.split(/\s+/).filter((w) => w.length > 3).slice(0, 6),
    summary: sanitizeText(prompt, 200),
  };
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
  if (action !== 'recommend' && action !== 'analyze_room' && action !== 'compare') {
    return fail(400, 'INVALID_REQUEST', 'Unknown AI action.');
  }

  // 3. Configuration is checked SERVER SIDE, before any header is built.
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

      // --- STEP A: Intent Extraction via Gemini or Structured Form ---
      let intent: ExtractedIntent;
      if (validated.value.prompt) {
        try {
          const intentPrompt = buildIntentExtractionPrompt(
            validated.value.prompt,
            validated.value.notes
          );
          const rawIntent = await callLlm(
            llm,
            [
              { role: 'system', content: intentPrompt.system },
              { role: 'user', content: intentPrompt.user },
            ],
            llm.textModel
          );
          intent = parseIntentExtractionOutput(rawIntent);
        } catch (intentErr) {
          console.warn('AI intent extraction failed; falling back to rule-based parser:', intentErr);
          intent = ruleBasedIntentExtractor(validated.value.prompt, validated.value.notes);
        }
      } else {
        // Structured form brief
        intent = {
          room_type: validated.value.roomType ? validated.value.roomType.toLowerCase().replace(/\s+/g, '_') : null,
          category: validated.value.category ? validated.value.category.toLowerCase().replace(/\s+/g, '_') : null,
          style: validated.value.style && validated.value.style !== 'No preference' ? validated.value.style : null,
          material: validated.value.material || null,
          max_budget: validated.value.budget,
          min_budget: null,
          room_size: null,
          dimensions: null,
          keywords: [],
          summary: `${validated.value.roomType} styling brief`,
        };
      }

      // Explicit non-budget form inputs override extracted intents.
      if (validated.value.category) intent.category = validated.value.category.toLowerCase().replace(/\s+/g, '_');
      if (validated.value.style && validated.value.style !== 'No preference') intent.style = validated.value.style;
      if (validated.value.material) intent.material = validated.value.material;

      // Deterministic budget precedence (see contracts.ts):
      // manually edited filter > explicit prompt budget > untouched default > none.
      // The resolved ceiling is what we query, rank and report to the browser.
      const budgetResolution = resolveBudgetPrecedence({
        promptBudget: intent.max_budget,
        filterBudget: validated.value.budget ?? null,
        filterTouched: validated.value.budgetTouched === true,
      });
      intent.max_budget = budgetResolution.budget;
      const effectiveBudget = budgetResolution.budget;
      const budgetSource = budgetResolution.source;

      // --- STEP B: Supabase Catalogue Query ---
      // Query verified active catalogue items using caller's JWT client (RLS preserved)
      // The strict price ceiling is pushed into SQL so no over-budget row is
      // even returned, then re-checked below as defence in depth.
      let fullQuery = userClient
        .from('products')
        .select(
          'id,name,price,material,width,height,depth,length,description,city,stock_status,style,color,dimensions_unit,room_suitability,product_tags,weight,category:categories(name),manufacturer:manufacturers(business_name)'
        )
        .eq('is_active', true)
        .neq('stock_status', 'out_of_stock');
      if (effectiveBudget !== null) fullQuery = fullQuery.lte('price', effectiveBudget);
      let queryResult = await fullQuery.limit(200);

      // Graceful fallback to standard columns if migration hasn't been run yet
      if (queryResult.error) {
        console.warn('Full column query failed, falling back to base columns:', queryResult.error.message);
        let baseQuery = userClient
          .from('products')
          .select(
            'id,name,price,material,width,height,depth,description,city,stock_status,category:categories(name),manufacturer:manufacturers(business_name)'
          )
          .eq('is_active', true)
          .neq('stock_status', 'out_of_stock');
        if (effectiveBudget !== null) baseQuery = baseQuery.lte('price', effectiveBudget);
        queryResult = await baseQuery.limit(200);
      }

      if (queryResult.error) {
        console.error('Catalog query failed:', queryResult.error.message);
        return fail(502, 'CATALOG_UNAVAILABLE', 'The live catalogue could not be loaded.');
      }

      const allCatalogItems = ((queryResult.data ?? []) as Array<Record<string, unknown>>).map(mapCatalogItem);
      // Defence in depth: never expose a product priced above the effective budget.
      const catalog = filterProductsByMaxBudget(allCatalogItems, effectiveBudget);
      if (catalog.length === 0) {
        const empty: RecommendationResponse = {
          items: [],
          summary: effectiveBudget !== null
            ? `No active catalogue pieces are priced within ₹${effectiveBudget.toLocaleString('en-IN')}. Try a higher budget.`
            : 'There are no active furniture pieces in the catalogue right now.',
          model: llm.textModel,
          extractedIntent: intent,
          effectiveBudget,
          budgetSource,
        };
        return json(empty);
      }

      // --- STEP C: Product Compatibility & Weighted Ranking ---
      const rankedCandidates = rankProductsByCompatibility(
        catalog,
        intent,
        validated.value.limit
      );

      // If no suitable products match (or all score 0)
      if (rankedCandidates.length === 0 || rankedCandidates[0].score.totalScore === 0) {
        const noMatchResponse: RecommendationResponse = {
          items: [],
          summary: `No live catalogue pieces closely match your criteria (${intent.summary || 'requested preferences'}). Try broadening your category, budget, or material selection.`,
          model: llm.textModel,
          extractedIntent: intent,
          effectiveBudget,
          budgetSource,
        };
        return json(noMatchResponse);
      }

      // --- STEP D: Grounded Gemini Recommendation Explanation ---
      let rawExplanation = '';
      try {
        const explanationPrompt = buildExplanationPrompt(rankedCandidates, intent);
        rawExplanation = await callLlm(
          llm,
          [
            { role: 'system', content: explanationPrompt.system },
            { role: 'user', content: explanationPrompt.user },
          ],
          llm.textModel
        );
      } catch (llmErr) {
        console.warn('AI explanation call failed, using deterministic explanations:', llmErr);
      }

      const allowedIds = rankedCandidates.map((c) => c.item.id);
      const parsedExplanation = parseRecommendationOutput(
        rawExplanation,
        allowedIds,
        validated.value.limit
      );

      const explanationMap = new Map(parsedExplanation.items.map((i) => [i.productId, i.reason]));

      // Merge verified items with scores and grounded reasons
      const finalItems = rankedCandidates.map(({ item, score }) => {
        const reason =
          explanationMap.get(item.id) ||
          (score.matchedAttributes.length > 0
            ? `Recommended because it matches your ${score.matchedAttributes.join(', ')}.`
            : `Selected as a high-compatibility ${item.category} option.`);

        return {
          productId: item.id,
          reason,
          score: score.totalScore,
          matchedAttributes: score.matchedAttributes,
        };
      });

      // Optionally record user interaction in history if authenticated
      if (userId && validated.value.prompt) {
        try {
          await userClient.from('user_ai_interactions').insert({
            user_id: userId,
            prompt: validated.value.prompt,
            extracted_intent: intent,
            recommended_product_ids: finalItems.map((i) => i.productId),
          });
        } catch {
          // Non-critical background insert; ignore if table is pending
        }
      }

      const response: RecommendationResponse = {
        items: finalItems,
        summary:
          parsedExplanation.summary ||
          `Here are ${finalItems.length} verified pieces matching your brief (${intent.summary}).`,
        model: llm.textModel,
        extractedIntent: intent,
        effectiveBudget,
        budgetSource,
      };
      return json(response);
    }

    if (action === 'compare') {
      const validated = validateComparisonRequest(body);
      if (!validated.ok) return fail(400, 'INVALID_REQUEST', validated.error);

      const { data, error } = await userClient
        .from('products')
        .select(
          'id,name,price,material,width,height,depth,length,description,city,stock_status,style,color,dimensions_unit,room_suitability,product_tags,weight,category:categories(name),manufacturer:manufacturers(business_name)'
        )
        .in('id', validated.value.productIds);

      if (error || !data || data.length === 0) {
        return fail(404, 'NOT_FOUND', 'Selected products could not be loaded from the catalogue.');
      }

      const catalogItems = (data as Array<Record<string, unknown>>).map(mapCatalogItem);

      // Build side-by-side attributes
      const attributes = [
        {
          name: 'Price (INR)',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, `₹${p.price.toLocaleString('en-IN')}`])),
        },
        {
          name: 'Category',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, p.category])),
        },
        {
          name: 'Material',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, p.material || 'Not specified'])),
        },
        {
          name: 'Dimensions',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, p.dimensions || 'Not specified'])),
        },
        {
          name: 'Style',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, p.style || 'Not specified'])),
        },
        {
          name: 'Availability',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, p.stockStatus === 'in_stock' ? 'In Stock' : 'Made to order'])),
        },
        {
          name: 'Manufacturer',
          values: Object.fromEntries(catalogItems.map((p) => [p.id, `${p.manufacturer} (${p.city})`])),
        },
      ];

      let aiSummary = 'Side-by-side comparison of verified catalogue pieces.';
      try {
        const comparePrompt = buildComparisonPrompt(catalogItems);
        const raw = await callLlm(
          llm,
          [
            { role: 'system', content: comparePrompt.system },
            { role: 'user', content: comparePrompt.user },
          ],
          llm.textModel
        );
        aiSummary = parseComparisonOutput(raw).aiSummary;
      } catch (compareErr) {
        console.warn('AI comparison generation failed; using baseline comparison:', compareErr);
      }

      const response: ComparisonResponse = {
        products: catalogItems,
        attributes,
        aiSummary,
        model: llm.textModel,
      };
      return json(response);
    }

    // action === 'analyze_room'
    const validated = validateRoomAnalysisRequest(body, userId);
    if (!validated.ok) return fail(400, 'INVALID_REQUEST', validated.error);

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
