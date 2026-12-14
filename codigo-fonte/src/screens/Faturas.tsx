import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { brl, lookups, movimentosDoMes, monthLabel, addMonths, expandTransaction, diffMonths } from '../lib/finance';
import { Icon, catColor, HeroArt } from '../components/ui';

export default function Faturas() {
  const { d, ym, setYm, openMov } = useApp();
  const cartoes = d.paymentMethods.filter((p) => p.tipo === 'credito');
  const [sel, setSel] = useState(cartoes[0]?.id ?? '');
  const card = cartoes.find((c) => c.id === sel) ?? cartoes[0];
  const lk = useMemo(() => lookups(d), [d]);
  const movs = useMemo(() => (card ? movimentosDoMes(d, ym, lk).filter((m) => m.pm?.id === card.id && m.tipo === 'despesa') : []), [d, ym, lk, card]);

  if (!card) {
    return <div className="screen"><h1>Faturas</h1><p className="empty">Nenhum cartão de crédito cadastrado. Cadastre em Ajustes.</p></div>;
  }

  const total = movs.reduce((a, m) => a + m.valor, 0);
  const soma = (k: string) => movs.filter((m) => m.kind === k).reduce((a, m) => a + m.valor, 0);

  // Parcelas deste cartão que ainda vão cair depois deste mês.
  let futuras = 0;
  for (const t of d.transactions) {
    if (t.payment_method_id !== card.id || t.parcelas <= 1) continue;
    for (const m of expandTransaction(t, lk)) if (diffMonths(ym, m.mes) > 0) futuras += m.valor;
  }
  // Contas fixas parceladas neste cartão: as parcelas que faltam depois deste mês.
  for (const r of d.recurring) {
    if (r.payment_method_id !== card.id || !r.fim) continue;
    const restantes = diffMonths(diffMonths(r.inicio, ym) >= 0 ? ym : addMonths(r.inicio, -1), r.fim);
    if (restantes > 0) futuras += restantes * r.valor;
  }

  return (
    <div className="screen">
      <h1>Faturas</h1>
      <div className="seg" role="tablist" aria-label="Cartões">
        {cartoes.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === card.id} aria-pressed={c.id === card.id} onClick={() => setSel(c.id)}>{c.nome}</button>
        ))}
      </div>

      <section className="hero" aria-label="Fatura">
        <HeroArt />
        <div className="between">
          <button className="icon-btn" style={{ background: 'rgba(255,255,255,.14)', border: 'none' }} aria-label="Fatura anterior" onClick={() => setYm(addMonths(ym, -1))}><Icon name="left" color="#fff" /></button>
          <span className="small strong">Fatura de {monthLabel(ym)}</span>
          <button className="icon-btn" style={{ background: 'rgba(255,255,255,.14)', border: 'none' }} aria-label="Próxima fatura" onClick={() => setYm(addMonths(ym, 1))}><Icon name="right" color="#fff" /></button>
        </div>
        <span className="display money" style={{ fontSize: 36, textAlign: 'center' }}>{brl(total)}</span>
        <div className="between muted" style={{ color: 'var(--hero-ink-2)' }}>
          <span>{card.fechamento ? `Fecha dia ${card.fechamento}` : 'Sem dia de fechamento'}</span>
          <span>{card.vencimento ? `Vence dia ${card.vencimento}` : 'Vencimento: informe em Ajustes'}</span>
        </div>
      </section>

      <div className="grid3">
        <div className="card" style={{ padding: 10, gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Fixas</span><span className="money strong small">{brl(soma('fixa'))}</span></div>
        <div className="card" style={{ padding: 10, gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Parcelas</span><span className="money strong small">{brl(soma('parcela'))}</span></div>
        <div className="card" style={{ padding: 10, gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Do dia a dia</span><span className="money strong small">{brl(soma('lancamento'))}</span></div>
      </div>

      <div className="card flush">
        {movs.length === 0 && <p className="empty">Nenhuma compra nesta fatura.</p>}
        {[...movs].sort((a, b) => b.valor - a.valor).map((m) => (
          <button key={m.key} className="item" onClick={() => openMov(m)}>
            <span className="dot" style={{ background: catColor(m.category) }} />
            <span className="col" style={{ flex: 1, gap: 0, minWidth: 0 }}>
              <span className="strong small">{m.descricao || m.category?.nome}{m.parcela ? ` · ${m.parcela}` : ''}</span>
              <span className="muted">{m.category?.nome} · {m.kind === 'fixa' ? 'fixa' : m.kind === 'parcela' ? 'parcela' : `${m.data.slice(8)}/${m.data.slice(5, 7)} · ${m.pessoa}`}</span>
            </span>
            <span className="money strong small">{brl(m.valor)}</span>
          </button>
        ))}
      </div>
      {futuras > 0 && <p className="muted" style={{ textAlign: 'center' }}>Parcelas deste cartão já agendadas para os próximos meses: <strong>{brl(futuras)}</strong></p>}
    </div>
  );
}
