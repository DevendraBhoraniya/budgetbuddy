import { Category } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

type CategoryRowProps = { category: Category; onEdit: (c: Category) => void; onDelete: (id: string) => void };

export const CategoryRow = ({ category, onEdit, onDelete }: CategoryRowProps) => (
  <tr className="border-b border-border hover:bg-muted/50 transition-colors">
    <td className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: category.color }} />
        <span className="text-body font-medium capitalize">{category.name}</span>
      </div>
    </td>
    <td className="px-4 py-3">
      <Badge variant={category.type === 'income' ? 'success' : 'default'}>
        {category.type}
      </Badge>
    </td>
    <td className="px-4 py-3">
      <span className="text-caption text-muted font-mono">{category.color}</span>
    </td>
    <td className="px-4 py-3 text-right">
      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => onEdit(category)}>Edit</Button>
        <Button variant="destructive" size="sm" onClick={() => onDelete(category.id)}>Delete</Button>
      </div>
    </td>
  </tr>
);