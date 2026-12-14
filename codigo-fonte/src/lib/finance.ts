import type { AppData, Category, Movimento, PaymentMethod, RecurringBill, Tipo, Transaction, YM } from './types';

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export function ymOf(date: string): YM {
  return date.slice(0, 7);
}

export function addMonths(ym: YM, n: number): YM {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

export function diffMonths(a: YM, b: YM): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb * 12 + mb) - (ya * 12 + ma);
}

export function monthLabel(ym: YM, short = false): string {
  const [y, m] = ym.split('-').map(Number);
  const name = MESES[m - 1];
  return short ? `${name.slice(0, 3)}` : `${name} ${y}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Mês em que o valor pesa no caixa.
 * Cartão de crédito: compra ANTES do dia de fechamento entra na fatura do mês;
 * no dia do fechamento ou depois, na fatura do mês seguinte.
 * Pix, débito e dinheiro: o mês da própria data.
 */
export function refMonth(date: string, pm: PaymentMethod | undefined): YM {
  const ym = ymOf(date);
  if (pm && pm.tipo === 'credito' && pm.fechamento) {
    const day = Number(date.slice(8, 10));
    if (day >= pm.fechamento) return addMonths(ym, 1);
  }
  return ym;
}

/** Divide um total em n parcelas com centavos exatos (a diferença vai na 1ª). */
export function splitInstallments(total: number, n: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  const rest = cents - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? rest : 0)) / 100);
}

export interface Lookups {
  cat: Map<string, Category>;
  pm: Map<string, PaymentMethod>;
}

export function lookups(d: Pick<AppData, 'categories' | 'paymentMethods'>): Lookups {
  return {
    cat: new Map(d.categories.map((c) => [c.id, c])),
    pm: new Map(d.paymentMethods.map((p) => [p.id, p])),
  };
}

export function expandTransaction(t: Transaction, lk: Lookups): Movimento[] {
  const category = lk.cat.get(t.category_id);
  const pm = t.payment_method_id ? lk.pm.get(t.payment_method_id) : undefined;
  const tipo: Tipo = category?.tipo ?? 'despesa';
  const first = refMonth(t.data, pm);
  const n = Math.max(1, Math.floor(t.parcelas || 1));
  if (n === 1) {
    return [{ key: t.id, kind: 'lancamento', sourceId: t.id, mes: first, data: t.data, valor: t.valor, tipo, category, pm, descricao: t.descricao, pessoa: t.pessoa }];
  }
  return splitInstallments(t.valor, n).map((v, i) => ({
    key: `${t.id}#${i + 1}`, kind: 'parcela' as const, sourceId: t.id, mes: addMonths(first, i), data: t.data,
    valor: v, tipo, category, pm, descricao: t.descricao, pessoa: t.pessoa, parcela: `${i + 1}/${n}`,
  }));
}

/** Todos os movimentos que pesam no mês `ym`. */
export function movimentosDoMes(d: AppData, ym: YM, lk = lookups(d)): Movimento[] {
  const out: Movimento[] = [];
  for (const t of d.transactions) {
    for (const m of expandTransaction(t, lk)) if (m.mes === ym) out.push(m);
  }
  const ov = new Map(d.overrides.map((o) => [`${o.recurring_id}|${o.mes}`, o.valor]));
  for (const r of d.recurring) {
    if (diffMonths(r.inicio, ym) < 0) continue;
    if (r.fim && diffMonths(ym, r.fim) < 0) continue;
    const valor = ov.get(`${r.id}|${ym}`) ?? r.valor;
    if (!valor) continue;
    const category = lk.cat.get(r.category_id);
    const day = String(Math.min(r.dia ?? 1, 28)).padStart(2, '0');
    out.push({
      key: `fixa:${r.id}:${ym}`, kind: 'fixa', sourceId: r.id, mes: ym, data: `${ym}-${day}`, valor,
      tipo: category?.tipo ?? 'despesa', category, pm: r.payment_method_id ? lk.pm.get(r.payment_method_id) : undefined,
      descricao: r.nome, pessoa: r.pessoa,
      ...(r.fim ? { parcela: `${diffMonths(r.inicio, ym) + 1}/${diffMonths(r.inicio, r.fim) + 1}` } : {}),
    });
  }
  return out.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}

