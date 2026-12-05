import type { SetupResult } from '../lib/setup';
import type { AppData, Category, Household, PaymentMethod, RecurringBill, Transaction } from '../lib/types';

export interface Store {
  /** 'local': dados só neste aparelho; 'cloud': compartilhado pelo Supabase. */
  mode: 'local' | 'cloud';
  load(): Promise<AppData>;
  /** Chama `onChange` quando o outro cônjuge altera algo. Devolve a função para parar. */
  subscribe(onChange: () => void): () => void;
  saveTransaction(t: Transaction): Promise<void>;
  deleteTransaction(id: string): Promise<void>;
  saveCategory(c: Category): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  savePaymentMethod(p: PaymentMethod): Promise<void>;
  deletePaymentMethod(id: string): Promise<void>;
  saveRecurring(r: RecurringBill): Promise<void>;
  deleteRecurring(id: string): Promise<void>;
  /** valor null remove o ajuste do mês (volta ao valor padrão). */
  setOverride(recurringId: string, mes: string, valor: number | null): Promise<void>;
  saveHousehold(patch: Partial<Omit<Household, 'id' | 'invite_code'>>): Promise<void>;
  /** Primeira configuração: cria categorias, cartões, contas fixas, metas e saldo inicial. */
  applySetup(r: SetupResult): Promise<void>;
  /** Apaga tudo (lançamentos, cartões, contas fixas, categorias) para configurar de novo. */
  wipe(): Promise<void>;
}
