// Accessibility and interactive state tests for ProvenanceBadge component.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'jest-axe';
import { ProvenanceBadge } from './ProvenanceBadge.js';

describe('ProvenanceBadge Component', () => {
  it('renders AI: live badge with Refresh control and no Retry button on gemini success', () => {
    const onRefresh = vi.fn();
    render(
      <ProvenanceBadge
        provenance={{ source: 'gemini', model: 'gemini-3.5-flash-lite', cached: false }}
        onRetry={onRefresh}
      />
    );
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('AI: live')).toBeInTheDocument();
    expect(screen.queryByText('Rule-based mode')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders Rule-based mode with cached indicator and interactive Retry button', () => {
    const onRetry = vi.fn();
    render(
      <ProvenanceBadge
        provenance={{ source: 'rules', model: 'rules-v1', cached: true }}
        onRetry={onRetry}
      />
    );
    expect(screen.getByText('Rule-based mode')).toBeInTheDocument();
    expect(screen.getByText('(cached)')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows polite Generating AI insight indicator without Retry or Rule-based mode while loading', () => {
    render(
      <ProvenanceBadge
        provenance={{ source: 'rules', model: 'rules-v1', cached: false }}
        onRetry={vi.fn()}
        isRetrying
      />
    );
    expect(screen.getByText('Generating AI insight...')).toBeInTheDocument();
    expect(screen.queryByText('Rule-based mode')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Retry|Refresh/i })).not.toBeInTheDocument();
  });

  it('satisfies WCAG 2.2 AA automated accessibility rules in both modes', async () => {
    const { container: c1 } = render(
      <ProvenanceBadge
        provenance={{ source: 'gemini', model: 'gemini-2.5-flash', cached: false }}
      />
    );
    expect((await axe(c1)).violations).toHaveLength(0);

    const { container: c2 } = render(
      <ProvenanceBadge
        provenance={{ source: 'rules', model: 'rules-v1', cached: false }}
        onRetry={vi.fn()}
      />
    );
    expect((await axe(c2)).violations).toHaveLength(0);
  });
});
