// Unit and accessibility tests for IndoorView, CADR calculator, timer, CR guide, and myths.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import * as aiService from '../../services/ai.js';
import { resetAiCallStatus, setAiCallStatus } from '../../services/aiStatus.js';
import { clearAiTaskCache } from '../../services/aiTaskCache.js';
import { IndoorView } from './IndoorView.js';
import { clampCadrInputs } from './indoorData.js';

describe('IndoorView & Subcomponents', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetAiCallStatus();
    clearAiTaskCache();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('navigates room tabs via keyboard and clamps extreme CADR inputs', async () => {
    const user = userEvent.setup();
    render(<IndoorView aqi={250} cityName="Lucknow" />);

    const livingTab = screen.getByRole('tab', { name: 'Living Room' });
    expect(livingTab).toHaveAttribute('aria-selected', 'true');
    livingTab.focus();
    await user.keyboard('{ArrowRight}');
    const bedroomTab = screen.getByRole('tab', { name: 'Bedroom' });
    expect(bedroomTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(bedroomTab);

    const areaInput = screen.getByLabelText(/Room Area/i);
    fireEvent.change(areaInput, { target: { value: '99999' } });
    expect(clampCadrInputs(-10, 3, 99)).toEqual({ areaSqFt: 10, ceilingHeightFt: 6, targetAch: 12 });
    expect(screen.getByTestId('cadr-cfm')).toHaveTextContent('3750 CFM');
  });

  it('displays Keep Windows Sealed at AQI > 400 and supports timer countdown & AI tips', async () => {
    const { rerender } = render(<IndoorView aqi={425} cityName="Delhi" />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Keep Windows Sealed/i);

    vi.spyOn(aiService, 'getAiResponse').mockResolvedValueOnce({
      task: 'indoor-tips',
      result: { tips: ['Run HEPA at 5 ACH'], urgency: 'high' },
      provenance: { source: 'gemini', model: 'gemini-2.5-flash', cached: false },
    });

    rerender(<IndoorView aqi={250} cityName="Lucknow" />);
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Run HEPA at 5 ACH')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /DIY Corsi-Rosenthal/i }));
    expect(screen.getByText(/Assembly Steps:/i)).toBeInTheDocument();

    const sourceLink = screen.getByRole('link', { name: 'Source' });
    expect(sourceLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('passes household userPreferences to indoor-tips AI task context', async () => {
    const spy = vi.spyOn(aiService, 'getAiResponse').mockResolvedValueOnce({
      task: 'indoor-tips',
      result: { tips: ['Seal kitchen gaps'], urgency: 'high' },
      provenance: { source: 'gemini', model: 'gemini-3.5-flash-lite', cached: false },
    });
    render(
      <IndoorView
        aqi={280}
        cityName="Delhi"
        profile={{ vulnerabilities: ['elderly'], hasPurifier: false, cookingFuel: 'biomass' }}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(spy).toHaveBeenCalled());
    expect(spy.mock.calls[0]?.[0]?.context?.userPreferences).toEqual({
      vulnerability: 'elderly',
      hasPurifier: false,
      cookingFuel: 'biomass',
    });
  });

  it('auto-fetches indoor tips on mount when live AI is configured', async () => {
    setAiCallStatus('live');
    vi.spyOn(aiService, 'getAiResponse').mockResolvedValueOnce({
      task: 'indoor-tips',
      result: { tips: ['Auto-loaded HEPA advice'], urgency: 'high' },
      provenance: { source: 'gemini', model: 'gemini-3.5-flash-lite', cached: false },
    });
    render(<IndoorView aqi={310} cityName="Delhi" />);
    await waitFor(() => expect(screen.getByText('Auto-loaded HEPA advice')).toBeInTheDocument());
    expect(screen.getByText('AI: live')).toBeInTheDocument();
  });

  it('counts down ventilation timer to expiration and passes axe audit', async () => {
    vi.useFakeTimers();
    const { container } = render(<IndoorView aqi={250} cityName="Lucknow" />);
    fireEvent.click(screen.getByRole('button', { name: /Start Flush Timer/i }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
    });
    expect(screen.getByText(/Expired — Close Windows/i)).toBeInTheDocument();
    vi.useRealTimers();
    expect((await axe(container)).violations).toHaveLength(0);
  });

  it('handles height/ACH input changes and NaN/Infinity/zero chaos bounds in CADR calculator', () => {
    render(<IndoorView aqi={250} cityName="Lucknow" />);
    const areaInput = screen.getByLabelText(/Room Area/i);
    const heightInput = screen.getByLabelText(/Ceiling Height/i);
    const achInput = screen.getByLabelText(/Target ACH/i);

    fireEvent.change(heightInput, { target: { value: '12' } });
    fireEvent.change(achInput, { target: { value: '6' } });
    expect(screen.getByTestId('cadr-cfm')).not.toHaveTextContent('NaN');

    for (const val of ['0', '-1', 'NaN', '1e9']) {
      fireEvent.change(areaInput, { target: { value: val } });
      fireEvent.change(heightInput, { target: { value: val } });
      fireEvent.change(achInput, { target: { value: val } });
      expect(screen.getByTestId('cadr-cfm').textContent).not.toContain('NaN');
    }

    expect(clampCadrInputs(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)).toEqual({
      areaSqFt: 150,
      ceilingHeightFt: 9,
      targetAch: 5,
    });
  });
});
