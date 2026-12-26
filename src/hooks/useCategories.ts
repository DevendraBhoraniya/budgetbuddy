import { Category } from '../types';
import { categoryService } from '../services/category.service';
import { useCrud } from './useCrud';

const categoryCrudService = {
  getAll: (userId: string) => categoryService.getAll(userId),
  create: (userId: string, input: { name: string; type: 'income' | 'expense'; color: string }) =>
    categoryService.create(userId, input.name, input.type, input.color),
  update: (id: string, updates: Partial<Category>) => categoryService.update(id, updates),
  delete: (id: string) => categoryService.delete(id),
  restore: (id: string) => categoryService.restore(id),
};

export const useCategories = (userId: string) => {
  const { items: categories, ...crud } = useCrud(
    categoryCrudService,
    ['categories', userId] as const,
    userId,
    'category'
  );

  return {
    categories,
    ...crud,
    add: (name: string, type: 'income' | 'expense', color: string) =>
      crud.add({ name, type, color }),
  };
};
