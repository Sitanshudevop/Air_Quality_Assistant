// Deterministic daily routine action rules based on AQI and user profile.
import { COMMUTE_SPECS, COOKING_SPECS, VULNERABILITY_SPECS } from './routineSpecs.js';
import type { AqiCategory, RoutineItem, UserProfile, VulnerabilityGroup } from './types.js';

/** Builds morning routine items for wake and commute blocks. */
function buildMorningItems(isPoorOrWorse: boolean, hasPurifier: boolean, commuteMode: string): RoutineItem[] {
  const cSpec = COMMUTE_SPECS[commuteMode] ?? COMMUTE_SPECS.car;
  const wakeAction = isPoorOrWorse
    ? (hasPurifier ? 'Keep external windows sealed and run bedroom purifier on clean cycle.' : 'Keep external windows sealed, block door under-gaps, and damp-wipe dusty sills.')
    : (hasPurifier ? 'Ventilate briefly if morning air is clear; run purifier low if traffic builds.' : 'Ventilate rooms briefly if morning air feels clear and check local AQI.');

  return [
    {
      id: 'routine-wake', timeBlock: 'wake', action: wakeAction,
      why: isPoorOrWorse ? 'Nocturnal thermal inversion traps ground-level particulates below 100m.' : 'Early morning conditions allow brief air exchange before morning rush hour.',
      effort: 'low', costBand: 'free',
      impactEstimate: isPoorOrWorse ? '-40% to -60% morning particle infiltration' : 'Maintains indoor air freshness',
      reasonCodes: ['INVERSION_PEAK', hasPurifier ? 'PURIFIER_CLEAN' : 'SEAL_WINDOWS'],
      facts: ['Morning inversion mixing height is 4x shallower than afternoon', hasPurifier ? 'Purifier reduces bedroom PM2.5 by 85%' : 'Wet wiping prevents fine dust resuspension'],
    },
    {
      id: 'routine-commute', timeBlock: 'commute', action: cSpec.action, why: cSpec.why,
      effort: 'medium', costBand: cSpec.costBand, impactEstimate: cSpec.impact,
      reasonCodes: [cSpec.code, 'ROADWAY_EXHAUST'],
      facts: ['Traffic corridor PM2.5 concentrations exceed neighborhood levels by 2-3x', 'N95 mask blocks 95% of aerosols'],
    },
  ];
}

/** Builds daytime routine items for work/school, midday, and exercise blocks. */
function buildDaytimeItems(isPoorOrWorse: boolean, vulnerability: VulnerabilityGroup): RoutineItem[] {
  const vSpec = VULNERABILITY_SPECS[vulnerability] ?? VULNERABILITY_SPECS.healthy_adult;
  return [
    {
      id: 'routine-school', timeBlock: 'work_school', action: isPoorOrWorse ? vSpec.poor : vSpec.clear, why: vSpec.why,
      effort: 'low', costBand: 'free', impactEstimate: '-50% vulnerable group respiratory dose',
      reasonCodes: [vSpec.code, 'INDOOR_PROTECTION'],
      facts: ['Vulnerable lungs absorb higher relative doses', 'Closed doors cut indoor infiltration by 40%'],
    },
    {
      id: 'routine-midday', timeBlock: 'midday',
      action: isPoorOrWorse ? 'Keep windows shut; do not open for midday airing if AQI remains above 200.' : 'Open windows for a 20-30 minute cross-ventilation window to flush indoor CO2.',
      why: 'Solar surface warming lifts the boundary layer, yielding the lowest diurnal PM2.5.',
      effort: 'low', costBand: 'free', impactEstimate: 'Flushes indoor CO2 while managing particulate ingress',
      reasonCodes: ['DIURNAL_SOLAR_WINDOW', 'VENTILATION_TIMING'],
      facts: ['Midday atmospheric mixing height reaches 800-1200m', 'CO2 levels drop without high PM2.5 spike'],
    },
    {
      id: 'routine-exercise', timeBlock: 'exercise',
      action: isPoorOrWorse ? 'Shift workouts indoors (yoga or indoor strength); avoid high-exertion outdoor running.' : 'Schedule outdoor exercise between 12:30 PM and 3:30 PM during peak solar convective mixing.',
      why: 'Aerobic exertion increases minute ventilation from 7 L/min to 48 L/min, inhaling 7x more soot.',
      effort: 'medium', costBand: 'free', impactEstimate: isPoorOrWorse ? '-85% exercise inhaled dose' : 'Optimizes exercise timing',
      reasonCodes: ['EXERCISE_MODIFICATION', 'HEAVY_VENTILATION'],
      facts: ['Heavy exercise minute ventilation reaches 48 L/min', 'Indoor workouts reduce inhaled PM2.5 significantly'],
    },
  ];
}

