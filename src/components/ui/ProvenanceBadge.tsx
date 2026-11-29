// Accessible AI provenance status badge with live announcements and refresh/retry controls.
import type { ReactElement } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Provenance } from '../../../shared/types.js';

/** Props for ProvenanceBadge component. */
export interface ProvenanceBadgeProps {
  provenance: Provenance;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

function BadgePill({ provenance }: { provenance: Provenance }): ReactElement {
  const isGemini = provenance.source === 'gemini';
  const label = isGemini ? 'AI: live' : 'Rule-based mode';
  const toneClass = isGemini
    ? 'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-100 dark:border-emerald-700'
    : 'bg-amber-50 text-amber-950 border-amber-300 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700';
  const dotClass = isGemini ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-600 dark:bg-amber-400';

  return (
    <span
      title={isGemini ? provenance.model : provenance.reason}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${toneClass}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
      <span>{label}</span>
      {!isGemini && provenance.reason && <span className="text-[11px] opacity-80">({provenance.reason})</span>}
      {provenance.cached && <span className="text-[11px] opacity-80">(cached)</span>}
    </span>
  );
}

/**
 * Displays AI generation provenance (AI: live vs Rule-based mode), loading state, and refresh/retry actions.
 *
 * @param props - Provenance metadata, optional retry/refresh callback, and loading state.
 * @returns React element with polite screen-reader announcement.
 */
export function ProvenanceBadge({
  provenance,
  onRetry,
  isRetrying = false,
  className = '',
}: ProvenanceBadgeProps): ReactElement {
  const isGemini = provenance.source === 'gemini';
  const actionLabel = isGemini ? 'Refresh' : 'Retry';

  return (
    <div role="status" aria-live="polite" className={`inline-flex flex-wrap items-center gap-2 ${className}`.trim()}>
      {isRetrying ? (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-sky-50 text-sky-900 border-sky-300 dark:bg-sky-950 dark:text-sky-100 dark:border-sky-700">
          <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
          <span>Generating AI insight...</span>
        </span>
      ) : (
        <>
          <BadgePill provenance={provenance} />
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isRetrying}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 min-h-[44px] sm:min-h-[28px] text-xs font-medium shadow-xs transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-slate-900/20 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>{actionLabel}</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
