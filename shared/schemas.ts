// Shared Zod schemas and validation rules for client and server.
import { z } from 'zod';

/** Allowed AI task names. */
export const AllowedTasks = [
  'narrate-plan',
  'explain-impact',
  'chat',
  'indoor-tips',
  'community-message',
] as const;

/** Zod schema for allowed task type. */
export const taskSchema = z.enum(AllowedTasks);

/** Allowed pollutant concentration keys matching Open-Meteo/domain inputs. */
export const pollutantsSchema = z
  .object({
    pm2_5: z.number().finite().min(0).max(5000).optional(),
    pm10: z.number().finite().min(0).max(5000).optional(),
    no2: z.number().finite().min(0).max(5000).optional(),
    so2: z.number().finite().min(0).max(5000).optional(),
    co: z.number().finite().min(0).max(1000).optional(),
    o3: z.number().finite().min(0).max(5000).optional(),
  })
  .strict()
  .optional();

/** Allowed household commute modes forwarded in AI userPreferences. */
export const commuteModePrefSchema = z.enum([
  'car', 'two_wheeler', 'two-wheeler', 'walk', 'bus', 'metro', 'auto', 'unspecified',
]);

/** Allowlisted user profile preferences forwarded to AI context. */
export const userPreferencesSchema = z
  .object({
    vulnerability: z.enum(['healthy_adult', 'child', 'elderly', 'respiratory', 'pregnant']).optional(),
    commuteMode: commuteModePrefSchema.optional(),
    hasPurifier: z.boolean().optional(),
    cookingFuel: z.enum(['lpg', 'induction', 'biomass']).optional(),
  })
  .strict()
  .optional();

/** Context provided to AI tasks. */
export const contextSchema = z.object({
  aqi: z.number().int().min(0).max(1000),
  city: z.string().trim().min(1).max(100).regex(/^[\p{L}\p{N}\s.,'()-]+$/u),
  facts: z.array(z.string().max(300)).max(20).default([]),
  pollutants: pollutantsSchema,
  userPreferences: userPreferencesSchema,
});

/** Request schema for AI proxy requests. */
export const aiRequestSchema = z.object({
  task: taskSchema,
  context: contextSchema,
  userText: z.string().max(1000).optional(),
});

/** Provenance metadata attached to all AI outputs. */
export const provenanceSchema = z.object({
  source: z.enum(['gemini', 'rules']),
  model: z.string().min(1),
  cached: z.boolean(),
  latencyMs: z.number().nonnegative().optional(),
  reason: z.string().optional(),
});

/** Output schema for indoor-tips task. */
export const indoorTipsOutputSchema = z.object({
  tips: z.array(z.string().min(1)).min(1).max(10),
  urgency: z.enum(['low', 'medium', 'high']),
});

/** Output schema for chat task. */
export const chatOutputSchema = z.object({
  reply: z.string().min(1),
  suggestedActions: z.array(z.string().min(1)).max(5).optional(),
});

/** Output schema for narrate-plan task. */
export const narratePlanOutputSchema = z.object({
  narrative: z.string().min(1),
  recommendations: z.array(z.string().min(1)).max(5),
});

/** Output schema for explain-impact task. */
export const explainImpactOutputSchema = z.object({
  explanation: z.string().min(1),
  highlights: z.array(z.string().min(1)).max(4).optional(),
  healthAdvice: z.string().min(1),
});

/** Output schema for community-message task. */
export const communityMessageOutputSchema = z.object({
  message: z.string().min(1),
  urgency: z.enum(['low', 'medium', 'high']),
});

/** Generic AI proxy successful response schema. */
export const aiResponseSchema = z.object({
  task: taskSchema,
  result: z.unknown(),
  provenance: provenanceSchema,
});

/** Response schema for GET /api/ai-status configuration probe. */
export const aiStatusSchema = z.object({
  configured: z.boolean(),
});
