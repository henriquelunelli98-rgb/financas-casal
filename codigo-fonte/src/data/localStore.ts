import { defaultCategories, defaultPaymentMethods, defaultRecurring } from '../lib/defaults';
import { montarSetup, type SetupResult } from '../lib/setup';
import { addMonths, todayISO, uid, ymOf } from '../lib/finance';
import type { AppData, Transaction } from '../lib/types';
import type { Store } from './store';

const KEY = 'financas-casal-v1';

/** localStorage quando existir; senão memória (ex.: página aberta dentro de outra). */
const mem = new Map<string, string>();
const storage = {
  get(k: string): string | null {
    try { return window.localStorage.getItem(k); } catch { return mem.get(k) ?? null; }
  },
  set(k: string, v: string) {
    try { window.localStorage.setItem(k, v); } catch { mem.set(k, v); }
  },
};

/** Sem nada configurado: o app abre a primeira configuração. */
export function dadosVazios(): AppData {
  return {
    household: { id: 'local', nome: '', invite_code: '', saldo_inicial: 0, saldo_inicio: ymOf(todayISO()) },
    members: [], me: '', categories: [], paymentMethods: [], transactions: [], recurring: [], overrides: [],
  };
}

/** Confere se um arquivo de backup tem o formato do app. */
export function backupValido(x: unknown): x is AppData {
  const d = x as AppData;
  return !!d && typeof d === 'object' && !!d.household && ['members', 'categories', 'paymentMethods', 'transactions', 'recurring', 'overrides'].every((k) => Array.isArray((d as unknown as Record<string, unknown>)[k]));
}

/** Dados de exemplo (só para conhecer o app). */
export function seedDemo(): AppData {
  const ym = ymOf(todayISO());
  const categories = defaultCategories(uid);
  const paymentMethods = defaultPaymentMethods(uid, ['Henrique', 'Samara']);
  const c = (n: string) => categories.find((x) => x.nome === n)!.id;
  const p = (n: string) => paymentMethods.find((x) => x.nome === n)!.id;
  const t = (dia: number, pessoa: string, cat: string, descricao: string, forma: string, valor: number, parcelas = 1, mes = ym): Transaction => ({
    id: uid(), data: `${mes}-${String(dia).padStart(2, '0')}`, pessoa, category_id: c(cat), descricao, payment_method_id: p(forma), valor, parcelas,
  });
  return {
    household: { id: 'demo', nome: 'Henrique & Samara', invite_code: 'DEMO', saldo_inicial: 0, saldo_inicio: addMonths(ym, -2) },
    members: [{ user_id: 'h', nome: 'Henrique' }, { user_id: 's', nome: 'Samara' }],
    me: 'Henrique',
    categories,
    paymentMethods,
    transactions: [
      t(5, 'Henrique', 'Salário', 'Salário líquido', 'Pix / Débito', 5040),
      t(5, 'Samara', 'Salário', 'Salário líquido', 'Pix / Débito', 4000),
      t(6, 'Samara', 'Mercado', 'Supermercado do mês', 'Nubank Samara', 450),
      t(8, 'Henrique', 'Combustível', 'Gasolina carro', 'Nubank Henrique', 250),
      t(9, 'Henrique', 'Alimentação fora / Delivery', 'Jantar a dois', 'Nubank Henrique', 120),
      t(12, 'Samara', 'Saúde / Farmácia', 'Farmácia', 'Pix / Débito', 60),
      t(15, 'Henrique', 'Reserva de emergência', 'Reserva do casal', 'Pix / Débito', 200),
      t(20, 'Samara', 'Mercado', 'Compra da semana', 'Mercado Pago', 180),
      t(1, 'Henrique', 'Casa / Móveis / Utilidades', 'TV 55"', 'Nubank Henrique', 2400, 10, addMonths(ym, -2)),
      // meses anteriores (para os relatórios comparativos)
      ...[[-1, 1], [-2, 2]].flatMap(([k, f]) => {
        const m = addMonths(ym, k);
        return [
          t(5, 'Henrique', 'Salário', 'Salário líquido', 'Pix / Débito', 5040, 1, m),
          t(5, 'Samara', 'Salário', 'Salário líquido', 'Pix / Débito', 4000, 1, m),
          t(3, 'Samara', 'Mercado', 'Supermercado do mês', 'Nubank Samara', 520 - 40 * f, 1, m),
          t(6, 'Henrique', 'Combustível', 'Gasolina carro', 'Nubank Henrique', 180 + 30 * f, 1, m),
          t(7, 'Samara', 'Lazer / Saídas', 'Cinema e jantar', 'Nubank Samara', 160 * f, 1, m),
          t(8, 'Henrique', 'Alimentação fora / Delivery', 'iFood', 'Nubank Henrique', 95 + 20 * f, 1, m),
          t(12, 'Henrique', 'Reserva de emergência', 'Reserva do casal', 'Pix / Débito', 300 - 100 * (f - 1), 1, m),
        ];
      }),
    ],
    recurring: defaultRecurring(uid, categories, paymentMethods, 'Henrique', addMonths(ym, -2)),
    overrides: [],
  };
}

