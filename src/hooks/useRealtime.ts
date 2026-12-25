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

    let mounted = true;
    const unsubscribers: (() => void)[] = [];

    const setupSubscriptions = async () => {
      for (const collection of COLLECTIONS) {
        const unsubscribe = await pb.collection(collection).subscribe('*', (e) => {
          if (!mounted) return;
          if (e.record?.userId !== user.id) return;

          const queryKeys = QUERY_KEY_MAP[collection];
          if (queryKeys) {
            queryClient.invalidateQueries({ queryKey: queryKeys });
          }
        });

        if (mounted) unsubscribers.push(unsubscribe);
      }
    };

    void setupSubscriptions();

    return () => {
      mounted = false;
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
    };
  }, [user?.id, queryClient]);
};