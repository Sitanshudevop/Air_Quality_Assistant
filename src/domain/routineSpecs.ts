// Static rule specifications for commute, vulnerability, and cooking routine adaptation.
import type { VulnerabilityGroup } from './types.js';

/** Commute protection action specification. */
export interface CommuteSpec {
  readonly action: string;
  readonly why: string;
  readonly costBand: 'free' | 'low' | 'moderate';
  readonly impact: string;
  readonly code: string;
}

/** Vulnerability group action specification. */
export interface VulnerabilitySpec {
  readonly poor: string;
  readonly clear: string;
  readonly why: string;
  readonly code: string;
}

/** Cooking fuel action specification. */
export interface CookingSpec {
  readonly action: string;
  readonly fact: string;
  readonly code: string;
}

/** Lookup specs keyed by normalized commute mode. */
export const COMMUTE_SPECS: Record<string, CommuteSpec> = {
  two_wheeler: {
    action: 'Wear a certified N95 respirator snugly and avoid arterial truck corridors.',
    why: 'Two-wheeler commuters face direct on-road tailpipe soot; N95 captures 95% of fine particles.',
    costBand: 'low', impact: '-95% commuter inhaled particulate dose', code: 'N95_MANDATORY',
  },
  walk: {
    action: 'Wear a fitted N95 mask on walks, pick shaded side streets, and keep pace gentle.',
    why: 'Pedestrians breathing faster along kerbsides inhale concentrated vehicle exhaust.',
    costBand: 'low', impact: '-90% pedestrian inhaled particulate dose', code: 'N95_MANDATORY',
  },
  bus: {
    action: 'Wait away from idling bus tailpipes, sit away from open doors, and wear a snug N95 mask.',
    why: 'Open-door buses mix diesel exhaust rapidly; an N95 filter blocks fine soot.',
    costBand: 'low', impact: '-85% bus commute particulate dose', code: 'TRANSIT_N95',
  },
  metro: {
    action: 'Use enclosed air-conditioned Metro coaches and wear an N95 mask on station approach walks.',
    why: 'Filtered Metro cabins lower transit PM2.5 versus street-level exposure.',
    costBand: 'low', impact: '-80% commute particulate dose', code: 'METRO_TRANSIT',
  },
  car: {
    action: 'Keep vehicle windows closed and set air conditioning to internal recirculation.',
    why: 'Cabin recirculation mode blocks up to 75% of roadway particulate ingress.',
    costBand: 'free', impact: '-75% cabin particulate ingress', code: 'CAR_RECIRCULATION',
  },
};

/** Lookup specs keyed by household vulnerability group. */
export const VULNERABILITY_SPECS: Record<VulnerabilityGroup, VulnerabilitySpec> = {
  child: {
    poor: 'Suspend outdoor morning sports and school assemblies; keep activities in sealed classrooms.',
    clear: 'Maintain indoor classroom learning and avoid dusty unpaved playgrounds.',
    why: 'Child minute ventilation per kg body mass is 2-3x higher than adults.',
    code: 'CHILD_VULNERABILITY',
  },
  elderly: {
    poor: 'Keep senior family members indoors during hazy mornings and defer errands past noon.',
    clear: 'Encourage light senior mobility indoors or in shaded noon hours.',
    why: 'Senior cardiovascular and lung tissues face heightened stress from fine PM2.5.',
    code: 'ELDERLY_VULNERABILITY',
  },
  pregnant: {
    poor: 'Avoid roadside chores and smoke during pregnancy; rest in low-draft indoor rooms.',
    clear: 'Limit outdoor errands to brief low-traffic afternoon windows during pregnancy.',
    why: 'Ultrafine combustion particles trigger inflammatory stress affecting fetal growth.',
    code: 'PREGNANT_VULNERABILITY',
  },
  respiratory: {
    poor: 'Keep quick-relief inhaler accessible, seal workplace windows, and mask before stepping out.',
    clear: 'Keep prescribed inhaler handy and avoid dusty traffic intersections.',
    why: 'Sensitive airways constrict rapidly under acute PM2.5 and NO2 peaks.',
    code: 'RESPIRATORY_VULNERABILITY',
  },
  healthy_adult: {
    poor: 'Keep workroom doors sealed and move outdoor breaks inside away from road dust.',
    clear: 'Take brief breaks in greenery away from arterial vehicle exhaust.',
    why: 'Even healthy lungs accumulate reversible airway inflammation in heavy winter smog.',
    code: 'ADULT_EXPOSURE',
  },
};

/** Lookup specs keyed by primary household cooking fuel. */
export const COOKING_SPECS: Record<'lpg' | 'induction' | 'biomass', CookingSpec> = {
  lpg: {
    action: 'Turn exhaust fan on 1 minute before cooking, keep kitchen door closed, and use lids.',
    fact: 'Gas stoves produce NO2 and fine carbon soot', code: 'EXHAUST_MANDATORY',
  },
  induction: {
    action: 'Run kitchen exhaust while frying or tadka and cover pans with lids to trap oil mist.',
    fact: 'Induction produces zero combustion emissions', code: 'EXHAUST_MANDATORY',
  },
  biomass: {
    action: 'Avoid indoor biomass or chulha smoke; switch to electric/LPG where viable and vent smoke directly outdoors.',
    fact: 'Biomass combustion releases severe indoor PM2.5 and black carbon', code: 'BIOMASS_AVOIDANCE',
  },
};
