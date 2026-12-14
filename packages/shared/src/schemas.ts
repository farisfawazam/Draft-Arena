import { z } from 'zod';

export const draftModeSchema = z.enum(['ranked_6ban', 'tournament_10ban']);
export const roomControlModeSchema = z.enum(['versus', 'solo', 'bot']);
export const botDifficultySchema = z.enum(['normal', 'pro']);
export const sideSchema = z.enum(['blue', 'red']);

export const createRoomSchema = z.object({
  mode: draftModeSchema.default('tournament_10ban'),
  controlMode: roomControlModeSchema.default('solo'),
  botSide: sideSchema.optional().default('red'),
  botDifficulty: botDifficultySchema.optional().default('pro'),
  turnSeconds: z.number().int().min(10).max(120).default(30),
  blueTeamName: z.string().trim().min(1).max(32).default('Blue Squad'),
  redTeamName: z.string().trim().min(1).max(32).default('Red Squad'),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const analyzeDraftSchema = z.object({
  bluePicks: z.array(z.string().min(1)).max(5),
  redPicks: z.array(z.string().min(1)).max(5),
  blueBans: z.array(z.string().min(1)).max(5).optional().default([]),
  redBans: z.array(z.string().min(1)).max(5).optional().default([]),
  nextSide: sideSchema.optional().default('blue'),
});

export type AnalyzeDraftInput = z.infer<typeof analyzeDraftSchema>;

export const joinRoomSchema = z.object({
  code: z.string().trim().min(4).max(12),
  token: z.string().trim().optional(),
});

export const readyRoomSchema = z.object({
  code: z.string().trim().min(4).max(12),
  side: sideSchema.optional(),
});

export const hoverHeroSchema = z.object({
  code: z.string().trim().min(4).max(12),
  heroId: z.string().min(1).nullable(),
});

export const lockHeroSchema = z.object({
  code: z.string().trim().min(4).max(12),
  heroId: z.string().min(1),
});

export const rematchRoomSchema = z.object({
  code: z.string().trim().min(4).max(12),
});

export const laneSchema = z.enum(['EXP', 'Jungle', 'Mid', 'Gold', 'Roam']);

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(24),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(64),
  favoriteLane: laneSchema.default('Mid'),
  rankTier: z.string().trim().min(2).max(32).default('Mythical Glory'),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(64),
});

export type LoginInput = z.infer<typeof loginSchema>;
