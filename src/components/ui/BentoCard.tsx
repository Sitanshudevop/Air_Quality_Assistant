// Unified Bento card surface component for consistent rounded-2xl framing across tabs.
import type { ReactElement, ReactNode } from 'react';

/** Visual surface variant for BentoCard. */
type BentoCardVariant = 'default' | 'accent';

/** Props for BentoCard component. */
interface BentoCardProps {
  readonly children: ReactNode;
  readonly variant?: BentoCardVariant;
  readonly className?: string;
  readonly id?: string;
  readonly role?: string;
  readonly 'aria-labelledby'?: string;
  readonly 'aria-live'?: 'off' | 'polite' | 'assertive';
  readonly 'aria-busy'?: boolean;
}

const VARIANT_CLASSES: Record<BentoCardVariant, string> = {
  default: 'border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900',
  accent: 'border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30',
};

/**
 * Shared Bento card surface maintaining consistent border radii, padding, and WCAG AA contrast.
 *
 * @param props - Card variant, accessibility attributes, and child content.
 * @returns Styled card container element.
 */
export function BentoCard({
  children,
  variant = 'default',
  className = '',
  id,
  role,
  'aria-labelledby': ariaLabelledBy,
  'aria-live': ariaLive,
  'aria-busy': ariaBusy,
}: BentoCardProps): ReactElement {
  return (
    <div
      id={id}
      role={role}
      aria-labelledby={ariaLabelledBy}
      aria-live={ariaLive}
      aria-busy={ariaBusy}
      className={`p-4 sm:p-5 rounded-2xl ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
