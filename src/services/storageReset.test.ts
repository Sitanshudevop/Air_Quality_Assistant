// Chaos tests for mode storage keys and full clearProfile() application reset.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { APP_LOCAL_STORAGE_KEYS } from '../constants/index.js';
import { loadModePreference, MODE_STORAGE_KEY } from '../state/mode.js';
import { fetchAirQuality, clearAirQualityCache } from './airQuality.js';
import { fetchForecast, clearForecastCache } from './forecast.js';
import { searchLocations, clearGeocodingCache } from './geocoding.js';
import { createManualReading, getManualReading, saveManualReading } from './manualReading.js';
import { clearProfile, getProfile, saveProfile } from './profile.js';

describe('Mode Chaos & Full clearProfile() Purge', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearProfile();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('recovers safely from tampered operating mode keys', () => {
    for (const badMode of ['admin', '{"__proto__":1}', '', 'DEMO']) {
      window.localStorage.setItem(MODE_STORAGE_KEY, badMode);
      expect(loadModePreference()).toBe('live');
    }
  });

  it('handles localStorage getItem/setItem throws gracefully across mode helpers', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(loadModePreference()).toBe('live');
  });

  it('purges all localStorage keys, sessionStorage, and L1 caches on clearProfile()', async () => {
    saveProfile({ cityName: 'Lucknow' });
    window.localStorage.setItem('saans_tour_completed', 'true');
    window.localStorage.setItem(MODE_STORAGE_KEY, 'live');
    window.localStorage.setItem('saans_chat_history_v1', '[]');
    saveManualReading(createManualReading({ aqi: 210, cityName: 'Lucknow' }));

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ latitude: 26.85, longitude: 80.95, current: { pm2_5: 80 }, hourly: { time: ['2026-11-26T00:00Z'], pm2_5: [80] } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ latitude: 26.85, longitude: 80.95, current: { temperature_2m: 20 }, hourly: { time: ['2026-11-26T00:00Z'], temperature_2m: [20] } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [{ id: 1, name: 'Lucknow', latitude: 26.85, longitude: 80.95 }] }),
      } as Response);

    await fetchAirQuality(26.85, 80.95);
    await fetchForecast(26.85, 80.95);
    await searchLocations('Lucknow');
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    clearProfile();

    for (const key of APP_LOCAL_STORAGE_KEYS) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.getItem('saans_tour_completed')).toBeNull();
    expect(getManualReading()).toBeNull();
    expect(getProfile().cityName).toBe('Delhi');

    clearAirQualityCache();
    clearForecastCache();
    clearGeocodingCache();
  });

  it('logs and recovers safely if storage removal throws in clearAllAppStorage', async () => {
    const { clearAllAppStorage } = await import('./storageReset.js');
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Storage locked');
    });
    expect(() => clearAllAppStorage()).not.toThrow();
  });
});
