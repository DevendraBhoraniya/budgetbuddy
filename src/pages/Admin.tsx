import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useOnline } from '@/hooks/useOnline';
import { offlineEmptyMessage } from '@/utils/sync';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { userService } from '@/services/user.service';
import type { User } from '@/types';
import { StatusBanner } from '@/components/data-display/status-banner';
import { TableSkeleton } from '@/components/data-display/skeleton';

const USERS_PER_PAGE = 20;

export const Admin = () => {
  const { user } = useAuth();
  const online = useOnline();
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);

  const isAdmin = user?.role === 'admin';

  const usersQuery = useQuery({
    queryKey: ['admin-users', page],
    enabled: isAdmin,
    queryFn: async () => {
      const result = await userService.getList(page, USERS_PER_PAGE);
      return {
        items: result.items,
        totalItems: result.totalItems,
        totalPages: result.totalPages,
      };
    },
  });

  const countUsers = async (filter?: string) => userService.countByFilter(filter);

  const totalUsersQuery = useQuery({
    queryKey: ['admin-user-counts'],
    enabled: isAdmin,
    queryFn: async () => ({
      total: await countUsers(),
      active: await countUsers("isActive = true"),
      admins: await countUsers("role = 'admin'"),
    }),
  });

  const users: User[] = usersQuery.data?.items ?? [];
  const totalItems = usersQuery.data?.totalItems ?? 0;
  const totalPages = usersQuery.data?.totalPages ?? 0;

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const resetPasswordMutation = useMutation({
    mutationFn: (email: string) => userService.requestPasswordReset(email),
    onSuccess: (_data, email) => setMessage(`Password reset email requested for ${email}.`),
    onError: (err) => setMessage(err instanceof Error ? err.message : 'Failed to request password reset.'),
  });

  if (!user || user.role !== 'admin') {
    return (
      <div className="text-center">
        <h1 className="text-h1 text-foreground">Admin access required</h1>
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

      {message && <StatusBanner variant="info">{message}</StatusBanner>}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Users', value: totalUsersQuery.data?.total },
          { label: 'Active', value: totalUsersQuery.data?.active },
          { label: 'Administrators', value: totalUsersQuery.data?.admins },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <p className="text-caption text-muted">{stat.label}</p>
              <p className="mt-1 text-h2 text-mono text-foreground">{stat.value ?? '—'}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <p className="max-w-prose text-body text-muted">View users and reset passwords. Account status and roles are managed in PocketBase.</p>
        </CardHeader>
        <CardContent>
          {usersQuery.isLoading ? (
            <TableSkeleton rows={6} />
          ) : usersQuery.error ? (
            <p className="text-body text-error-foreground py-6 text-center" role="alert">
              {online ? 'Failed to load users. Please refresh the page.' : offlineEmptyMessage('users')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table className="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Role</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  <TableHead className="pr-6 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell data-label="Name" className="font-medium">{u.fullName || 'Unnamed user'}</TableCell>
                    <TableCell data-label="Email" className="break-all">{u.email}</TableCell>
                    <TableCell data-label="Role" className="text-right">
                      <Badge variant={u.role === 'admin' ? 'default' : 'secondary'}>{u.role}</Badge>
                    </TableCell>
                    <TableCell data-label="Status" className="text-right">
                      <Badge variant={u.isActive ? 'success' : 'destructive'}>{u.isActive ? 'Active' : 'Inactive'}</Badge>
                    </TableCell>
                    <TableCell data-label="Actions" className="text-right">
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
                ))}
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted">
                      {online ? 'No users found.' : offlineEmptyMessage('users')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
              </Table>
            </div>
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
