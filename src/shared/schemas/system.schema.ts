import { z } from 'zod';

export const pingRequestSchema = z.object({
  message: z.string().trim().min(1).max(100).optional(),
});

export type PingRequest = z.infer<typeof pingRequestSchema>;
