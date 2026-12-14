import { useMemo, useState } from 'react';
import { useApp } from '../context';
import {
  addMonths, brl, comparar, lookups, maioresVariacoes, mediaComValor, monthLabel, resumoMes, variacao,
  type LinhaComparativa, type Resumo,
} from '../lib/finance';
import { GRUPOS, GRUPO_COR } from '../lib/defaults';
import { Icon, HeroArt } from '../components/ui';
import type { YM } from '../lib/types';

type Visao = 'comparar' | 'tendencia';
type Detalhe = 'categorias' | 'cartoes' | 'pessoas' | 'receitas';

const pctTxt = (p: number | null) => (p === null || Math.abs(p) < 0.0005 ? '' : `${p > 0 ? '+' : '−'}${Math.abs(p * 100).toFixed(1).replace('.', ',')}%`);
const diffTxt = (n: number) => (Math.abs(n) < 0.005 ? '–' : `${n > 0 ? '+' : '−'}${brl(Math.abs(n))}`);

/** Cor da diferença: em despesas subir é ruim; em receitas, investimentos e saldo subir é bom. */
function tom(diff: number, subirEhBom: boolean): string {
  if (Math.abs(diff) < 0.005) return 'var(--ink-3)';
  return (diff > 0) === subirEhBom ? 'var(--good)' : 'var(--danger)';
}

function MesPicker({ label, ym, setYm }: { label: string; ym: YM; setYm: (y: YM) => void }) {
  return (
    <div className="card" style={{ padding: '8px 6px', gap: 2 }}>
      <span className="muted" style={{ textAlign: 'center' }}>{label}</span>
      <div className="between" style={{ gap: 2 }}>
        <button className="icon-btn" style={{ border: 'none', width: 36, height: 36 }} aria-label={`${label}: mês anterior`} onClick={() => setYm(addMonths(ym, -1))}><Icon name="left" size={18} /></button>
        <span className="strong small" style={{ textAlign: 'center' }}>{monthLabel(ym)}</span>
        <button className="icon-btn" style={{ border: 'none', width: 36, height: 36 }} aria-label={`${label}: próximo mês`} onClick={() => setYm(addMonths(ym, 1))}><Icon name="right" size={18} /></button>
      </div>
    </div>
  );
}

function LinhaComp({ l, subirEhBom, cor }: { l: LinhaComparativa; subirEhBom: boolean; cor?: string }) {
  const max = Math.max(l.a, l.b, 1);
  return (
    <div className="col" style={{ gap: 4, padding: '9px 0', borderBottom: '1px solid var(--line-soft)' }}>
      <div className="between small">
        <span className="row strong" style={{ gap: 6, minWidth: 0 }}>
          {cor && <span className="dot" style={{ width: 8, height: 8, background: cor }} />}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.nome}</span>
        </span>
        <span className="money strong" style={{ color: tom(l.diff, subirEhBom) }}>{diffTxt(l.diff)} <span style={{ fontWeight: 500 }}>{pctTxt(l.pct)}</span></span>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <span className="muted money" style={{ width: 92 }}>A {brl(l.a)}</span>
        <div className="bar" style={{ flex: 1, height: 6 }}><div style={{ width: `${(l.a / max) * 100}%`, background: 'var(--compare)' }} /></div>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <span className="muted money" style={{ width: 92, color: 'var(--ink)' }}>B {brl(l.b)}</span>
        <div className="bar" style={{ flex: 1, height: 6 }}><div style={{ width: `${(l.b / max) * 100}%`, background: cor ?? 'var(--accent)' }} /></div>
      </div>
    </div>
  );
}

function Kpi({ nome, a, b, subirEhBom }: { nome: string; a: number; b: number; subirEhBom: boolean }) {
  const diff = b - a;
  return (
    <div className="col" style={{ gap: 1 }}>
      <span className="muted" style={{ fontSize: 11 }}>{nome}</span>
      <span className="money strong small">{brl(b)}</span>
      <span className="money" style={{ fontSize: 11, fontWeight: 700, color: tom(diff, subirEhBom) }}>{diffTxt(diff)}</span>
    </div>
  );
}

