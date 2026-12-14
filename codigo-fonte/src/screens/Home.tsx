import { useMemo } from 'react';
import { useApp } from '../context';
import { brl, lookups, movimentosDoMes, resumo, saldoAcumulado, statusMeta } from '../lib/finance';
import { Avatar, HeroArt, Icon, Logo, MonthNav, catColor } from '../components/ui';

const STATUS_TXT = { ok: 'OK', atencao: 'No limite', estourou: 'Estourou', 'sem-meta': '' };

export default function Home() {
  const { d, ym, setYm, go, openMov, openNew } = useApp();
  const lk = useMemo(() => lookups(d), [d]);
  const movs = useMemo(() => movimentosDoMes(d, ym, lk), [d, ym, lk]);
  const r = useMemo(() => resumo(movs), [movs]);
  const acumulado = useMemo(() => saldoAcumulado(d, ym), [d, ym]);
  const cartoes = d.paymentMethods.filter((p) => p.tipo === 'credito');

  const metas = d.categories
    .filter((c) => c.tipo === 'despesa' && c.meta)
    .map((c) => ({ c, v: r.porCategoria.get(c.id) ?? 0, pct: (r.porCategoria.get(c.id) ?? 0) / (c.meta || 1) }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);

  const recentes = movs.filter((m) => m.kind !== 'fixa').slice(0, 5);

  return (
    <div className="screen">
      <div className="between">
        <div className="brand"><Logo size={34} /><span className="col" style={{ gap: 0 }}><span className="brand-name">Finanças do Casal</span><span className="muted">{d.household.nome}</span></span></div>
        <button className="icon-btn" aria-label="Ajustes" onClick={() => go('ajustes')}><Icon name="gear" /></button>
      </div>
      <MonthNav ym={ym} setYm={setYm} />

      <section className="hero" aria-label="Resumo do mês">
        <HeroArt />
        <div className="col" style={{ gap: 2 }}>
          <span className="muted" style={{ fontSize: 13 }}>Sobra do mês</span>
          <span className="display money" style={{ fontSize: 34 }}>{brl(r.saldo)}</span>
          <span className="muted">Saldo acumulado em conta: {brl(acumulado)}</span>
        </div>
        <div className="grid3">
          <div className="col" style={{ gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Entrou</span><span className="money strong small">{brl(r.receitas)}</span></div>
          <div className="col" style={{ gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Gastou</span><span className="money strong small">{brl(r.despesas)}</span></div>
          <div className="col" style={{ gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Investiu</span><span className="money strong small">{brl(r.investimentos)}</span></div>
        </div>
      </section>

      {cartoes.length > 0 && (
        <section className="col" style={{ gap: 8 }}>
          <div className="between"><h2>Faturas do mês</h2><button className="link" onClick={() => go('faturas')}>Ver faturas</button></div>
          <div className="grid3">
            {cartoes.map((p) => (
              <button key={p.id} className="card" style={{ padding: 12, gap: 2, textAlign: 'left' }} onClick={() => go('faturas')}>
                <span className="small strong" style={{ color: 'var(--accent-ink)' }}>{p.nome}</span>
                <span className="display money" style={{ fontSize: 16 }}>{brl(r.porForma.get(p.id) ?? 0)}</span>
                {p.fechamento && <span className="muted" style={{ fontSize: 11 }}>fecha dia {p.fechamento}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      {metas.length > 0 && (
        <section className="card">
          <div className="between"><h2>Metas do mês</h2><button className="link" onClick={() => go('metas')}>Ver todas</button></div>
          {metas.map(({ c, v, pct }) => {
            const s = statusMeta(v, c.meta);
            const color = s === 'estourou' ? 'var(--bad-bar)' : s === 'atencao' ? 'var(--warn-bar)' : 'var(--accent)';
            return (
              <div key={c.id} className="col" style={{ gap: 5 }}>
                <div className="between small"><span className="strong">{c.nome}</span><span className="money" style={{ color: 'var(--ink-2)' }}>{brl(v)} de {brl(c.meta!)} {STATUS_TXT[s] && <span className={`tag ${s}`}>{STATUS_TXT[s]}</span>}</span></div>
                <div className="bar"><div style={{ width: `${Math.min(100, pct * 100)}%`, background: color }} /></div>
              </div>
            );
          })}
        </section>
      )}

      <section className="col" style={{ gap: 4 }}>
        <div className="between"><h2>Últimos lançamentos</h2><button className="link" onClick={() => go('lancamentos')}>Ver todos</button></div>
        {recentes.length === 0 && (
          <div className="card"><p className="empty">Nada lançado neste mês ainda.</p><button className="btn" onClick={openNew}>Fazer o primeiro lançamento</button></div>
        )}
        {recentes.map((m) => (
          <button key={m.key} className="item" onClick={() => openMov(m)}>
            <Avatar nome={m.pessoa} members={d.members} />
            <span className="col" style={{ flex: 1, gap: 0, minWidth: 0 }}>
              <span className="strong small">{m.descricao || m.category?.nome}{m.parcela ? ` · ${m.parcela}` : ''}</span>
              <span className="muted"><span className="dot" style={{ display: 'inline-block', width: 8, height: 8, background: catColor(m.category), marginRight: 5 }} />{m.category?.nome} · {m.pm?.nome ?? 'sem forma'}</span>
            </span>
            <span className="money strong small" style={{ color: m.tipo === 'receita' ? 'var(--good)' : undefined }}>{m.tipo === 'receita' ? '+' : ''}{brl(m.valor)}</span>
          </button>
        ))}
      </section>
    </div>
  );
}
