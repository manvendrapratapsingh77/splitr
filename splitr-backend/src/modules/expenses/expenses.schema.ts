import { z } from 'zod';

// ─── Split Detail Schemas (discriminated by split_type) ───

const equalSplitSchema = z.object({
  splitType: z.literal('equal'),
  members: z.array(
    z.object({
      userId: z.string().uuid().optional(),
      guestName: z.string().optional(),
    })
  ).min(1, 'At least one member required for split'),
});

const unequalSplitSchema = z.object({
  splitType: z.literal('unequal'),
  members: z.array(
    z.object({
      userId: z.string().uuid().optional(),
      guestName: z.string().optional(),
      amount: z.number().min(0, 'Share amount must be non-negative'),
    })
  ).min(1),
});

const percentageSplitSchema = z.object({
  splitType: z.literal('percentage'),
  members: z.array(
    z.object({
      userId: z.string().uuid().optional(),
      guestName: z.string().optional(),
      percentage: z.number().min(0).max(100),
    })
  ).min(1),
});

const shareSplitSchema = z.object({
  splitType: z.literal('share'),
  members: z.array(
    z.object({
      userId: z.string().uuid().optional(),
      guestName: z.string().optional(),
      shares: z.number().min(0, 'Shares must be non-negative'),
    })
  ).min(1),
});

export const splitDetailsSchema = z.discriminatedUnion('splitType', [
  equalSplitSchema,
  unequalSplitSchema,
  percentageSplitSchema,
  shareSplitSchema,
]);
export type SplitDetails = z.infer<typeof splitDetailsSchema>;

// ─── Expense Schemas ───

export const createExpenseSchema = z.object({
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  description: z.string().min(1, 'Description is required').max(500).trim(),
  paidByUserId: z.string().uuid().optional(),
  paidByGuest: z.string().max(100).optional(),
  originalAmount: z.number().positive('Amount must be positive'),
  originalCurrency: z
    .string()
    .length(3, 'Currency must be a 3-letter ISO code')
    .toUpperCase()
    .default('INR'),
  notes: z.string().max(1000).trim().optional(),
  split: splitDetailsSchema,
}).refine(
  (data) => data.paidByUserId || data.paidByGuest,
  { message: 'Either paidByUserId or paidByGuest must be provided' }
);
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const updateExpenseSchema = z.object({
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  description: z.string().min(1).max(500).trim().optional(),
  originalAmount: z.number().positive().optional(),
  notes: z.string().max(1000).trim().optional(),
});
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

// ─── Query Schemas ───

export const expenseQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  paidBy: z.string().uuid().optional(),
  splitType: z.enum(['equal', 'unequal', 'percentage', 'share']).optional(),
});
export type ExpenseQueryInput = z.infer<typeof expenseQuerySchema>;
