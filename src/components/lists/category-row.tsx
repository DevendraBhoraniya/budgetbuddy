import { Category } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TableCell } from '@/components/ui/table';

type CategoryRowProps = { category: Category; onEdit: (c: Category) => void; onDelete: (c: Category) => void };

export const CategoryRow = ({ category, onEdit, onDelete }: CategoryRowProps) => (
  <tr>
    <TableCell data-label="Name">
      <div className="flex items-center gap-3">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
        <span className="font-medium capitalize">{category.name}</span>
      </div>
    </TableCell>
    <TableCell data-label="Type">
      <Badge variant={category.type === 'income' ? 'success' : 'destructive'}>{category.type}</Badge>
    </TableCell>
    <TableCell data-label="Actions" className="text-right">
      <div className="flex items-center justify-end gap-1">
        <Button variant="ghost" size="sm" onClick={() => onEdit(category)}>Edit</Button>
        <span className="mx-1 h-4 w-px bg-border-subtle" aria-hidden="true" />
        <Button variant="ghost" size="sm" className="text-error-foreground hover:opacity-80" onClick={() => onDelete(category)}>
          Delete
        </Button>
      </div>
    </TableCell>
  </tr>
);
