// Top-level feature tab identifiers and labels shared across navigation components.

/** Top-level application tab identifiers. */
export type FeatureTabId = 'today' | 'routine' | 'indoor' | 'impact' | 'assistant' | 'community';

/** Tab metadata connecting ID with display label. */
export const FEATURE_TABS: ReadonlyArray<{ readonly id: FeatureTabId; readonly label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'routine', label: 'Daily Routine' },
  { id: 'indoor', label: 'Indoor Hacks' },
  { id: 'impact', label: 'Impact Explainer' },
  { id: 'assistant', label: 'Assistant' },
  { id: 'community', label: 'Community Kit' },
];
