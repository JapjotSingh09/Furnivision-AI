import { supabase } from '../lib/supabase';
import {
  AI_FUNCTION_NAME,
  type AiEnvelope,
  type AiErrorEnvelope,
  type ComparisonResponse,
  type RecommendationRequest,
  type RecommendationResponse,
  type RoomAnalysisRequest,
  type RoomAnalysisResponse,
} from '../../supabase/functions/furnivision-ai/contracts.ts';

/**
 * Browser client for the FurniVision AI Edge Function.
 *
 * No API key exists in this module or anywhere in the frontend bundle. All
 * provider credentials, catalog access and image access stay server side.
 * Errors are typed so the UI can show an honest "not configured" state instead
 * of inventing a result.
 */

export { AI_FUNCTION_NAME };

export class AiNotConfiguredError extends Error {
  readonly code = 'AI_NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
    this.name = 'AiNotConfiguredError';
  }
}

export class AiUnavailableError extends Error {
  readonly code = 'AI_UNAVAILABLE';
  constructor(message: string) {
    super(message);
    this.name = 'AiUnavailableError';
  }
}

export class AiAuthError extends Error {
  readonly code = 'UNAUTHORIZED';
  constructor(message: string) {
    super(message);
    this.name = 'AiAuthError';
  }
}

export class AiProviderError extends Error {
  readonly code = 'AI_PROVIDER_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export class AiInvalidRequestError extends Error {
  readonly code = 'INVALID_REQUEST';
  constructor(message: string) {
    super(message);
    this.name = 'AiInvalidRequestError';
  }
}

function isErrorEnvelope(value: unknown): value is AiErrorEnvelope {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    typeof (value as AiErrorEnvelope).code === 'string' &&
    typeof (value as AiErrorEnvelope).message === 'string'
  );
}

function toTypedError(envelope: AiErrorEnvelope): Error {
  switch (envelope.code) {
    case 'AI_NOT_CONFIGURED':
      return new AiNotConfiguredError(envelope.message);
    case 'UNAUTHORIZED':
      return new AiAuthError(envelope.message);
    case 'AI_PROVIDER_ERROR':
    case 'IMAGE_NOT_FOUND':
    case 'CATALOG_UNAVAILABLE':
      return new AiProviderError(envelope.message);
    case 'INVALID_REQUEST':
      return new AiInvalidRequestError(envelope.message);
    default:
      return new AiUnavailableError(envelope.message);
  }
}

async function errorFromResponse(context?: Response): Promise<Error | null> {
  if (!context) return null;
  try {
    const parsed: unknown = await context.json();
    return isErrorEnvelope(parsed) ? toTypedError(parsed) : null;
  } catch {
    return null;
  }
}

async function invokeAi<T>(body: Record<string, unknown>): Promise<T> {
  let data: AiEnvelope<T> | null = null;
  let error: unknown = null;

  try {
    const result = await supabase.functions.invoke<AiEnvelope<T>>(AI_FUNCTION_NAME, { body });
    data = result.data;
    error = result.error;
  } catch {
    // A network-level failure means the Edge Function is not reachable.
    throw new AiUnavailableError(
      'The AI service could not be reached. Deploy the furnivision-ai Edge Function and try again.'
    );
  }

  if (error) {
    const context = (error as { context?: Response }).context;
    const typed = await errorFromResponse(context);
    if (typed) throw typed;
    throw new AiUnavailableError(
      'The AI service is unavailable. Deploy the furnivision-ai Edge Function and try again.'
    );
  }

  if (data && isErrorEnvelope(data)) throw toTypedError(data);
  if (!data) throw new AiUnavailableError('The AI service returned an empty response.');
  return data as T;
}

export const aiService = {
  /** Requests catalog-grounded recommendations. Product data is loaded by the caller from the DB. */
  async recommend(request: RecommendationRequest): Promise<RecommendationResponse> {
    return invokeAi<RecommendationResponse>({ action: 'recommend', ...request });
  },

  /** Requests AI-grounded comparison between 2 to 4 verified catalogue products. */
  async compare(productIds: string[]): Promise<ComparisonResponse> {
    return invokeAi<ComparisonResponse>({ action: 'compare', productIds });
  },

  /** Requests a structured analysis of the caller's private room photograph. */
  async analyzeRoom(request: RoomAnalysisRequest): Promise<RoomAnalysisResponse> {
    return invokeAi<RoomAnalysisResponse>({ action: 'analyze_room', ...request });
  },
};
