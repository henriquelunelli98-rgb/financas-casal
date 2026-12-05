import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { uid } from '../lib/finance';
import { montarSetup, type SetupResult } from '../lib/setup';
import type { AppData, Category, Household, PaymentMethod, RecurringBill, Transaction } from '../lib/types';
import type { Store } from './store';

/** Configuração: primeiro o arquivo config.js (editável no GitHub, sem recompilar), depois o .env do build. */
const runtime = (globalThis as { FINANCAS_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string } }).FINANCAS_CONFIG ?? {};
const url = (runtime.supabaseUrl || import.meta.env.VITE_SUPABASE_URL) as string | undefined;
const key = (runtime.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const cloudConfigured = Boolean(url && key && url.startsWith('https://') && !url.includes('SEU-PROJETO'));
export const supabase: SupabaseClient | null = cloudConfigured ? createClient(url!, key!) : null;

const TABLES = ['transactions', 'categories', 'payment_methods', 'recurring_bills', 'recurring_overrides', 'households', 'members'] as const;

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export class SupabaseStore implements Store {
  mode = 'cloud' as const;
  constructor(private sb: SupabaseClient, private householdId: string, private me: string) {}

  /** Casal do usuário logado, ou null se ainda não entrou em nenhum. */
  static async membership(sb: SupabaseClient): Promise<{ household_id: string; nome: string } | null> {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return null;
    const rows = check(await sb.from('members').select('household_id, nome').eq('user_id', u.user.id));
    return rows?.[0] ?? null;
  }

  /** Cria o casal (vazio). Categorias, cartões e contas fixas vêm na primeira configuração. */
  static async createHousehold(sb: SupabaseClient, meuNome: string, outroNome: string) {
    return check(await sb.rpc('create_household', { p_nome: `${meuNome} & ${outroNome}`, p_meu_nome: meuNome })) as string;
  }

  static async joinHousehold(sb: SupabaseClient, code: string, meuNome: string) {
    return check(await sb.rpc('join_household', { p_code: code.trim().toUpperCase(), p_meu_nome: meuNome })) as string;
  }

  async applySetup(r: SetupResult): Promise<void> {
    const h = this.householdId;
    const { count } = await this.sb.from('categories').select('id', { count: 'exact', head: true }).eq('household_id', h);
    if (count) throw new Error('O casal já foi configurado (talvez pelo cônjuge). Recarregue o app.');
    const { categories, paymentMethods, recurring } = montarSetup(r, uid);
    const tag = <T extends object>(rows: T[]) => rows.map((x) => ({ ...x, household_id: h }));
    check(await this.sb.from('categories').insert(tag(categories)));
    check(await this.sb.from('payment_methods').insert(tag(paymentMethods)));
    if (recurring.length) check(await this.sb.from('recurring_bills').insert(tag(recurring)));
    await this.saveHousehold({ nome: `${r.meuNome.trim()} & ${r.outroNome.trim()}`, saldo_inicial: r.saldoInicial, saldo_inicio: r.saldoInicio });
  }

  async wipe(): Promise<void> {
    const h = this.householdId;
    for (const t of ['recurring_overrides', 'transactions', 'recurring_bills', 'categories', 'payment_methods']) {
      check(await this.sb.from(t).delete().eq('household_id', h));
    }
  }

  async load(): Promise<AppData> {
    const h = this.householdId;
    const [household, members, categories, paymentMethods, transactions, recurring, overrides] = await Promise.all([
      this.sb.from('households').select('*').eq('id', h).single(),
      this.sb.from('members').select('user_id, nome').eq('household_id', h),
      this.sb.from('categories').select('*').eq('household_id', h).order('ordem'),
      this.sb.from('payment_methods').select('*').eq('household_id', h).order('ordem'),
      this.sb.from('transactions').select('*').eq('household_id', h),
      this.sb.from('recurring_bills').select('*').eq('household_id', h),
      this.sb.from('recurring_overrides').select('*').eq('household_id', h),
    ]);
    const hh = check(household) as Household & Record<string, unknown>;
    return {
      household: { id: hh.id, nome: hh.nome, invite_code: hh.invite_code, saldo_inicial: Number(hh.saldo_inicial ?? 0), saldo_inicio: hh.saldo_inicio },
      members: check(members) ?? [],
      me: this.me,
      categories: (check(categories) ?? []).map((c: Category) => ({ id: c.id, nome: c.nome, tipo: c.tipo, grupo: c.grupo, meta: num(c.meta), ordem: c.ordem })),
      paymentMethods: (check(paymentMethods) ?? []).map((p: PaymentMethod) => ({ id: p.id, nome: p.nome, tipo: p.tipo, titular: p.titular, fechamento: num(p.fechamento), vencimento: num(p.vencimento), ordem: p.ordem })),
      transactions: (check(transactions) ?? []).map((t: Transaction) => ({ id: t.id, data: t.data, valor: Number(t.valor), category_id: t.category_id, payment_method_id: t.payment_method_id, descricao: t.descricao, pessoa: t.pessoa, parcelas: t.parcelas })),
      recurring: (check(recurring) ?? []).map((r: RecurringBill) => ({ id: r.id, nome: r.nome, category_id: r.category_id, payment_method_id: r.payment_method_id, pessoa: r.pessoa, valor: Number(r.valor), dia: num(r.dia), inicio: r.inicio, fim: r.fim })),
      overrides: (check(overrides) ?? []).map((o: { recurring_id: string; mes: string; valor: number }) => ({ recurring_id: o.recurring_id, mes: o.mes, valor: Number(o.valor) })),
    };
  }

  subscribe(onChange: () => void) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fire = () => { clearTimeout(timer); timer = setTimeout(onChange, 300); };
    const ch = this.sb.channel(`casal-${this.householdId}`);
    for (const table of TABLES) {
      const filter = table === 'households' ? `id=eq.${this.householdId}` : `household_id=eq.${this.householdId}`;
      ch.on('postgres_changes', { event: '*', schema: 'public', table, filter }, fire);
    }
    ch.subscribe();
    return () => { clearTimeout(timer); this.sb.removeChannel(ch); };
  }

  private async upsert(table: string, row: object) {
    check(await this.sb.from(table).upsert({ ...row, household_id: this.householdId }));
  }
  private async del(table: string, id: string) {
    check(await this.sb.from(table).delete().eq('id', id).eq('household_id', this.householdId));
  }

  saveTransaction(t: Transaction) { return this.upsert('transactions', t); }
  deleteTransaction(id: string) { return this.del('transactions', id); }
  saveCategory(c: Category) { return this.upsert('categories', c); }
  async deleteCategory(id: string) {
    try { await this.del('categories', id); } catch { throw new Error('Categoria em uso: troque os lançamentos dela antes de excluir.'); }
  }
  savePaymentMethod(p: PaymentMethod) { return this.upsert('payment_methods', p); }
  deletePaymentMethod(id: string) { return this.del('payment_methods', id); }
  saveRecurring(r: RecurringBill) { return this.upsert('recurring_bills', r); }
  deleteRecurring(id: string) { return this.del('recurring_bills', id); }
  async setOverride(recurringId: string, mes: string, valor: number | null) {
    if (valor === null) {
      check(await this.sb.from('recurring_overrides').delete().eq('recurring_id', recurringId).eq('mes', mes));
    } else {
      check(await this.sb.from('recurring_overrides').upsert({ recurring_id: recurringId, mes, valor, household_id: this.householdId }));
    }
  }
  async saveHousehold(patch: Partial<Household>) {
    check(await this.sb.from('households').update(patch).eq('id', this.householdId));
  }
}
