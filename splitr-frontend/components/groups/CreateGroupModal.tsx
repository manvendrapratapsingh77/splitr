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

const groupSchema = z.object({
  name: z.string().min(1, 'Group name is required').max(100),
  description: z.string().max(500).optional(),
});

type GroupFormValues = z.infer<typeof groupSchema>;

interface CreateGroupModalProps {
  onSuccess?: () => void;
  children: React.ReactNode;
}

export function CreateGroupModal({ onSuccess, children }: CreateGroupModalProps) {
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
  });

  const onSubmit = async (data: GroupFormValues) => {
    setIsSubmitting(true);
    setError('');
    try {
      await api.post('groups', { json: data });
      setOpen(false);
      reset();
      onSuccess?.();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create group.';
      setError(message);
      console.error('Failed to create group:', err);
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
            <DialogTitle>Create Group</DialogTitle>
            <DialogDescription>
              Create a new group to start splitting expenses with your flatmates.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-6">
            {error && (
              <div className="bg-crimson/5 text-crimson text-sm px-4 py-3 rounded-lg border border-crimson/20">
                {error}
              </div>
            )}
            <div className="grid gap-2">
              <label htmlFor="name" className="text-sm font-medium text-ink">
                Group Name
              </label>
              <input
                id="name"
                {...register('name')}
                placeholder="e.g. 101 Marine Drive"
                className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-indigo/30 disabled:cursor-not-allowed disabled:opacity-50"
              />
              {errors.name && (
                <span className="text-xs text-crimson">{errors.name.message}</span>
              )}
            </div>
            <div className="grid gap-2">
              <label htmlFor="description" className="text-sm font-medium text-ink">
                Description (Optional)
              </label>
              <textarea
                id="description"
                {...register('description')}
                placeholder="Apartment expenses for 2026"
                className="flex min-h-[80px] w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-indigo/30 disabled:cursor-not-allowed disabled:opacity-50"
              />
              {errors.description && (
                <span className="text-xs text-crimson">
                  {errors.description.message}
                </span>
              )}
            </div>
          </div>
          <DialogFooter>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-md bg-indigo px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo disabled:pointer-events-none disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Group'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
