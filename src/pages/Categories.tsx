import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useCategories } from '@/hooks/useCategories';
import { useOnline } from '@/hooks/useOnline';
import { offlineEmptyMessage } from '@/utils/sync';
import { CategoryForm } from '@/components/forms/category-form';
import { CategoryRow } from '@/components/lists/category-row';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Plus } from '@/components/ui/icon';
import { Skeleton } from '@/components/data-display/skeleton';
import { ConfirmDialog } from '@/components/overlays/confirm-dialog';
import { Category } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export const Categories = () => {
  const { user } = useAuth();
  const online = useOnline();
  const { categories, add, update, remove, loading } = useCategories(user?.id ?? '');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-h1 text-foreground">Categories</h1>
        <Button onClick={() => { setEditing(null); setOpen(true); }} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Add Category
        </Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="pr-6 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((c) => (
                  <CategoryRow key={c.id} category={c} onEdit={setEditing} onDelete={(c) => setPendingDelete(c)} />
                ))}
                {loading && (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                )}
                {!loading && categories.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center">
                      {online ? (
                        <div className="flex flex-col items-center gap-3">
                          <p className="text-body text-muted">No categories yet — add one to start sorting your income and expenses.</p>
                          <Button variant="outline" size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
                            <Plus className="h-4 w-4" /> Add Category
                          </Button>
                        </div>
                      ) : (
                        <p className="text-body text-muted">{offlineEmptyMessage('categories')}</p>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'Add Category'}</DialogTitle>
          </DialogHeader>
          <CategoryForm
            defaultValues={editing ? { name: editing.name, type: editing.type, color: editing.color } : undefined}
            onSubmit={async (data) => {
              if (editing) await update(editing.id, data);
              else await add(data.name, data.type, data.color);
              setEditing(null);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete "${pendingDelete?.name ?? ''}"?`}
        description="This category will be removed permanently. Transactions already using it keep their stored category name. This cannot be undone."
        confirmLabel="Delete category"
        onConfirm={() => {
          if (!pendingDelete) return;
          void remove(pendingDelete.id).catch(() => undefined);
          setPendingDelete(null);
        }}
        onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
      />
    </div>
  );
};