import { describe, expect, it } from 'vitest';
import { addMonths, movimentosDoMes, refMonth, resumo, saldoAcumulado, splitInstallments, statusMeta } from './finance';
import type { AppData, PaymentMethod } from './types';

const nubank: PaymentMethod = { id: 'nu', nome: 'Nubank Henrique', tipo: 'credito', titular: 'Henrique', fechamento: 10, vencimento: 17, ordem: 0 };
const pix: PaymentMethod = { id: 'pix', nome: 'Pix / Débito', tipo: 'avista', titular: null, fechamento: null, vencimento: null, ordem: 1 };

function data(partial: Partial<AppData> = {}): AppData {
  return {
    household: { id: 'h', nome: 'Casa', invite_code: 'X', saldo_inicial: 1000, saldo_inicio: '2027-01' },
    members: [], me: 'Henrique',
    categories: [
      { id: 'sal', nome: 'Salário', tipo: 'receita', grupo: null, meta: null, ordem: 0 },
      { id: 'mer', nome: 'Mercado', tipo: 'despesa', grupo: 'Casa', meta: 700, ordem: 1 },
      { id: 'res', nome: 'Reserva', tipo: 'investimento', grupo: null, meta: 200, ordem: 2 },
    ],
    paymentMethods: [nubank, pix], transactions: [], recurring: [], overrides: [], ...partial,
  };
}

describe('regra da fatura (fechamento dia 10)', () => {
  it('compra até o dia 9 cai na fatura do mês', () => {
    expect(refMonth('2027-01-09', nubank)).toBe('2027-01');
  });
  it('compra do dia 10 em diante cai na fatura seguinte', () => {
    expect(refMonth('2027-01-10', nubank)).toBe('2027-02');
    expect(refMonth('2027-12-20', nubank)).toBe('2028-01');
  });
  it('pix usa o mês da data', () => {
    expect(refMonth('2027-01-25', pix)).toBe('2027-01');
  });
});

describe('parcelas', () => {
  it('divide com centavos exatos', () => {
    const p = splitInstallments(100, 3);
    expect(p).toEqual([33.34, 33.33, 33.33]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 10);
  });
  it('TV 10x a partir de nov/2026 tem a 3ª parcela em jan/2027 e a última em ago', () => {
    const d = data({ transactions: [{ id: 't', data: '2026-11-01', valor: 2400, category_id: 'mer', payment_method_id: 'nu', descricao: 'TV', pessoa: 'Henrique', parcelas: 10 }] });
    const jan = movimentosDoMes(d, '2027-01');
    expect(jan).toHaveLength(1);
    expect(jan[0].parcela).toBe('3/10');
    expect(jan[0].valor).toBe(240);
    expect(movimentosDoMes(d, '2027-08')[0].parcela).toBe('10/10');
    expect(movimentosDoMes(d, '2027-09')).toHaveLength(0);
  });
});

describe('contas fixas e resumo', () => {
  it('conta fixa entra todo mês e aceita valor diferente no mês', () => {
    const d = data({
      recurring: [{ id: 'luz', nome: 'Luz', category_id: 'mer', payment_method_id: 'pix', pessoa: 'Henrique', valor: 200, dia: 5, inicio: '2027-01', fim: '2027-03' }],
      overrides: [{ recurring_id: 'luz', mes: '2027-02', valor: 250 }],
    });
    expect(movimentosDoMes(d, '2026-12')).toHaveLength(0);
    expect(movimentosDoMes(d, '2027-01')[0].valor).toBe(200);
    expect(movimentosDoMes(d, '2027-02')[0].valor).toBe(250);
    expect(movimentosDoMes(d, '2027-04')).toHaveLength(0);
  });
  it('resumo e saldo acumulado', () => {
    const d = data({
      transactions: [
        { id: '1', data: '2027-01-05', valor: 5000, category_id: 'sal', payment_method_id: 'pix', descricao: '', pessoa: 'Henrique', parcelas: 1 },
        { id: '2', data: '2027-01-06', valor: 450, category_id: 'mer', payment_method_id: 'nu', descricao: '', pessoa: 'Samara', parcelas: 1 },
        { id: '3', data: '2027-01-15', valor: 200, category_id: 'res', payment_method_id: 'pix', descricao: '', pessoa: 'Henrique', parcelas: 1 },
        { id: '4', data: '2027-01-20', valor: 180, category_id: 'mer', payment_method_id: 'nu', descricao: '', pessoa: 'Samara', parcelas: 1 },
      ],
    });
    const r = resumo(movimentosDoMes(d, '2027-01'));
    expect(r.receitas).toBe(5000);
    expect(r.despesas).toBe(450);
    expect(r.investimentos).toBe(200);
    expect(r.saldo).toBe(4350);
    expect(r.porForma.get('nu')).toBe(450);
    expect(resumo(movimentosDoMes(d, '2027-02')).despesas).toBe(180);
    expect(saldoAcumulado(d, '2027-02')).toBe(1000 + 4350 - 180);
  });
});

