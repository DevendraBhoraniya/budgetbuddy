import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { RecordModel } from 'pocketbase';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, RATES_UNAVAILABLE } from '@/utils/formatters';
import { Badge } from '@/components/ui/badge';
import { pb } from '@/lib/pocketbase';
import { convertAmount } from '@/lib/currency';
import { mapUser } from '@/utils/user';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { Currency, User } from '@/types';

const USERS_PER_PAGE = 20;

type AdminTransaction = {
  userId: string;
  amount: number;
  currency: Currency;
  type: 'income' | 'expense';
};

type AdminTransactionRecord = RecordModel & AdminTransaction;

export const Admin = () => {
  const { user } = useAuth();
  const { rates } = useCurrency();
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);

  const isAdmin = user?.role === 'admin';

  const usersQuery = useQuery({
    queryKey: ['admin-users', page],
    enabled: isAdmin,
    queryFn: async () => {
      const records = await pb.collection('users').getList(page, USERS_PER_PAGE, { sort: '-created' });
      return {
        items: records.items.map((record) => mapUser(record)),
        totalItems: records.totalItems,
        totalPages: records.totalPages,
      };
    },
  });

  const users: User[] = usersQuery.data?.items ?? [];
  const totalItems = usersQuery.data?.totalItems ?? 0;
  const totalPages = usersQuery.data?.totalPages ?? 0;
  const userIds = useMemo(() => users.map((u) => u.id), [users]);

  // Only the transactions of the users shown on this page are fetched, and only the
  // fields needed to aggregate their balance.
  const balancesQuery = useQuery({
    queryKey: ['admin-user-balances', userIds],
    enabled: isAdmin && userIds.length > 0,
    queryFn: async () => {
      const filter = userIds.map((id) => `userId = "${id}"`).join(' || ');
      const records = await pb.collection('transactions').getFullList({
        filter: `(${filter}) && deletedAt = ''`,
        fields: 'userId,amount,currency,type',
      });
      return records.map((record) => {
        const txn = record as AdminTransactionRecord;
        return { userId: txn.userId, amount: txn.amount, currency: txn.currency, type: txn.type };
      });
    },
  });

  const summaries = useMemo(() => {
    const currencyByUser = new Map(users.map((u) => [u.id, u.currency]));
    const map = new Map<string, { count: number; balance: number | null }>();
    for (const adminUser of users) map.set(adminUser.id, { count: 0, balance: 0 });

    for (const txn of balancesQuery.data ?? []) {
      const entry = map.get(txn.userId);
      if (!entry) continue;
      entry.count += 1;
      const converted = convertAmount(txn.amount, txn.currency, currencyByUser.get(txn.userId) ?? 'INR', rates);
      if (entry.balance === null || converted === null) {
        entry.balance = null;
        continue;
      }
      entry.balance += txn.type === 'income' ? converted : -converted;
    }
    return map;
  }, [users, balancesQuery.data, rates]);

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const resetPasswordMutation = useMutation({
    mutationFn: (email: string) => pb.collection('users').requestPasswordReset(email),
    onSuccess: (_data, email) => setMessage(`Password reset email requested for ${email}.`),
    onError: (err) => setMessage(err instanceof Error ? err.message : 'Failed to request password reset.'),
  });

  if (!user || user.role !== 'admin') {
    return (
      <div className="text-center">
        <h1 className="text-h1 font-bold tracking-tight">Admin access required</h1>
        <p className="text-body text-muted mt-2">Please log in as an admin to manage users.</p>
      </div>
    );
  }

  const firstRow = totalItems === 0 ? 0 : (page - 1) * USERS_PER_PAGE + 1;
  const lastRow = Math.min(page * USERS_PER_PAGE, totalItems);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-h1 text-foreground">Admin Panel</h1>
        <p className="text-body text-muted mt-1">Manage users and system settings</p>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-info-light border border-info/20 text-info-foreground text-sm" role="status">
          {message}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <p className="text-body text-muted">View users and reset passwords. Account status and roles are managed in PocketBase.</p>
        </CardHeader>
        <CardContent>
          {usersQuery.isLoading ? (
            <p className="text-body text-muted py-6 text-center">Loading users…</p>
          ) : usersQuery.error ? (
            <p className="text-body text-error py-6 text-center" role="alert">
              Failed to load users. Please refresh the page.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Role</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="text-right">Transactions</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const summary = summaries.get(u.id);
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.fullName || 'Unnamed user'}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={u.role === 'admin' ? 'default' : 'secondary'}>{u.role}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {summary?.balance === null
                          ? RATES_UNAVAILABLE
                          : formatCurrency(summary?.balance ?? 0, u.currency)}
                      </TableCell>
                      <TableCell className="text-right">{summary?.count ?? 0}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={u.isActive ? 'success' : 'destructive'}>{u.isActive ? 'Active' : 'Inactive'}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={resetPasswordMutation.isPending}
                            onClick={() => void resetPasswordMutation.mutateAsync(u.email).catch(() => undefined)}
                          >
                            Reset Password
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <p className="text-body text-muted">
              Showing {firstRow}-{lastRow} of {totalItems} users (page {totalPages === 0 ? 0 : page} of {totalPages})
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || usersQuery.isFetching} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages || usersQuery.isFetching} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
