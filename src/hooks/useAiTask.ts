// Generic React hook for AI proxy tasks with auto-fetch, debounce, cache, and cancellation.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { getAiResponse } from '../services/ai.js';
import { getAiCallStatus, subscribeAiCallStatus, type LastAiStatus } from '../services/aiStatus.js';
import { buildAiTaskCacheKey, getCachedAiTaskResult, setCachedAiTaskResult } from '../services/aiTaskCache.js';
import type { AllowedTask, Provenance, TaskContext } from '../../shared/types.js';

/** Configuration options for useAiTask hook. */
export interface UseAiTaskOptions {
  readonly task: AllowedTask;
  readonly context: TaskContext;
  readonly userText?: string;
  readonly autoFetch?: boolean;
}

/** Return state and action handlers from useAiTask hook. */
export interface UseAiTaskResult<TResult> {
  readonly data: TResult | null;
  readonly provenance: Provenance;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly trigger: (overrideText?: string, overrideContext?: TaskContext) => Promise<void>;
  readonly retry: () => Promise<void>;
}

const DEFAULT_PROVENANCE: Provenance = { source: 'rules', model: 'rules-v1', cached: false };
const AUTO_FETCH_DEBOUNCE_MS = 350;

function useLiveAiStatus(): LastAiStatus {
  const [status, setStatus] = useState<LastAiStatus>(() => getAiCallStatus());
  useEffect(() => subscribeAiCallStatus(setStatus), []);
  return status;
}

async function runAiFetch<TResult>(params: {
  task: AllowedTask;
  context: TaskContext;
  userText?: string;
  mountedRef: MutableRefObject<boolean>;
  controller: AbortController;
  onSuccess: (data: TResult, provenance: Provenance) => void;
  onError: (msg: string) => void;
  onDone: () => void;
}): Promise<void> {
  try {
    const res = await getAiResponse({
      task: params.task,
      context: params.context,
      userText: params.userText,
      signal: params.controller.signal,
    });
    if (res.provenance.source === 'gemini') {
      setCachedAiTaskResult(buildAiTaskCacheKey(params.task, params.context, params.userText), res.result, res.provenance);
    }
    if (params.mountedRef.current && !params.controller.signal.aborted) {
      params.onSuccess(res.result as TResult, res.provenance);
    }
  } catch (err) {
    if (params.mountedRef.current && !params.controller.signal.aborted) {
      params.onError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    }
  } finally {
    if (params.mountedRef.current && !params.controller.signal.aborted) params.onDone();
  }
}

function useAiAutoSync<TResult>(opts: {
  cacheKey: string;
  shouldAuto: boolean;
  stableContext: TaskContext;
  userText?: string;
  trigger: (text?: string, ctx?: TaskContext) => Promise<void>;
  mountedRef: MutableRefObject<boolean>;
  cancelActive: () => void;
  onHit: (data: TResult, provenance: Provenance) => void;
  onPending: (loading: boolean) => void;
}): void {
  const hasAutoRef = useRef(false);
  const { cacheKey, shouldAuto, stableContext, userText, trigger, mountedRef, cancelActive, onHit, onPending } = opts;

  useEffect(() => {
    mountedRef.current = true;
    const hit = getCachedAiTaskResult<TResult>(cacheKey);
    if (hit) {
      onHit(hit.data, hit.provenance);
      hasAutoRef.current = true;
      return () => { mountedRef.current = false; cancelActive(); };
    }
    if (!shouldAuto) {
      onPending(false);
      return () => { mountedRef.current = false; cancelActive(); };
    }
    const delayMs = hasAutoRef.current ? AUTO_FETCH_DEBOUNCE_MS : 0;
    hasAutoRef.current = true;
    onPending(true);
    const timer = setTimeout(() => { void trigger(userText, stableContext); }, delayMs);
    return () => { clearTimeout(timer); mountedRef.current = false; cancelActive(); };
  }, [cacheKey, shouldAuto, stableContext, userText, trigger, mountedRef, cancelActive, onHit, onPending]);
}

/**
 * Executes an AI-assisted proxy task with auto-fetch when live AI is configured, debounced updates, and cache.
 *
 * @param options - Task name, grounded context, optional prompt, and optional autoFetch override.
 * @returns Stateful task result, provenance metadata, and trigger/retry controls.
 */
export function useAiTask<TResult>({ task, context, userText, autoFetch }: UseAiTaskOptions): UseAiTaskResult<TResult> {
  const aiStatus = useLiveAiStatus();
  const contextKey = JSON.stringify(context);
  const stableContext = useMemo(() => JSON.parse(contextKey) as TaskContext, [contextKey]);
  const cacheKey = useMemo(() => buildAiTaskCacheKey(task, stableContext, userText), [task, stableContext, userText]);
  const initialHit = getCachedAiTaskResult<TResult>(cacheKey);

  const [data, setData] = useState<TResult | null>(() => initialHit?.data ?? null);
  const [provenance, setProvenance] = useState<Provenance>(() => initialHit?.provenance ?? DEFAULT_PROVENANCE);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef<boolean>(true);
  const lastRef = useRef({ text: userText, ctx: stableContext });
  useEffect(() => { lastRef.current = { text: userText, ctx: stableContext }; }, [userText, stableContext]);

  const trigger = useCallback(async (text?: string, ctx?: TaskContext): Promise<void> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setError(null);
    await runAiFetch<TResult>({
      task, context: ctx ?? lastRef.current.ctx, userText: text ?? lastRef.current.text, mountedRef, controller,
      onSuccess: (d, p) => { setData(d); setProvenance(p); },
      onError: (msg) => { setError(msg); setProvenance(DEFAULT_PROVENANCE); },
      onDone: () => setIsLoading(false),
    });
  }, [task]);

  const onHit = useCallback((d: TResult, p: Provenance) => { setData(d); setProvenance(p); setError(null); setIsLoading(false); }, []);
  const onPending = useCallback((loading: boolean) => { setIsLoading(loading); if (loading) setError(null); }, []);
  const cancelActive = useCallback(() => { abortRef.current?.abort(); }, []);
  const shouldAuto = autoFetch === true || (autoFetch !== false && aiStatus === 'live');
  useAiAutoSync({ cacheKey, shouldAuto, stableContext, userText, trigger, mountedRef, cancelActive, onHit, onPending });

  const retry = useCallback(async (): Promise<void> => {
    if (!isLoading) await trigger(lastRef.current.text, lastRef.current.ctx);
  }, [isLoading, trigger]);

  return { data, provenance, isLoading, error, trigger, retry };
}
