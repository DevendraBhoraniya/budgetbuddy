import { Category } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TableCell } from '@/components/ui/table';

type CategoryRowProps = { category: Category; onEdit: (c: Category) => void; onDelete: (id: string) => void };

export const CategoryRow = ({ category, onEdit, onDelete }: CategoryRowProps) => (
  <tr>
    <TableCell>
      <div className="flex items-center gap-3">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
        <span className="font-medium capitalize">{category.name}</span>
      </div>
    </TableCell>
    <TableCell>
      <Badge variant={category.type === 'income' ? 'success' : 'destructive'}>{category.type}</Badge>
    </TableCell>
    <TableCell className="text-right">
      <div className="flex items-center justify-end gap-1">
        <Button variant="ghost" size="sm" onClick={() => onEdit(category)}>Edit</Button>
        <Button variant="ghost" size="sm" className="text-error-foreground hover:opacity-80" onClick={() => onDelete(category.id)}>
          Delete
        </Button>
      </div>
    </TableCell>
  </tr>
);