/** Builds evening and nighttime routine items for cooking, evening, and sleep blocks. */
function buildNightItems(fuel: 'lpg' | 'induction' | 'biomass', hasPurifier: boolean): RoutineItem[] {
  const cookSpec = COOKING_SPECS[fuel] ?? COOKING_SPECS.lpg;
  const sleepAction = hasPurifier
    ? 'Run bedroom air purifier on low/night mode 1.5m from headboard; damp mop floor before bed.'
    : 'Seal bedroom window cracks with damp cloth or draft stoppers and damp mop floor before bed.';
  return [
    {
      id: 'routine-cooking', timeBlock: 'cooking', action: cookSpec.action,
      why: 'High-heat cooking emits PM2.5 spikes exceeding 400 ug/m3 and combustion NO2.',
      effort: 'low', costBand: 'free', impactEstimate: '-70% cooking aerosol dispersion to living areas',
      reasonCodes: ['KITCHEN_ISOLATION', cookSpec.code], facts: ['Frying oils generate ultra-fine aerosol spikes', cookSpec.fact],
    },
    {
      id: 'routine-evening', timeBlock: 'evening',
      action: 'Avoid burning agarbatti (incense) or mosquito coils; use electric vaporizers if needed.',
      why: 'One incense stick emits over 40 mg of particulate matter, worse than passive tobacco smoke.',
      effort: 'low', costBand: 'free', impactEstimate: 'Eliminates major indoor particulate emission source',
      reasonCodes: ['BAN_INCENSE', 'INDOOR_SOURCE_CONTROL'],
      facts: ['Incense releases 40mg of soot plus benzene and formaldehyde', 'Mosquito coils generate high particulate loads'],
    },
    {
      id: 'routine-sleep', timeBlock: 'sleep', action: sleepAction,
      why: 'Sleeping represents 8 hours of continuous exposure; damp mopping prevents dust resuspension.',
      effort: 'low', costBand: 'free', impactEstimate: hasPurifier ? '-80% overnight inhaled particulate dose' : '-45% overnight dust resuspension',
      reasonCodes: [hasPurifier ? 'BEDROOM_PURIFIER_PLACEMENT' : 'SLEEP_GAP_SEALING', 'DAMP_MOPPING'],
      facts: ['8 hours of sleep accounts for 33% of daily inhalation', 'Damp mopping avoids dry dust resuspension'],
    },
  ];
}

/**
 * Generates an explainable 8-period daily routine based on AQI category and profile.
 *
 * @param category - Current or estimated AQI category.
 * @param profile - Optional user demographic and lifestyle profile.
 * @returns Array of explainable routine action items.
 */
export function generateRoutine(category: AqiCategory, profile?: UserProfile): readonly RoutineItem[] {
  const isPoorOrWorse = category === 'Poor' || category === 'Very Poor' || category === 'Severe';
  const commuteMode = profile?.commuteMode ?? 'car';
  const hasPurifier = Boolean(profile?.hasPurifier);
  const vulnerability: VulnerabilityGroup = profile?.vulnerability ?? 'child';
  const cookingFuel = profile?.cookingFuel ?? 'lpg';

  return [
    ...buildMorningItems(isPoorOrWorse, hasPurifier, commuteMode),
    ...buildDaytimeItems(isPoorOrWorse, vulnerability),
    ...buildNightItems(cookingFuel, hasPurifier),
  ];
}
