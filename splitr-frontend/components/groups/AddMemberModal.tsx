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

const memberSchema = z.object({
  email: z.string().email('Valid email is required'),
  joinedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  role: z.enum(['admin', 'member']),
});

type MemberFormValues = z.infer<typeof memberSchema>;

interface AddMemberModalProps {
  groupId: string;
  onSuccess?: () => void;
  children: React.ReactNode;
}

export function AddMemberModal({ groupId, onSuccess, children }: AddMemberModalProps) {
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MemberFormValues>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      email: '',
      joinedAt: new Date().toISOString().split('T')[0],
      role: 'member',
    },
  });

  const onSubmit = async (data: MemberFormValues) => {
    setIsSubmitting(true);
    setError('');
    try {
      await api.post(`groups/${groupId}/members`, { json: data });
      setOpen(false);
      reset({
        email: '',
        joinedAt: new Date().toISOString().split('T')[0],
        role: 'member',
      });
      onSuccess?.();
    } catch (err: any) {
      let message = 'Failed to add member.';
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
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Add Member</DialogTitle>
            <DialogDescription>
              Invite a user to this group using their email address.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-6">
            {error && (
              <div className="bg-crimson/5 text-crimson text-sm px-4 py-3 rounded-lg border border-crimson/20">
                {error}
              </div>
            )}
            <div className="grid gap-2">
              <label htmlFor="email" className="text-sm font-medium text-ink">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                {...register('email')}
                placeholder="user@example.com"
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-indigo/30 disabled:cursor-not-allowed disabled:opacity-50"
              />
              {errors.email && (
                <span className="text-xs text-crimson">{errors.email.message}</span>
              )}
            </div>

            <div className="grid gap-2">
              <label htmlFor="joinedAt" className="text-sm font-medium text-ink">
                Joining Date
              </label>
              <input
                id="joinedAt"
                type="date"
                {...register('joinedAt')}
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-indigo/30 disabled:cursor-not-allowed disabled:opacity-50"
              />
              {errors.joinedAt && (
                <span className="text-xs text-crimson">{errors.joinedAt.message}</span>
              )}
            </div>

            <div className="grid gap-2">
              <label htmlFor="role" className="text-sm font-medium text-ink">
                Role
              </label>
              <select
                id="role"
                {...register('role')}
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-indigo/30 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              {errors.role && (
                <span className="text-xs text-crimson">{errors.role.message}</span>
              )}
            </div>
          </div>
          <DialogFooter>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-md bg-indigo px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo disabled:pointer-events-none disabled:opacity-50"
            >
              {isSubmitting ? 'Adding...' : 'Add Member'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