export class LocalStore implements Store {
  mode = 'local' as const;
  private listeners = new Set<() => void>();

  private read(): AppData {
    const raw = storage.get(KEY);
    if (!raw) return dadosVazios();
    try { return JSON.parse(raw) as AppData; } catch { return dadosVazios(); }
  }
  private write(d: AppData) {
    storage.set(KEY, JSON.stringify(d));
    this.listeners.forEach((l) => l());
  }
  private async mutate(fn: (d: AppData) => void): Promise<void> {
    const d = this.read();
    fn(d);
    this.write(d);
  }
  private upsert<T extends { id: string }>(list: T[], item: T) {
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) list[i] = item; else list.push(item);
  }

  load() { return Promise.resolve(this.read()); }
  subscribe(cb: () => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }

  /** Quem está usando este aparelho (aparece em "quem lançou"). */
  setMe(nome: string) { return this.mutate((d) => { d.me = nome; }); }
  loadExample() { this.write(seedDemo()); return Promise.resolve(); }
  wipe() { this.write(dadosVazios()); return Promise.resolve(); }
  replaceAll(d: AppData) {
    if (!backupValido(d)) return Promise.reject(new Error('Arquivo de backup inválido.'));
    this.write(d);
    return Promise.resolve();
  }
  applySetup(r: SetupResult) {
    const meu = r.meuNome.trim(); const outro = r.outroNome.trim();
    const base = montarSetup(r, uid);
    this.write({
      household: { id: 'local', nome: `${meu} & ${outro}`, invite_code: '', saldo_inicial: r.saldoInicial, saldo_inicio: r.saldoInicio },
      members: [{ user_id: 'p1', nome: meu }, { user_id: 'p2', nome: outro }], me: meu,
      ...base, transactions: [], overrides: [],
    });
    return Promise.resolve();
  }

  saveTransaction(t: Transaction) { return this.mutate((d) => this.upsert(d.transactions, t)); }
  deleteTransaction(id: string) { return this.mutate((d) => { d.transactions = d.transactions.filter((x) => x.id !== id); }); }
  saveCategory(c: AppData['categories'][number]) { return this.mutate((d) => this.upsert(d.categories, c)); }
  deleteCategory(id: string) {
    return this.mutate((d) => {
      if (d.transactions.some((t) => t.category_id === id) || d.recurring.some((r) => r.category_id === id)) throw new Error('Categoria em uso: troque os lançamentos dela antes de excluir.');
      d.categories = d.categories.filter((x) => x.id !== id);
    });
  }
  savePaymentMethod(p: AppData['paymentMethods'][number]) { return this.mutate((d) => this.upsert(d.paymentMethods, p)); }
  deletePaymentMethod(id: string) {
    return this.mutate((d) => {
      d.paymentMethods = d.paymentMethods.filter((x) => x.id !== id);
      d.transactions.forEach((t) => { if (t.payment_method_id === id) t.payment_method_id = null; });
      d.recurring.forEach((r) => { if (r.payment_method_id === id) r.payment_method_id = null; });
    });
  }
  saveRecurring(r: AppData['recurring'][number]) { return this.mutate((d) => this.upsert(d.recurring, r)); }
  deleteRecurring(id: string) {
    return this.mutate((d) => {
      d.recurring = d.recurring.filter((x) => x.id !== id);
      d.overrides = d.overrides.filter((o) => o.recurring_id !== id);
    });
  }
  setOverride(recurringId: string, mes: string, valor: number | null) {
    return this.mutate((d) => {
      d.overrides = d.overrides.filter((o) => !(o.recurring_id === recurringId && o.mes === mes));
      if (valor !== null) d.overrides.push({ recurring_id: recurringId, mes, valor });
    });
  }
  saveHousehold(patch: Partial<AppData['household']>) { return this.mutate((d) => { d.household = { ...d.household, ...patch }; }); }
}
