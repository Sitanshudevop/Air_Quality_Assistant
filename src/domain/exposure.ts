// Relative inhaled particulate dose calculations and uncertainty estimation.
import { ASSUMPTIONS } from './assumptions.js';
import type { ExposureParams, ExposureResult } from './types.js';

/** Required non-medical disclaimer attached to all exposure calculations. */
export const EXPOSURE_DISCLAIMER =
  'Relative dose estimate based on aerosol physics models. Not medical advice.';

interface ResolvedCoefficients {
  vNom: number; vLow: number; vHigh: number;
  fNom: number; fLow: number; fHigh: number;
  etaNom: number; etaLow: number; etaHigh: number;
  wNom: number; wLow: number; wHigh: number;
}

/** Maps environment name to registered assumption identifier. */
function getEnvKey(env?: string): string {
  if (env === 'indoor') return 'env_indoor_closed';
  if (env === 'outdoor') return 'env_outdoors';
  if (env === 'transit') return 'env_auto_rickshaw';
  return `env_${env ?? 'outdoors'}`;
}

/** Maps vulnerability demographic to registered assumption identifier. */
function getVulnKey(vuln?: string): string {
  if (vuln === 'asthmatic') return 'vuln_respiratory';
  if (vuln === 'general') return 'vuln_healthy_adult';
  return `vuln_${vuln ?? 'healthy_adult'}`;
}

/**
 * Resolves nominal, low, and high coefficient bounds for exposure calculation.
 *
 * @param params - Exposure parameters.
 * @returns Resolved coefficients bundle.
 */
function resolveCoefficients(params: ExposureParams): ResolvedCoefficients {
  const act = params.activity ?? params.activityLevel ?? 'light';
  const envParam = params.microenvironment ?? params.environment;
  const vulnParam = params.vulnerability ?? params.vulnerabilityGroup;

  const vRec = ASSUMPTIONS[`ventilation_${act}`] ?? ASSUMPTIONS.ventilation_light;
  const fRec = ASSUMPTIONS[getEnvKey(envParam)] ?? ASSUMPTIONS.env_outdoors;
  const etaRec = ASSUMPTIONS[`mask_${params.maskType}`] ?? ASSUMPTIONS.mask_none;
  const wRec = ASSUMPTIONS[getVulnKey(vulnParam)] ?? ASSUMPTIONS.vuln_healthy_adult;

  return {
    vNom: vRec.value / 1000, vLow: vRec.low / 1000, vHigh: vRec.high / 1000,
    fNom: fRec.value, fLow: fRec.low, fHigh: fRec.high,
    etaNom: etaRec.value, etaLow: etaRec.low, etaHigh: etaRec.high,
    wNom: wRec.value, wLow: wRec.low, wHigh: wRec.high,
  };
}

/** Rounds finite numeric values to 2 decimals, falling back cleanly on non-finite overflow. */
function roundTwo(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(2)) : 0;
}

/**
 * Calculates relative inhaled PM2.5 dose (ug), percentage change vs baseline, and uncertainty range.
 *
 * @param params - Scenario exposure parameters.
 * @returns Exposure calculation result with non-medical caveat.
 */
export function calculateRelativeDose(params: ExposureParams): ExposureResult {
  const pm25 = Number.isFinite(params.pm25) ? Math.min(100_000, Math.max(0, params.pm25)) : 0;
  const duration = Number.isFinite(params.durationMinutes) ? Math.min(525_600, Math.max(0, params.durationMinutes)) : 0;
  const coeff = resolveCoefficients(params);

  const dose = pm25 * coeff.vNom * duration * (1 - coeff.etaNom) * coeff.fNom * coeff.wNom;
  const baselineDose = pm25 * coeff.vNom * duration * 1.0 * 1.0 * 1.0;

  const doseLow = pm25 * coeff.vLow * duration * (1 - coeff.etaHigh) * coeff.fLow * coeff.wLow;
  const doseHigh = pm25 * coeff.vHigh * duration * (1 - coeff.etaLow) * coeff.fHigh * coeff.wHigh;

  let percentageChange = 0;
  if (Number.isFinite(baselineDose) && baselineDose > 0 && Number.isFinite(dose)) {
    percentageChange = Number((((dose - baselineDose) / baselineDose) * 100).toFixed(1));
  }

  const roundedDose = roundTwo(dose);
  const roundedBaseline = roundTwo(baselineDose);
  const uRange: readonly [number, number] = [roundTwo(doseLow), roundTwo(doseHigh)];

  return {
    relativeDoseUg: roundedDose,
    relativeDose: roundedDose,
    baselineDoseUg: roundedBaseline,
    baselineDose: roundedBaseline,
    percentageChange,
    uncertaintyRangeUg: uRange,
    uncertaintyRange: uRange,
    caveat: EXPOSURE_DISCLAIMER,
  };
}
