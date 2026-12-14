import { montarSetup, type SetupResult } from '../lib/setup';
import { todayISO, uid, ymOf } from '../lib/finance';
import type { AppData, Transaction } from '../lib/types';
import type { Store } from './store';

const KEY = 'financas-casal-v2';
/** Versões anteriores (com dados de teste/exemplo): são apagadas ao abrir. */
const CHAVES_ANTIGAS = ['financas-casal-v1', 'financas-casal-demo-v1', 'financas-casal-demo-v2'];

/** localStorage quando existir; senão memória (ex.: página aberta dentro de outra). */
const mem = new Map<string, string>();
const storage = {
  get(k: string): string | null {
    try { return window.localStorage.getItem(k); } catch { return mem.get(k) ?? null; }
  },
  set(k: string, v: string) {
    try { window.localStorage.setItem(k, v); } catch { mem.set(k, v); }
  },
  remove(k: string) {
    try { window.localStorage.removeItem(k); } catch { mem.delete(k); }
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

export class LocalStore implements Store {
  mode = 'local' as const;
  constructor() { CHAVES_ANTIGAS.forEach((k) => storage.remove(k)); }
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
