// Unit tests for useAiTask hook covering trigger, retry, error handling, and autoFetch.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useAiTask } from './useAiTask.js';
import { indoorTipsOutputSchema, narratePlanOutputSchema } from '../../shared/schemas.js';
import * as aiService from '../services/ai.js';
import { resetAiCallStatus, setAiCallStatus } from '../services/aiStatus.js';
import { clearAiTaskCache } from '../services/aiTaskCache.js';

describe('useAiTask Hook', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetAiCallStatus();
    clearAiTaskCache();
  });

  it('starts in rules provenance and updates data on trigger and retry', async () => {
    const spy = vi.spyOn(aiService, 'getAiResponse').mockResolvedValueOnce({
      task: 'narrate-plan',
      result: { narrative: 'Stay indoors today.', recommendations: ['Use HEPA'] },
      provenance: { source: 'gemini', model: 'gemini-2.5-flash', cached: false },
    });

    const { result } = renderHook(() =>
      useAiTask({
        task: 'narrate-plan',
        schema: narratePlanOutputSchema,
        context: { aqi: 300, city: 'Delhi', facts: ['AQI 300'] },
      })
    );

    expect(result.current.data).toBeNull();
    expect(result.current.provenance.source).toBe('rules');

    await act(async () => {
      await result.current.trigger();
    });

    expect(result.current.data?.narrative).toBe('Stay indoors today.');
    expect(result.current.provenance.source).toBe('gemini');

    spy.mockResolvedValueOnce({
      task: 'narrate-plan',
      result: { narrative: 'Retried plan', recommendations: [] },
      provenance: { source: 'rules', model: 'rules-v1', cached: false },
    });

    await act(async () => {
      await result.current.retry();
    });

    expect(result.current.data?.narrative).toBe('Retried plan');
  });

  it('handles autoFetch and error state cleanly', async () => {
    vi.spyOn(aiService, 'getAiResponse').mockRejectedValueOnce(new Error('Proxy down'));

    const { result } = renderHook(() =>
      useAiTask({
        task: 'indoor-tips',
        schema: indoorTipsOutputSchema,
        context: { aqi: 250, city: 'Lucknow', facts: [] },
        autoFetch: true,
      })
    );

    await waitFor(() => {
      expect(result.current.error).toBe('Proxy down');
    });
    expect(result.current.isLoading).toBe(false);
  });

  it('refetches when serialized context changes under autoFetch without looping on identical values', async () => {
    const spy = vi.spyOn(aiService, 'getAiResponse').mockResolvedValue({
      task: 'indoor-tips',
      result: { tips: ['Seal room'], urgency: 'high' },
      provenance: { source: 'gemini', model: 'gemini-3.5-flash-lite', cached: false },
    });

    const { rerender } = renderHook(
      ({ facts }: { facts: string[] }) =>
        useAiTask({
          task: 'indoor-tips',
          schema: indoorTipsOutputSchema,
          context: { aqi: 250, city: 'Delhi', facts },
          autoFetch: true,
        }),
      { initialProps: { facts: ['Fact A'] } }
    );

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));

    // Identical serialized content with a new object/array identity must not trigger redundant fetch
    rerender({ facts: ['Fact A'] });
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));

    // Changed facts under same aqi and city triggers a refetch
    rerender({ facts: ['Fact B'] });
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
  });

  it('auto-fetches on mount when aiStatus is live and serves subsequent mounts from client cache', async () => {
    setAiCallStatus('live');
    const spy = vi.spyOn(aiService, 'getAiResponse').mockResolvedValue({
      task: 'indoor-tips',
      result: { tips: ['Auto-fetched live tip'], urgency: 'high' },
      provenance: { source: 'gemini', model: 'gemini-3.5-flash-lite', cached: false },
    });

    const first = renderHook(() =>
      useAiTask({ task: 'indoor-tips', schema: indoorTipsOutputSchema, context: { aqi: 300, city: 'Delhi', facts: ['Room: Bedroom'] } })
    );
    await waitFor(() => expect(first.result.current.provenance.source).toBe('gemini'));
    expect(spy).toHaveBeenCalledTimes(1);
    first.unmount();

    // Second mount with identical inputs returns cached live result with zero API calls
    const second = renderHook(() =>
      useAiTask({ task: 'indoor-tips', schema: indoorTipsOutputSchema, context: { aqi: 300, city: 'Delhi', facts: ['Room: Bedroom'] } })
    );
    expect(second.result.current.provenance.source).toBe('gemini');
    expect(second.result.current.provenance.cached).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
