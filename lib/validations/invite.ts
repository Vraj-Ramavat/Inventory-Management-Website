/**
 * Invite validation schemas
 */

import { z } from "zod";

export const inviteRoleEnum = z.enum(["admin", "supplier", "finance"]);

export const createInviteSchema = z.object({
  email: z.string().email("Valid email is required").transform((v) => v.trim().toLowerCase()),
  role: inviteRoleEnum,
  expiresInDays: z.number().int().min(1).max(30).optional(),
  password: z
    .string()
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v : undefined))
    .refine((v) => !v || v.length >= 6, "Password must be at least 6 characters"),
});

export type CreateInviteFormData = z.infer<typeof createInviteSchema>;
