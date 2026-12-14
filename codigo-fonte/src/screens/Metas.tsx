import { useMemo } from 'react';
import { useApp } from '../context';
import { brl, movimentosDoMes, resumo, statusMeta } from '../lib/finance';
import { MonthNav, catColor } from '../components/ui';

const TXT = { ok: 'OK', atencao: 'No limite', estourou: 'Estourou', 'sem-meta': 'Sem meta' };

export default function Metas() {
  const { d, ym, setYm, go } = useApp();
  const r = useMemo(() => resumo(movimentosDoMes(d, ym)), [d, ym]);
  const comMeta = d.categories.filter((c) => c.tipo === 'despesa' && c.meta);
  const semMeta = d.categories.filter((c) => c.tipo === 'despesa' && !c.meta && (r.porCategoria.get(c.id) ?? 0) > 0);
  const metaTotal = comMeta.reduce((a, c) => a + (c.meta ?? 0), 0);
  const gastoComMeta = comMeta.reduce((a, c) => a + (r.porCategoria.get(c.id) ?? 0), 0);
  const gastoSemMeta = semMeta.reduce((a, c) => a + (r.porCategoria.get(c.id) ?? 0), 0);
  const acima = comMeta.filter((c) => statusMeta(r.porCategoria.get(c.id) ?? 0, c.meta) === 'estourou').length;
  const invest = d.categories.filter((c) => c.tipo === 'investimento' && c.meta);

  return (
    <div className="screen">
      <MonthNav ym={ym} setYm={setYm} title="Metas" />
      <section className="card">
        <div className="between small"><span style={{ color: 'var(--ink-2)' }}>Gastos com meta</span>{acima > 0 && <span className="strong" style={{ color: 'var(--danger)' }}>{acima} acima da meta</span>}</div>
        <span className="display money" style={{ fontSize: 24 }}>{brl(gastoComMeta)} <span style={{ fontSize: 15, color: 'var(--ink-3)', fontWeight: 500 }}>de {brl(metaTotal)}</span></span>
        <div className="bar" style={{ height: 10 }}><div style={{ width: `${Math.min(100, (gastoComMeta / (metaTotal || 1)) * 100)}%`, background: 'var(--accent)' }} /></div>
        {gastoSemMeta > 0 && <span className="muted">Mais {brl(gastoSemMeta)} em categorias sem meta ({semMeta.map((c) => c.nome.toLowerCase()).join(', ')}).</span>}
      </section>

      <section className="card flush">
        {comMeta.map((c) => {
          const v = r.porCategoria.get(c.id) ?? 0;
          const s = statusMeta(v, c.meta);
          const color = s === 'estourou' ? 'var(--bad-bar)' : s === 'atencao' ? 'var(--warn-bar)' : 'var(--accent)';
          return (
            <div key={c.id} className="col" style={{ gap: 5, padding: '9px 0', borderBottom: '1px solid var(--line-soft)' }}>
              <div className="row small">
                <span className="dot" style={{ width: 8, height: 8, background: catColor(c) }} />
                <span className="strong" style={{ flex: 1 }}>{c.nome}</span>
                <span className="money" style={{ color: 'var(--ink-2)' }}>{brl(v)} / {brl(c.meta!)}</span>
                <span className={`tag ${s}`}>{TXT[s]}</span>
              </div>
              <div className="bar" style={{ height: 6 }}><div style={{ width: `${Math.min(100, (v / c.meta!) * 100)}%`, background: color }} /></div>
            </div>
          );
        })}
      </section>

      {invest.length > 0 && (
        <section className="card">
          <h2>Quanto guardar este mês</h2>
          {invest.map((c) => {
            const v = r.porCategoria.get(c.id) ?? 0;
            const falta = (c.meta ?? 0) - v;
            return (
              <div key={c.id} className="between small">
                <span className="strong">{c.nome}</span>
                <span className="money strong" style={{ color: falta > 0.004 ? 'var(--danger)' : 'var(--accent)' }}>{falta > 0.004 ? `falta ${brl(falta)}` : `${brl(v)} · feito`}</span>
              </div>
            );
          })}
        </section>
      )}
      <button className="btn secondary" onClick={() => go('ajustes')}>Editar metas em Ajustes</button>
    </div>
  );
}
