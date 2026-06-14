'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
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

const settlementSchema = z.object({
  paidBy: z.string().uuid('Payer is required'),
  paidTo: z.string().uuid('Payee is required'),
  amountInr: z.number().positive('Amount must be positive'),
  settledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  notes: z.string().optional(),
}).refine(
  (data) => data.paidBy !== data.paidTo,
  { message: 'Payer and Payee cannot be the same person', path: ['paidTo'] }
);

type SettlementFormValues = z.infer<typeof settlementSchema>;

interface RecordSettlementModalProps {
  groupId: string;
  members: Array<{ id: string; displayName: string }>;
  onSuccess?: () => void;
  children: React.ReactNode;
}

export function RecordSettlementModal({
  groupId,
  members,
  onSuccess,
  children,
}: RecordSettlementModalProps) {
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SettlementFormValues>({
    resolver: zodResolver(settlementSchema),
    defaultValues: {
      settledAt: new Date().toISOString().split('T')[0],
    },
  });

  const onSubmit = async (data: SettlementFormValues) => {
    setIsSubmitting(true);
    setError('');
    try {
      await api.post(`groups/${groupId}/settlements`, { json: data });
      setOpen(false);
      reset();
      onSuccess?.();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to record settlement.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Record Settlement</DialogTitle>
            <DialogDescription>
              Log a direct cash payment between two group members to resolve debt.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-6">
            {error && (
              <div className="bg-crimson/5 text-crimson text-sm px-4 py-3 rounded-lg border border-crimson/20">
                {error}
              </div>
            )}

            <div className="grid gap-2">
              <label htmlFor="paidBy" className="text-sm font-medium text-ink">
                Paid By (Payer)
              </label>
              <select
                id="paidBy"
                {...register('paidBy')}
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
              >
                <option value="">Select payer...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
              {errors.paidBy && (
                <span className="text-xs text-crimson">{errors.paidBy.message}</span>
              )}
            </div>

            <div className="grid gap-2">
              <label htmlFor="paidTo" className="text-sm font-medium text-ink">
                Paid To (Payee)
              </label>
              <select
                id="paidTo"
                {...register('paidTo')}
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
              >
                <option value="">Select payee...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
              {errors.paidTo && (
                <span className="text-xs text-crimson">{errors.paidTo.message}</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <label htmlFor="amountInr" className="text-sm font-medium text-ink">
                  Amount (INR)
                </label>
                <input
                  id="amountInr"
                  type="number"
                  step="0.01"
                  {...register('amountInr', { valueAsNumber: true })}
                  placeholder="0.00"
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                />
                {errors.amountInr && (
                  <span className="text-xs text-crimson">{errors.amountInr.message}</span>
                )}
              </div>

              <div className="grid gap-2">
                <label htmlFor="settledAt" className="text-sm font-medium text-ink">
                  Date
                </label>
                <input
                  id="settledAt"
                  type="date"
                  {...register('settledAt')}
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
                />
                {errors.settledAt && (
                  <span className="text-xs text-crimson">{errors.settledAt.message}</span>
                )}
              </div>
            </div>

            <div className="grid gap-2">
              <label htmlFor="notes" className="text-sm font-medium text-ink">
                Notes (Optional)
              </label>
              <input
                id="notes"
                {...register('notes')}
                placeholder="e.g. Paid back for dinners"
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo/30"
              />
            </div>
          </div>

          <DialogFooter>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-md bg-emerald px-4 py-2 text-sm font-medium text-white shadow hover:bg-emerald/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald disabled:pointer-events-none disabled:opacity-50"
            >
              {isSubmitting ? 'Recording...' : 'Record Payment'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
