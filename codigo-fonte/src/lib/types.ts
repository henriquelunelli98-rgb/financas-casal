export type Tipo = 'receita' | 'despesa' | 'investimento';
export type TipoPagamento = 'credito' | 'avista';

/** Mês no formato "AAAA-MM". */
export type YM = string;

export interface Household {
  id: string;
  nome: string;
  invite_code: string;
  saldo_inicial: number;
  /** Mês a partir do qual o saldo inicial vale ("AAAA-MM"). */
  saldo_inicio: YM;
}

export interface Member {
  user_id: string;
  nome: string;
}

export interface Category {
  id: string;
  nome: string;
  tipo: Tipo;
  grupo: string | null;
  meta: number | null;
  ordem: number;
}

export interface PaymentMethod {
  id: string;
  nome: string;
  tipo: TipoPagamento;
  titular: string | null;
  fechamento: number | null;
  vencimento: number | null;
  ordem: number;
}

export interface Transaction {
  id: string;
  /** Data da compra / recebimento, "AAAA-MM-DD". */
  data: string;
  /** Valor total (em compras parceladas, o total da compra). */
  valor: number;
  category_id: string;
  payment_method_id: string | null;
  descricao: string;
  /** Nome de quem lançou. */
  pessoa: string;
  parcelas: number;
}

export interface RecurringBill {
  id: string;
  nome: string;
  category_id: string;
  payment_method_id: string | null;
  pessoa: string;
  valor: number;
  dia: number | null;
  inicio: YM;
  fim: YM | null;
}

export interface RecurringOverride {
  recurring_id: string;
  mes: YM;
  valor: number;
}

export interface AppData {
  household: Household;
  members: Member[];
  me: string;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  transactions: Transaction[];
  recurring: RecurringBill[];
  overrides: RecurringOverride[];
}

/** Um item que pesa num mês: lançamento simples, parcela ou conta fixa. */
export interface Movimento {
  key: string;
  kind: 'lancamento' | 'parcela' | 'fixa';
  sourceId: string;
  mes: YM;
  data: string;
  valor: number;
  tipo: Tipo;
  category: Category | undefined;
  pm: PaymentMethod | undefined;
  descricao: string;
  pessoa: string;
  /** "3/10" para parcelas. */
  parcela?: string;
}
