import { z } from 'zod';

export const transactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.string().min(1, 'Enter an amount, for example 250.00').refine(
    (val) => {
      const n = parseFloat(val);
      return !isNaN(n) && n > 0;
    },
    'Enter an amount greater than 0 — use digits only, like 250.00'
  ),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']),
  categoryId: z.string().min(1, 'Choose a category, or create one on the Categories page'),
  paymentMethod: z.enum(['cash', 'upi', 'bank', 'card'], {
    required_error: 'Choose how you paid',
  }),
  note: z.string().optional(),
  date: z.string().min(1, 'Choose a date for this transaction'),
});

export type TransactionFormData = z.infer<typeof transactionSchema>;