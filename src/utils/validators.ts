import { z } from 'zod';

export const transactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.string().min(1, 'Amount is required').refine(
    (val) => {
      const n = parseFloat(val);
      return !isNaN(n) && n > 0;
    },
    'Amount must be a valid number greater than 0'
  ),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  categoryId: z.string().min(1, 'Category is required'),
  paymentMethod: z.enum(['cash', 'upi', 'bank', 'card'], {
    required_error: 'Payment method is required',
  }),
  note: z.string().optional(),
  date: z.string().min(1, 'Date is required'),
});

export type TransactionFormData = z.infer<typeof transactionSchema>;
