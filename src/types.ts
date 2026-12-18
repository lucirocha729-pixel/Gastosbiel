export interface Expense {
  id: string;
  description: string;
  amountCents: number;
  categoryId: string;
  category: string;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface QuickItem {
  id: string;
  name: string;
  categoryId: string;
  category: string;
  defaultAmountCents: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type ViewTab = 'cadastrar' | 'historico' | 'relatorios' | 'cadastros';
export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface ExpenseInput {
  description: string;
  amountCents: number;
  categoryId: string;
  category: string;
  date: string;
  notes: string;
}

export interface CategoryInput {
  name: string;
  color: string;
}

export interface QuickItemInput {
  name: string;
  categoryId: string;
  category: string;
  defaultAmountCents: number;
}
