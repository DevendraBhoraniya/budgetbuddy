import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { pb } from '@/lib/pocketbase';
import { useAuth } from './useAuth';

const COLLECTIONS = [
  'transactions',
  'categories',
  'budgets',
  'savings_goals',
  'bill_reminders',
] as const;

type CollectionName = (typeof COLLECTIONS)[number];

const QUERY_KEY_MAP: Record<CollectionName, string[]> = {
  transactions: ['transactions'],
  categories: ['categories'],
  budgets: ['budgets'],
  savings_goals: ['savings_goals'],
  bill_reminders: ['bill_reminders'],
};

export const useRealtime = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.id) return;

    const userId = user.id;
    let mounted = true;
    let syncing = false;
    let retryRequested = false;
    const unsubscribers = new Map<CollectionName, () => void>();

    const subscribeTo = async (collection: CollectionName) => {
      try {
        const unsubscribe = await pb.collection(collection).subscribe('*', (e) => {
          if (!mounted) return;
          if (e.record?.userId !== userId) return;
          void queryClient.invalidateQueries({ queryKey: QUERY_KEY_MAP[collection] });
        });
        if (mounted) {
          unsubscribers.set(collection, unsubscribe);
        } else {
          unsubscribe();
        }
      } catch {
        // Missing a collection must not stop the others; the online event retries it.
      }
    };

    const syncSubscriptions = async () => {
      if (syncing) {
        retryRequested = true;
        return;
      }
      syncing = true;
      try {
        do {
          retryRequested = false;
          for (const collection of COLLECTIONS) {
            if (!mounted) return;
            if (!unsubscribers.has(collection)) await subscribeTo(collection);
          }
        } while (mounted && retryRequested);
      } finally {
        syncing = false;
      }
    };

    void syncSubscriptions();
    window.addEventListener('online', syncSubscriptions);

    return () => {
      mounted = false;
      window.removeEventListener('online', syncSubscriptions);
      for (const unsubscribe of unsubscribers.values()) {
        unsubscribe();
      }
      unsubscribers.clear();
    };
  }, [user?.id, queryClient]);
};
