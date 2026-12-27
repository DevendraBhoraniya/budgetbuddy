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

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-h1 text-foreground">Categories</h1>
        <Button onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="h-4 w-4" /> Add Category
        </Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((c) => (
                  <CategoryRow key={c.id} category={c} onEdit={setEditing} onDelete={(id) => { void remove(id).catch(() => undefined); }} />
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
                    <TableCell colSpan={3} className="py-8 text-center text-muted">
                      {online ? 'No categories yet' : offlineEmptyMessage('categories')}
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
    </div>
  );
};