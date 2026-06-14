import { z } from 'zod';

// ─── Group Schemas ───

export const createGroupSchema = z.object({
  name: z.string().min(1, 'Group name is required').max(100).trim(),
  description: z.string().max(500).trim().optional(),
  homeCurrency: z
    .string()
    .length(3, 'Currency must be a 3-letter ISO code')
    .toUpperCase()
    .default('INR'),
});
export type CreateGroupInput = z.infer<typeof createGroupSchema>;

export const updateGroupSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).trim().optional(),
  homeCurrency: z.string().length(3).toUpperCase().optional(),
  archivedAt: z.string().datetime().nullable().optional(),
});
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;

// ─── Member Schemas ───

export const addMemberSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase().trim()),
  joinedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  role: z.enum(['admin', 'member']).default('member'),
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

export const updateMemberSchema = z.object({
  leftAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .nullable()
    .optional(),
  role: z.enum(['admin', 'member']).optional(),
});
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

// ─── Query Schemas ───

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationInput = z.infer<typeof paginationSchema>;
