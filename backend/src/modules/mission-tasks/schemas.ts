import { z } from "zod";

export const createMissionTaskSchema = z.object({
  body: z.object({
    satelliteId: z.string().uuid(),
    name: z.string().min(1).max(255),
    description: z.string().optional(),
    priority: z.number().int().min(1).max(5),
    durationSeconds: z.number().int().min(1),
    deadline: z.string().datetime({ offset: true }).or(z.string().datetime()),
    requiredFrequencyBand: z.enum(["UHF", "S_BAND", "X_BAND", "KA_BAND", "KU_BAND"]).optional().default("S_BAND"),
    minDataRateMbps: z.number().positive().optional().default(10.0),
    targetBytes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  }),
});

export const updateMissionTaskSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    name: z.string().min(1).max(255).optional(),
    description: z.string().optional(),
    priority: z.number().int().min(1).max(5).optional(),
    durationSeconds: z.number().int().min(1).optional(),
    deadline: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
    status: z.enum(["CANCELLED"]).optional(),
    requiredFrequencyBand: z.enum(["UHF", "S_BAND", "X_BAND", "KA_BAND", "KU_BAND"]).optional(),
    minDataRateMbps: z.number().positive().optional(),
    targetBytes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  }),
});

export const getMissionTaskSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});