export interface Resumo {
  receitas: number;
  despesas: number;
  investimentos: number;
  saldo: number;
  porCategoria: Map<string, number>;
  porGrupo: Map<string, number>;
  porForma: Map<string, number>;
  porPessoa: Map<string, { receitas: number; despesas: number }>;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function resumo(movs: Movimento[]): Resumo {
  const res: Resumo = { receitas: 0, despesas: 0, investimentos: 0, saldo: 0, porCategoria: new Map(), porGrupo: new Map(), porForma: new Map(), porPessoa: new Map() };
  const inc = (m: Map<string, number>, k: string, v: number) => m.set(k, r2((m.get(k) ?? 0) + v));
  for (const m of movs) {
    if (m.tipo === 'receita') res.receitas += m.valor;
    else if (m.tipo === 'investimento') res.investimentos += m.valor;
    else res.despesas += m.valor;
    if (m.category) inc(res.porCategoria, m.category.id, m.valor);
    if (m.tipo === 'despesa') {
      inc(res.porGrupo, m.category?.grupo ?? 'Sem grupo', m.valor);
      if (m.pm) inc(res.porForma, m.pm.id, m.valor);
    }
    const p = res.porPessoa.get(m.pessoa) ?? { receitas: 0, despesas: 0 };
    if (m.tipo === 'receita') p.receitas = r2(p.receitas + m.valor);
    if (m.tipo === 'despesa') p.despesas = r2(p.despesas + m.valor);
    res.porPessoa.set(m.pessoa, p);
  }
  res.receitas = r2(res.receitas);
  res.despesas = r2(res.despesas);
  res.investimentos = r2(res.investimentos);
  res.saldo = r2(res.receitas - res.despesas - res.investimentos);
  return res;
}

/** Saldo inicial + saldos de cada mês desde `saldo_inicio` até `ym`. */
export function saldoAcumulado(d: AppData, ym: YM): number {
  const lk = lookups(d);
  const start = d.household.saldo_inicio;
  let total = d.household.saldo_inicial;
  const n = diffMonths(start, ym);
  for (let i = 0; i <= n; i++) total += resumo(movimentosDoMes(d, addMonths(start, i), lk)).saldo;
  return r2(total);
}

export function brl(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function brl0(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export type StatusMeta = 'ok' | 'atencao' | 'estourou' | 'sem-meta';

export function statusMeta(realizado: number, meta: number | null): StatusMeta {
  if (!meta) return 'sem-meta';
  if (realizado > meta + 0.004) return 'estourou';
  if (realizado >= 0.8 * meta) return 'atencao';
  return 'ok';
}

export function uid(): string {
  return crypto.randomUUID();
}

// ------------------------------------------------------------------ Relatórios comparativos

export function resumoMes(d: AppData, ym: YM, lk = lookups(d)): Resumo {
  return resumo(movimentosDoMes(d, ym, lk));
}

/** Variação relativa de a para b; null quando a base é zero. */
export function variacao(a: number, b: number): number | null {
  return Math.abs(a) < 0.005 ? null : (b - a) / Math.abs(a);
}

export interface LinhaComparativa { id: string; nome: string; a: number; b: number; diff: number; pct: number | null }

/** Compara dois mapas de valores (ex.: porCategoria de dois meses), na ordem dos itens dados. */
export function comparar(itens: { id: string; nome: string }[], a: Map<string, number>, b: Map<string, number>): LinhaComparativa[] {
  return itens.map(({ id, nome }) => {
    const va = a.get(id) ?? 0;
    const vb = b.get(id) ?? 0;
    return { id, nome, a: va, b: vb, diff: r2(vb - va), pct: variacao(va, vb) };
  });
}

/** Média dos valores diferentes de zero (meses sem movimento não puxam a média para baixo). */
export function mediaComValor(valores: number[]): number | null {
  const v = valores.filter((x) => Math.abs(x) >= 0.005);
  return v.length ? r2(v.reduce((s, x) => s + x, 0) / v.length) : null;
}

/** Maiores aumentos (sentido 'alta') ou reduções ('baixa') entre dois meses. */
export function maioresVariacoes(linhas: LinhaComparativa[], sentido: 'alta' | 'baixa', n = 5): LinhaComparativa[] {
  return linhas
    .filter((l) => (sentido === 'alta' ? l.diff > 0.004 : l.diff < -0.004))
    .sort((x, y) => (sentido === 'alta' ? y.diff - x.diff : x.diff - y.diff))
    .slice(0, n);
}

// ------------------------------------------------------------------ Contas fixas: todo mês ou parceladas

/**
 * Conta fixa parcelada: a partir do nº total de parcelas e de qual parcela cai no mês de referência,
 * calcula o mês da 1ª e da última parcela. Depois da última, a conta some sozinha.
 */
export function intervaloParcelas(ref: YM, total: number, atual: number): { inicio: YM; fim: YM } {
  const inicio = addMonths(ref, -(Math.max(1, atual) - 1));
  return { inicio, fim: addMonths(inicio, Math.max(1, total) - 1) };
}

/** Situação de uma conta fixa num mês: se entra, e qual parcela é (null = todo mês, sem fim). */
export function fixaNoMes(r: Pick<RecurringBill, 'inicio' | 'fim'>, ym: YM): { ativa: boolean; parcela: number | null; total: number | null } {
  const ativa = diffMonths(r.inicio, ym) >= 0 && (!r.fim || diffMonths(ym, r.fim) >= 0);
  if (!r.fim) return { ativa, parcela: null, total: null };
  return { ativa, parcela: diffMonths(r.inicio, ym) + 1, total: diffMonths(r.inicio, r.fim) + 1 };
}

/** Quanto as contas fixas somam num mês (já com os ajustes daquele mês). */
export function totalFixasNoMes(d: Pick<AppData, 'recurring' | 'overrides'>, ym: YM): number {
  const ov = new Map(d.overrides.map((o) => [`${o.recurring_id}|${o.mes}`, o.valor]));
  return r2(d.recurring.filter((r) => fixaNoMes(r, ym).ativa).reduce((s, r) => s + (ov.get(`${r.id}|${ym}`) ?? r.valor), 0));
}

/** Soma das metas mensais por tipo. */
export function totalMetas(categories: Pick<Category, 'tipo' | 'meta'>[]): { gastos: number; guardar: number } {
  const soma = (t: string) => r2(categories.filter((c) => c.tipo === t).reduce((s, c) => s + (c.meta ?? 0), 0));
  return { gastos: soma('despesa'), guardar: soma('investimento') };
}

/** Mês usado nos totais de contas fixas: o atual, ou o início do controle se ainda não começou. */
export function mesReferencia(inicioControle: YM | undefined, hoje: YM = ymOf(todayISO())): YM {
  return inicioControle && diffMonths(hoje, inicioControle) > 0 ? inicioControle : hoje;
}
