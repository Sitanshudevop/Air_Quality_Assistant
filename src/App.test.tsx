// Unit, integration, landmark, and accessibility tests for App component.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { App } from './App.js';
import { DEMO_BANNER_TEXT } from './state/mode.js';
import { resetAiCallStatus } from './services/aiStatus.js';

describe('App Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetAiCallStatus();
    window.localStorage.clear();
    document.documentElement.className = '';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ configured: false }),
    } as Response);
  });

  it('renders Live mode empty state by default without invoking geolocation and updates live footer badge', async () => {
    const geoFn = vi.fn();
    Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: geoFn }, configurable: true });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ configured: true }),
    } as Response);

    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /^Saans$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Live Air Quality/i })).toBeInTheDocument();
    expect(screen.queryByText(DEMO_BANNER_TEXT)).not.toBeInTheDocument();
    expect(geoFn).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByTestId('ai-status')).toHaveTextContent('AI: live');
    });
  });

  it('displays rule-based footer badge when service is not configured or fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
    } as Response);

    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('ai-status')).toHaveTextContent('AI: rule-based mode');
    });
  });

  it('displays rule-based footer badge when fetch throws network error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network offline'));

    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('ai-status')).toHaveTextContent('AI: rule-based mode');
    });
  });

  it('renders semantic landmarks, skip link, and demo banner when demo mode is launched', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByText(DEMO_BANNER_TEXT)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Try the demo/i }));
    expect(screen.getByText(DEMO_BANNER_TEXT)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('ai-status')).toHaveTextContent(/AI: (live|rule-based mode)/);
      expect(screen.getByRole('heading', { name: /Next 24-48h Hourly Outlook/i })).toBeInTheDocument();
    });
  });

  it('toggles mode and updates demo banner presence', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.queryByText(DEMO_BANNER_TEXT)).not.toBeInTheDocument();
    const modeBtn = screen.getByRole('button', { name: /Current mode is/i });
    await user.click(modeBtn);

    // Switching from initial live mode to demo renders demo banner
    expect(screen.getByText(DEMO_BANNER_TEXT)).toBeInTheDocument();
    await user.click(modeBtn);
    expect(screen.queryByText(DEMO_BANNER_TEXT)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('ai-status')).toHaveTextContent(/AI: (live|rule-based mode)/));
  });

  it('toggles dark theme class on document element', async () => {
    const user = userEvent.setup();
    render(<App />);

    const themeBtn = screen.getAllByRole('button', { name: /Switch to dark theme/i })[0];
    await user.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightBtn = screen.getAllByRole('button', { name: /Switch to light theme/i })[0];
    await user.click(lightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('opens and closes Guided Tour and Profile Wizard modals', async () => {
    const user = userEvent.setup();
    render(<App />);

    const tourBtn = screen.getAllByRole('button', { name: 'Guided Tour' })[0];
    await user.click(tourBtn);
    await waitFor(() => expect(screen.getByRole('dialog', { name: /Dual Operating Modes/i })).toBeInTheDocument(), { timeout: 5000 });
    await user.click(screen.getByRole('button', { name: 'Skip Tour' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const profileBtn = screen.getAllByRole('button', { name: 'Family Profile' })[0];
    await user.click(profileBtn);
    await waitFor(() => expect(screen.getByRole('dialog', { name: /Family Smog Profile/i })).toBeInTheDocument(), { timeout: 5000 });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }, 15000);

  it('switches tabs when header navigation links are clicked', async () => {
    const user = userEvent.setup();
    render(<App />);

    for (const label of ['Daily Routine', 'Indoor Hacks', 'Impact Explainer', 'Assistant', 'Community Kit']) {
      const navBtn = screen.getAllByRole('button', { name: label })[0];
      await user.click(navBtn);
      expect(navBtn).toHaveAttribute('aria-current', 'page');
    }
  });

  it('passes automated accessibility audits and honors ?mode=demo URL override', async () => {
    window.history.replaceState({}, '', '/?mode=demo');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ configured: true }),
    } as Response);

    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(<App />));
    });
    await waitFor(() => {
      expect(screen.getByTestId('ai-status')).toHaveTextContent('AI: live');
      expect(screen.getByRole('heading', { name: /Next 24-48h Hourly Outlook/i })).toBeInTheDocument();
    });
    const results = await axe(container);
    expect(results.violations).toEqual([]);
    window.history.replaceState({}, '', '/');
  }, 15000);

  it('omits inline Personalize your plan card and recalculates verdicts, briefing, and routine via sidebar Family Profile modal', async () => {
    window.history.replaceState({}, '', '/?mode=demo');
    const user = userEvent.setup();
    render(<App />);

    // Select Mumbai (Moderate -> healthy_adult vs child verdicts) and confirm inline card is absent
    await user.selectOptions(screen.getByLabelText(/Demo City/i), 'mumbai');
    expect(screen.queryByRole('heading', { name: /Personalize your plan/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Update my plan/i })).not.toBeInTheDocument();

    // Personalize household and commute mode via sidebar Family Profile modal
    const profileBtn = screen.getAllByRole('button', { name: 'Family Profile' })[0];
    await user.click(profileBtn);
    await waitFor(() => expect(screen.getByRole('dialog', { name: /Family Smog Profile/i })).toBeInTheDocument(), { timeout: 5000 });

    await user.selectOptions(screen.getByLabelText(/^Vulnerability$/i), 'child');
    await user.selectOptions(screen.getByLabelText(/^Commute Mode$/i), 'walk');
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));

    await waitFor(() => expect(screen.getByText(/Profile saved successfully/i)).toBeInTheDocument());
    expect(JSON.parse(window.localStorage.getItem('saans_user_profile_v1') || '{}')).toMatchObject({
      vulnerability: 'child',
      commuteMode: 'walk',
    });

    // Morning Walk verdict updates immediately on Mumbai AQI & checklist updates
    expect(screen.getByText(/watch sensitive children/i)).toBeInTheDocument();

    // Daily Routine reads updated walk + child profile immediately
    await user.click(screen.getAllByRole('button', { name: 'Daily Routine' })[0]);
    await waitFor(() => expect(screen.getByText(/Wear a fitted N95 mask on walks/i)).toBeInTheDocument());
    window.history.replaceState({}, '', '/');
  }, 15000);
});