export default function Relatorios() {
  const { d, ym } = useApp();
  const lk = useMemo(() => lookups(d), [d]);
  const [visao, setVisao] = useState<Visao>('comparar');
  const [detalhe, setDetalhe] = useState<Detalhe>('categorias');
  const [mesB, setMesB] = useState<YM>(ym);
  const [mesA, setMesA] = useState<YM>(addMonths(ym, -1));
  const [janela, setJanela] = useState(6);

  const ra = useMemo(() => resumoMes(d, mesA, lk), [d, mesA, lk]);
  const rb = useMemo(() => resumoMes(d, mesB, lk), [d, mesB, lk]);
  const anteriores = useMemo(() => [1, 2, 3].map((i) => resumoMes(d, addMonths(mesB, -i), lk)), [d, mesB, lk]);
  const mediaDesp = mediaComValor(anteriores.map((r) => r.despesas));

  const despCats = d.categories.filter((c) => c.tipo === 'despesa');
  const linhasCat = useMemo(() => comparar(despCats, ra.porCategoria, rb.porCategoria), [despCats, ra, rb]);
  const grupos = useMemo(() => {
    const extra = [...new Set([...ra.porGrupo.keys(), ...rb.porGrupo.keys()])].filter((g) => !GRUPOS.includes(g));
    return comparar([...GRUPOS, ...extra].map((g) => ({ id: g, nome: g })), ra.porGrupo, rb.porGrupo).filter((l) => l.a || l.b);
  }, [ra, rb]);

  const detalheLinhas = useMemo((): { linhas: LinhaComparativa[]; bom: boolean } => {
    if (detalhe === 'cartoes') return { linhas: comparar(d.paymentMethods, ra.porForma, rb.porForma), bom: false };
    if (detalhe === 'receitas') {
      const cats = d.categories.filter((c) => c.tipo !== 'despesa');
      return { linhas: comparar(cats, ra.porCategoria, rb.porCategoria), bom: true };
    }
    if (detalhe === 'pessoas') {
      const nomes = [...new Set([...d.members.map((m) => m.nome), ...ra.porPessoa.keys(), ...rb.porPessoa.keys()])];
      const desp = (r: Resumo) => new Map(nomes.map((n) => [n, r.porPessoa.get(n)?.despesas ?? 0]));
      return { linhas: comparar(nomes.map((n) => ({ id: n, nome: `Despesas lançadas – ${n}` })), desp(ra), desp(rb)), bom: false };
    }
    return { linhas: linhasCat, bom: false };
  }, [detalhe, d, ra, rb, linhasCat]);

  const aumentos = maioresVariacoes(linhasCat, 'alta');
  const reducoes = maioresVariacoes(linhasCat, 'baixa');
  const vazio = ra.receitas + ra.despesas + ra.investimentos + rb.receitas + rb.despesas + rb.investimentos === 0;

  // ---- tendência
  const serie = useMemo(() => Array.from({ length: janela }, (_, i) => {
    const m = addMonths(mesB, i - janela + 1);
    return { ym: m, r: resumoMes(d, m, lk) };
  }), [d, mesB, janela, lk]);
  const maxSerie = Math.max(1, ...serie.map((s) => Math.max(s.r.receitas, s.r.despesas)));
  const ano = mesB.slice(0, 4);
  const trimestres = useMemo(() => [0, 1, 2, 3].map((q) => {
    const rs = [0, 1, 2].map((i) => resumoMes(d, `${ano}-${String(q * 3 + i + 1).padStart(2, '0')}`, lk));
    const soma = (k: 'receitas' | 'despesas' | 'investimentos' | 'saldo') => rs.reduce((s, r) => s + r[k], 0);
    return { nome: `${q + 1}º tri`, receitas: soma('receitas'), despesas: soma('despesas'), investimentos: soma('investimentos'), saldo: soma('saldo') };
  }), [d, ano, lk]);

  return (
    <div className="screen">
      <div className="col" style={{ gap: 0 }}>
        <span className="muted" style={{ fontSize: 13 }}>{d.household.nome}</span>
        <h1>Relatórios</h1>
      </div>
      <div className="seg" role="group" aria-label="Tipo de relatório">
        <button aria-pressed={visao === 'comparar'} onClick={() => setVisao('comparar')}>Comparar meses</button>
        <button aria-pressed={visao === 'tendencia'} onClick={() => setVisao('tendencia')}>Evolução</button>
      </div>

      {visao === 'comparar' ? (
        <>
          <div className="grid2">
            <MesPicker label="Mês A (base)" ym={mesA} setYm={setMesA} />
            <MesPicker label="Mês B (comparado)" ym={mesB} setYm={setMesB} />
          </div>

          <section className="hero" aria-label="Despesas: mês B contra mês A">
            <HeroArt />
            <div className="col" style={{ gap: 2 }}>
              <span className="muted" style={{ fontSize: 13 }}>Despesas em {monthLabel(mesB)}</span>
              <span className="display money" style={{ fontSize: 30 }}>{brl(rb.despesas)}</span>
              <span style={{ fontSize: 13, color: 'var(--hero-ink-2)' }}>
                {Math.abs(rb.despesas - ra.despesas) < 0.005 ? 'Igual a ' : rb.despesas > ra.despesas ? `${brl(rb.despesas - ra.despesas)} a mais que ` : `${brl(ra.despesas - rb.despesas)} a menos que `}
                {monthLabel(mesA)}{variacao(ra.despesas, rb.despesas) !== null && ` (${pctTxt(variacao(ra.despesas, rb.despesas))})`}
              </span>
              {mediaDesp !== null && (
                <span className="muted">Média dos 3 meses anteriores: {brl(mediaDesp)} ({pctTxt(variacao(mediaDesp, rb.despesas))})</span>
              )}
            </div>
          </section>

          <section className="card">
            <h2>Caixa do casal</h2>
            <div className="grid3">
              <Kpi nome="Entrou" a={ra.receitas} b={rb.receitas} subirEhBom />
              <Kpi nome="Investiu" a={ra.investimentos} b={rb.investimentos} subirEhBom />
              <Kpi nome="Sobra" a={ra.saldo} b={rb.saldo} subirEhBom />
            </div>
            <span className="muted">Valor do mês B e, abaixo, a diferença para o mês A. Verde = melhorou; vermelho = piorou.</span>
          </section>

          {vazio ? (
            <div className="card"><p className="empty">Ainda não há lançamentos nesses meses.</p></div>
          ) : (
            <>
              <section className="card flush">
                <h2 style={{ padding: '10px 0 2px' }}>Despesas por grupo</h2>
                {grupos.map((l) => <LinhaComp key={l.id} l={l} subirEhBom={false} cor={GRUPO_COR[l.id]} />)}
              </section>

              {(aumentos.length > 0 || reducoes.length > 0) && (
                <section className="grid2" style={{ alignItems: 'start' }}>
                  <div className="card" style={{ gap: 6 }}>
                    <h2>Mais subiram</h2>
                    {aumentos.length === 0 && <span className="muted">Nenhuma categoria subiu.</span>}
                    {aumentos.map((l) => (
                      <div key={l.id} className="col" style={{ gap: 0 }}>
                        <span className="small strong">{l.nome}</span>
                        <span className="money small strong" style={{ color: 'var(--danger)' }}>{diffTxt(l.diff)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="card" style={{ gap: 6 }}>
                    <h2>Mais caíram</h2>
                    {reducoes.length === 0 && <span className="muted">Nenhuma categoria caiu.</span>}
                    {reducoes.map((l) => (
                      <div key={l.id} className="col" style={{ gap: 0 }}>
                        <span className="small strong">{l.nome}</span>
                        <span className="money small strong" style={{ color: 'var(--good)' }}>{diffTxt(l.diff)}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="col" style={{ gap: 8 }}>
                <div className="seg" role="group" aria-label="Detalhar por">
                  <button aria-pressed={detalhe === 'categorias'} onClick={() => setDetalhe('categorias')}>Categorias</button>
                  <button aria-pressed={detalhe === 'cartoes'} onClick={() => setDetalhe('cartoes')}>Cartões</button>
                  <button aria-pressed={detalhe === 'receitas'} onClick={() => setDetalhe('receitas')}>Entradas</button>
                  <button aria-pressed={detalhe === 'pessoas'} onClick={() => setDetalhe('pessoas')}>Quem</button>
                </div>
                <div className="card flush">
                  {detalheLinhas.linhas.filter((l) => l.a || l.b).map((l) => (
                    <LinhaComp key={l.id} l={l} subirEhBom={detalheLinhas.bom} cor={detalhe === 'categorias' ? GRUPO_COR[lk.cat.get(l.id)?.grupo ?? ''] : undefined} />
                  ))}
                  {detalheLinhas.linhas.every((l) => !l.a && !l.b) && <p className="empty">Nada nesses meses.</p>}
                </div>
                <span className="muted">
                  {detalhe === 'cartoes' ? 'Cartão de crédito conta no mês da fatura (fechamento dia 10).'
                    : detalhe === 'pessoas' ? 'Informativo: o dinheiro é do casal.'
                    : detalhe === 'receitas' ? 'Receitas e investimentos: subir é bom.' : 'Só categorias com valor em algum dos dois meses.'}
                </span>
              </section>
            </>
          )}
        </>
      ) : (
        <>
          <div className="between">
            <MesPicker label="Até o mês" ym={mesB} setYm={setMesB} />
            <div className="seg" role="group" aria-label="Período" style={{ width: 150 }}>
              {[6, 12].map((n) => <button key={n} aria-pressed={janela === n} onClick={() => setJanela(n)}>{n} meses</button>)}
            </div>
          </div>

          <section className="card">
            <div className="between"><h2>Entradas × despesas</h2>
              <span className="row muted" style={{ gap: 10 }}>
                <span className="row" style={{ gap: 4 }}><span className="dot" style={{ width: 8, height: 8, background: 'var(--accent-2)' }} />Entrou</span>
                <span className="row" style={{ gap: 4 }}><span className="dot" style={{ width: 8, height: 8, background: 'var(--accent)' }} />Gastou</span>
              </span>
            </div>
            <div className="row" style={{ alignItems: 'flex-end', height: 150, gap: janela > 6 ? 3 : 8 }} role="img"
              aria-label={serie.map((s) => `${monthLabel(s.ym)}: entrou ${brl(s.r.receitas)}, gastou ${brl(s.r.despesas)}`).join('; ')}>
              {serie.map((s) => (
                <button key={s.ym} onClick={() => { setMesB(s.ym); setMesA(addMonths(s.ym, -1)); setVisao('comparar'); }}
                  title={`Comparar ${monthLabel(s.ym)} com o mês anterior`}
                  style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end', gap: 2, background: 'none', border: 'none', padding: 0 }}>
                  <span style={{ flex: 1, height: `${(s.r.receitas / maxSerie) * 100}%`, background: 'var(--accent-2)', borderRadius: '3px 3px 0 0', minHeight: s.r.receitas ? 2 : 0 }} />
                  <span style={{ flex: 1, height: `${(s.r.despesas / maxSerie) * 100}%`, background: 'var(--accent)', borderRadius: '3px 3px 0 0', minHeight: s.r.despesas ? 2 : 0 }} />
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: janela > 6 ? 3 : 8 }}>
              {serie.map((s) => <span key={s.ym} className="muted" style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>{monthLabel(s.ym, true)}</span>)}
            </div>
            <span className="muted">Toque num mês para compará-lo com o anterior.</span>
          </section>

          <section className="card flush">
            <div className="row" style={{ padding: '10px 0 6px', fontSize: 11, color: 'var(--ink-3)', fontWeight: 700 }}>
              <span style={{ flex: 1.1 }}>Mês</span><span style={{ flex: 1, textAlign: 'right' }}>Gastou</span>
              <span style={{ flex: .8, textAlign: 'right' }}>vs ant.</span><span style={{ flex: 1, textAlign: 'right' }}>Sobra</span>
            </div>
            {[...serie].reverse().map((s, i, arr) => {
              const prev = arr[i + 1]?.r.despesas;
              const p = prev === undefined ? null : variacao(prev, s.r.despesas);
              return (
                <div key={s.ym} className="row small" style={{ padding: '8px 0', borderTop: '1px solid var(--line-soft)' }}>
                  <span className="strong" style={{ flex: 1.1 }}>{monthLabel(s.ym, true)}/{s.ym.slice(2, 4)}</span>
                  <span className="money" style={{ flex: 1, textAlign: 'right' }}>{brl(s.r.despesas)}</span>
                  <span className="money" style={{ flex: .8, textAlign: 'right', fontSize: 12, fontWeight: 700, color: p === null || Math.abs(p) < 0.0005 ? 'var(--ink-3)' : p > 0 ? 'var(--danger)' : 'var(--good)' }}>{p === null ? '–' : pctTxt(p)}</span>
                  <span className="money strong" style={{ flex: 1, textAlign: 'right', color: s.r.saldo < 0 ? 'var(--danger)' : undefined }}>{brl(s.r.saldo)}</span>
                </div>
              );
            })}
            <div className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--line)', fontSize: 12 }}>
              <span className="strong" style={{ flex: 1.1 }}>Média</span>
              <span className="money strong" style={{ flex: 1, textAlign: 'right' }}>{brl(mediaComValor(serie.map((s) => s.r.despesas)) ?? 0)}</span>
              <span style={{ flex: .8 }} />
              <span className="money strong" style={{ flex: 1, textAlign: 'right' }}>{brl(mediaComValor(serie.map((s) => s.r.saldo)) ?? 0)}</span>
            </div>
          </section>

          <section className="card flush">
            <h2 style={{ padding: '10px 0 6px' }}>Trimestres de {ano}</h2>
            {trimestres.map((t, i) => {
              const p = i === 0 ? null : variacao(trimestres[i - 1].despesas, t.despesas);
              return (
                <div key={t.nome} className="col" style={{ gap: 2, padding: '8px 0', borderTop: '1px solid var(--line-soft)' }}>
                  <div className="between small"><span className="strong">{t.nome}</span>
                    <span className="money strong" style={{ color: t.saldo < 0 ? 'var(--danger)' : undefined }}>sobra {brl(t.saldo)}</span></div>
                  <div className="between muted">
                    <span className="money">entrou {brl(t.receitas)} · gastou {brl(t.despesas)}</span>
                    {p !== null && <span className="money strong" style={{ color: p > 0 ? 'var(--danger)' : 'var(--good)' }}>{pctTxt(p)}</span>}
                  </div>
                </div>
              );
            })}
            <span className="muted" style={{ padding: '4px 0 10px' }}>A % compara as despesas com o trimestre anterior.</span>
          </section>
        </>
      )}
    </div>
  );
}
