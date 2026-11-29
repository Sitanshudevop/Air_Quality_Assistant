// Bounded client-side in-memory cache for auto-fetched AI task results across tab switches.
import type { z } from 'zod';
import type { AllowedTask, Provenance, TaskContext } from '../../shared/types.js';

interface CachedAiTaskEntry {
  readonly data: unknown;
  readonly provenance: Provenance;
}

const MAX_AI_TASK_CACHE = 50;
const aiTaskCache = new Map<string, CachedAiTaskEntry>();

/**
 * Builds a deterministic cache key from task type, grounded context, and prompt text.
 *
 * @param task - Allowed AI proxy task identifier.
 * @param context - Grounded air-quality context payload.
 * @param userText - Optional custom prompt text.
 * @returns Canonical string cache key.
 */
export function buildAiTaskCacheKey(task: AllowedTask, context: TaskContext, userText?: string): string {
  return JSON.stringify({
    task,
    aqi: context.aqi,
    city: context.city.trim().toLowerCase(),
    facts: context.facts,
    pollutants: context.pollutants,
    userPreferences: context.userPreferences,
    userText: (userText ?? '').trim(),
  });
}

/**
 * Retrieves a validated cached Gemini AI task entry if available.
 *
 * @param key - Canonical cache key built by buildAiTaskCacheKey.
 * @param schema - Zod schema validating the cached task result.
 * @returns Cached result and provenance or undefined.
 */
export function getCachedAiTaskResult<TResult>(
  key: string,
  schema: z.ZodType<TResult>
): { readonly data: TResult; readonly provenance: Provenance } | undefined {
  const hit = aiTaskCache.get(key);
  if (!hit) return undefined;
  const parsed = schema.safeParse(hit.data);
  if (!parsed.success) return undefined;
  return { data: parsed.data, provenance: { ...hit.provenance, cached: true } };
}

/**
 * Stores a successful Gemini AI task entry in bounded memory.
 *
 * @param key - Canonical cache key built by buildAiTaskCacheKey.
 * @param data - Parsed task payload.
 * @param provenance - Response provenance metadata.
 */
export function setCachedAiTaskResult(key: string, data: unknown, provenance: Provenance): void {
  if (provenance.source !== 'gemini') return;
  if (aiTaskCache.has(key)) aiTaskCache.delete(key);
  else if (aiTaskCache.size >= MAX_AI_TASK_CACHE) {
    const oldest = aiTaskCache.keys().next().value;
    if (oldest !== undefined) aiTaskCache.delete(oldest);
  }
  aiTaskCache.set(key, { data, provenance });
}

/**
 * Clears all cached client AI task entries (used on full data reset and tests).
 */
export function clearAiTaskCache(): void {
  aiTaskCache.clear();
}
