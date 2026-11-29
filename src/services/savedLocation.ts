// Zod-validated browser persistence for the user's last selected Live city coordinates.
import { z } from 'zod';
import { roundCoordinates } from './geolocation.js';

/** Storage key for persisted Live city coordinates and label. */
const SAVED_LOCATION_STORAGE_KEY = 'saans_saved_location_v1';

const savedLocationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  label: z.string().trim().min(1).max(120),
});

/** Validated persisted Live city location descriptor. */
export type SavedLiveLocation = z.infer<typeof savedLocationSchema>;

/**
 * Persists the user's chosen live city with privacy-rounded 2-decimal coordinates.
 *
 * @param lat - Latitude in decimal degrees.
 * @param lon - Longitude in decimal degrees.
 * @param label - Human-readable city display label.
 */
export function saveLiveLocation(lat: number, lon: number, label: string): void {
  const rounded = roundCoordinates(lat, lon);
  const parsed = savedLocationSchema.safeParse({ lat: rounded.lat, lon: rounded.lon, label });
  if (!parsed.success) return;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SAVED_LOCATION_STORAGE_KEY, JSON.stringify(parsed.data));
    }
  } catch {
    // Ignore storage quota or security errors
  }
}

/**
 * Loads the persisted live city from localStorage, purging corrupted entries safely.
 *
 * @returns Validated SavedLiveLocation or null when absent or invalid.
 */
export function loadSavedLiveLocation(): SavedLiveLocation | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVED_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = savedLocationSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      window.localStorage.removeItem(SAVED_LOCATION_STORAGE_KEY);
      return null;
    }
    return parsed.data;
  } catch {
    try {
      window.localStorage?.removeItem(SAVED_LOCATION_STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}