describe('utilidades', () => {
  it('addMonths atravessa o ano', () => {
    expect(addMonths('2027-12', 1)).toBe('2028-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });
  it('status da meta', () => {
    expect(statusMeta(450, 700)).toBe('ok');
    expect(statusMeta(600, 700)).toBe('atencao');
    expect(statusMeta(224.4, 224)).toBe('estourou');
    expect(statusMeta(100, null)).toBe('sem-meta');
  });
});

describe('relatórios comparativos', () => {
  it('compara dois meses por categoria e acha aumentos e reduções', async () => {
    const { comparar, maioresVariacoes, mediaComValor, variacao } = await import('./finance');
    const a = new Map([['mer', 450], ['gas', 250]]);
    const b = new Map([['mer', 680], ['lazer', 90]]);
    const l = comparar([{ id: 'mer', nome: 'Mercado' }, { id: 'gas', nome: 'Combustível' }, { id: 'lazer', nome: 'Lazer' }], a, b);
    expect(l.map((x) => x.diff)).toEqual([230, -250, 90]);
    expect(l[0].pct).toBeCloseTo(230 / 450);
    expect(l[2].pct).toBeNull();
    expect(maioresVariacoes(l, 'alta').map((x) => x.id)).toEqual(['mer', 'lazer']);
    expect(maioresVariacoes(l, 'baixa').map((x) => x.id)).toEqual(['gas']);
    expect(mediaComValor([0, 100, 200])).toBe(150);
    expect(mediaComValor([0, 0])).toBeNull();
    expect(variacao(0, 10)).toBeNull();
  });
});

describe('primeira configuração', () => {
  it('começa vazia e monta cartões, contas fixas e metas do que foi informado', async () => {
    const { setupVazio, montarSetup, validarCartoes, validarFixas } = await import('./setup');
    const r = setupVazio('2027-01', 'Henrique', 'Samara');
    expect(r.fixas).toEqual([]);
    expect(r.metas).toEqual({});
    expect(r.saldoInicial).toBe(0);
    expect(r.cartoes).toEqual([]);
    expect(validarCartoes(r.cartoes)).toMatch(/pelo menos uma/);
    r.cartoes.push({ nome: 'Nubank Samara', tipo: 'credito', titular: 'Samara', fechamento: null, vencimento: null },
      { nome: 'Pix / Débito', tipo: 'avista', titular: null, fechamento: null, vencimento: null },
      { nome: 'Dinheiro', tipo: 'avista', titular: null, fechamento: null, vencimento: null });
    expect(validarCartoes(r.cartoes)).toMatch(/fechamento/);
    r.cartoes[0].fechamento = 10;
    expect(validarCartoes(r.cartoes)).toBeNull();
    r.fixas.push({ nome: 'Aluguel', categoria: 'Moradia', forma: 'Pix / Débito', pessoa: 'Henrique', valor: 0, dia: 5 });
    expect(validarFixas(r.fixas)).toMatch(/valor/);
    r.fixas[0].valor = 1223;
    r.metas = { Mercado: 700, 'Reserva de emergência': 200, Viagens: 0 };
    let n = 0;
    const m = montarSetup(r, () => `id${n++}`);
    expect(m.paymentMethods.map((p) => [p.nome, p.fechamento])).toEqual([['Nubank Samara', 10], ['Pix / Débito', null], ['Dinheiro', null]]);
    expect(m.recurring).toHaveLength(1);
    expect(m.recurring[0].inicio).toBe('2027-01');
    expect(m.recurring[0].payment_method_id).toBe(m.paymentMethods[1].id);
    const meta = (nome: string) => m.categories.find((c) => c.nome === nome)?.meta;
    expect(meta('Mercado')).toBe(700);
    expect(meta('Reserva de emergência')).toBe(200);
    expect(meta('Viagens')).toBeNull();
    expect(meta('Moradia')).toBeNull();
  });
});

describe('contas fixas parceladas', () => {
  it('aparecem só até a última parcela, com o número da parcela', async () => {
    const { intervaloParcelas, fixaNoMes, totalFixasNoMes, totalMetas } = await import('./finance');
    // começa em jan/2027 já na 3ª de 10 → 1ª foi em nov/2026, última em ago/2027
    const iv = intervaloParcelas('2027-01', 10, 3);
    expect(iv).toEqual({ inicio: '2026-11', fim: '2027-08' });
    const tv = { id: 'tv', nome: 'TV', category_id: 'mer', payment_method_id: 'nu', pessoa: 'Henrique', valor: 240, dia: null, ...iv };
    const aluguel = { id: 'al', nome: 'Aluguel', category_id: 'mer', payment_method_id: 'pix', pessoa: 'Henrique', valor: 1223, dia: 5, inicio: '2027-01', fim: null };
    const d = data({ recurring: [tv, aluguel] });
    expect(fixaNoMes(tv, '2027-01')).toEqual({ ativa: true, parcela: 3, total: 10 });
    expect(fixaNoMes(tv, '2027-09').ativa).toBe(false);
    expect(fixaNoMes(aluguel, '2030-01')).toEqual({ ativa: true, parcela: null, total: null });
    expect(movimentosDoMes(d, '2027-08').find((m) => m.sourceId === 'tv')?.parcela).toBe('10/10');
    expect(movimentosDoMes(d, '2027-09').some((m) => m.sourceId === 'tv')).toBe(false);
    expect(totalFixasNoMes(d, '2027-08')).toBe(1463);
    expect(totalFixasNoMes(d, '2027-09')).toBe(1223);
    expect(totalMetas(d.categories)).toEqual({ gastos: 700, guardar: 200 });
  });
});
