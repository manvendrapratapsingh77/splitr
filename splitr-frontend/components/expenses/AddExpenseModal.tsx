'use client';

import * as React from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import api from '@/lib/api';

const splitMemberSchema = z.object({
  userId: z.string().uuid().optional(),
  guestName: z.string().optional(),
  amount: z.number().optional(),
  percentage: z.number().optional(),
  shares: z.number().optional(),
});

const expenseSchema = z.object({
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1, 'Description is required'),
  paidByUserId: z.string().uuid().optional(),
  paidByGuest: z.string().optional(),
  originalAmount: z.number().positive(),
  originalCurrency: z.string().length(3).default('INR'),
  notes: z.string().optional(),
  split: z.object({
    splitType: z.enum(['equal', 'unequal', 'percentage', 'share']),
    members: z.array(splitMemberSchema).min(1),
  }),
}).refine(
  (data) => data.paidByUserId || data.paidByGuest,
  { message: 'Payer must be specified', path: ['paidByUserId'] }
);

type ExpenseFormValues = z.infer<typeof expenseSchema>;

interface AddExpenseModalProps {
  groupId: string;
  members: Array<{ id: string; displayName: string }>;
  onSuccess?: () => void;
  children: React.ReactNode;
}

export function AddExpenseModal({ groupId, members, onSuccess, children }: AddExpenseModalProps) {
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      expenseDate: new Date().toISOString().split('T')[0],
      originalCurrency: 'INR',
      split: {
        splitType: 'equal',
        members: members.map((m) => ({ userId: m.id })),
      },
    },
  });

  const { fields, append, remove } = useFieldArray({
    name: 'split.members',
    control,
  });

  const splitType = watch('split.splitType');

  const onSubmit = async (data: ExpenseFormValues) => {
    setIsSubmitting(true);
    setError('');
    try {
      await api.post(`groups/${groupId}/expenses`, { json: data });
      setOpen(false);
      reset({
        expenseDate: new Date().toISOString().split('T')[0],
        originalCurrency: 'INR',
        description: '',
        originalAmount: undefined as any,
        notes: '',
        split: {
          splitType: 'equal',
          members: members.map((m) => ({ userId: m.id })),
        },
      });
      onSuccess?.();
    } catch (err: any) {
      let message = 'Failed to create expense.';
      if (err && err.response) {
        try {
          const body = await err.response.json();
          message = body.error?.message || body.message || message;
        } catch {
          message = err.message || message;
        }
      } else if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
            <DialogDescription>Record a new shared expense.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-6">
            {error && (
              <div className="bg-crimson/5 text-crimson text-sm px-4 py-3 rounded-lg border border-crimson/20">
                {error}
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <label className="text-sm font-medium text-ink">Description</label>
                <input
                  {...register('description')}
                  placeholder="e.g. Electricity Bill"
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-indigo/30"
                />
                {errors.description && <span className="text-xs text-crimson">{errors.description.message}</span>}
              </div>

              <div className="grid gap-2">
                <label className="text-sm font-medium text-ink">Date</label>
                <input
                  type="date"
                  {...register('expenseDate')}
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <label className="text-sm font-medium text-ink">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  {...register('originalAmount', { valueAsNumber: true })}
                  placeholder="0.00"
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                />
                {errors.originalAmount && <span className="text-xs text-crimson">{errors.originalAmount.message}</span>}
              </div>

              <div className="grid gap-2">
                <label className="text-sm font-medium text-ink">Currency</label>
                <input
                  {...register('originalCurrency')}
                  placeholder="INR"
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30 uppercase"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <label className="text-sm font-medium text-ink">Paid By</label>
              <select
                {...register('paidByUserId')}
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
              >
                <option value="">Select payer...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
              {errors.paidByUserId && <span className="text-xs text-crimson">{errors.paidByUserId.message}</span>}
            </div>

            <div className="border-t border-border pt-4 mt-2">
              <div className="flex items-center justify-between mb-4">
                <label className="text-sm font-medium text-ink">Split Type</label>
                <select
                  {...register('split.splitType')}
                  className="flex h-9 w-32 rounded-md border border-border bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                >
                  <option value="equal">Equal</option>
                  <option value="unequal">Unequal</option>
                  <option value="percentage">Percentage</option>
                  <option value="share">Shares</option>
                </select>
              </div>

              <div className="space-y-3">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-center gap-3">
                    <select
                      {...register(`split.members.${index}.userId` as const)}
                      className="flex h-9 flex-1 rounded-md border border-border bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                    >
                      <option value="">Select member...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName}
                        </option>
                      ))}
                    </select>

                    {splitType === 'unequal' && (
                      <input
                        type="number"
                        step="0.01"
                        {...register(`split.members.${index}.amount` as const, { valueAsNumber: true })}
                        placeholder="Amount"
                        className="flex h-9 w-24 rounded-md border border-border bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                      />
                    )}
                    {splitType === 'percentage' && (
                      <input
                        type="number"
                        step="0.01"
                        {...register(`split.members.${index}.percentage` as const, { valueAsNumber: true })}
                        placeholder="%"
                        className="flex h-9 w-20 rounded-md border border-border bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                      />
                    )}
                    {splitType === 'share' && (
                      <input
                        type="number"
                        step="0.1"
                        {...register(`split.members.${index}.shares` as const, { valueAsNumber: true })}
                        placeholder="Shares"
                        className="flex h-9 w-20 rounded-md border border-border bg-transparent px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="p-2 text-muted hover:text-crimson transition-colors"
                    >
                      <span className="text-xl leading-none">×</span>
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => append({ userId: '' })}
                className="mt-3 text-sm font-medium text-indigo hover:underline"
              >
                + Add Member to Split
              </button>
            </div>
          </div>

          <DialogFooter>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-md bg-indigo px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo disabled:pointer-events-none disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Add Expense'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
