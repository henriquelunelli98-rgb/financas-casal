import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { brl, lookups, movimentosDoMes, monthLabel, addMonths, expandTransaction, diffMonths } from '../lib/finance';
import type { PaymentMethod } from '../lib/types';
import { Icon, catColor, HeroArt } from '../components/ui';

/** Nome do cartão; se dois cartões têm o mesmo nome, acrescenta o titular ("Nubank · Samara"). */
function nomeCartao(c: PaymentMethod | undefined, todos: PaymentMethod[]): string {
  if (!c) return '';
  const repetido = todos.filter((o) => o.nome.trim().toLowerCase() === c.nome.trim().toLowerCase()).length > 1;
  return repetido && c.titular ? `${c.nome} · ${c.titular}` : c.nome;
}

const CORES_CARTAO = ['var(--accent)', '#8b74ff', '#e08a00', '#e0457b', '#0ea5e9', '#65a30d'];

export default function Faturas() {
  const { d, ym, setYm, openMov } = useApp();
  const cartoes = d.paymentMethods.filter((p) => p.tipo === 'credito');
  const [filtro, setFiltro] = useState<string | null>(null);
  const lk = useMemo(() => lookups(d), [d]);
  const todas = useMemo(
    () => movimentosDoMes(d, ym, lk).filter((m) => m.tipo === 'despesa' && m.pm?.tipo === 'credito'),
    [d, ym, lk],
  );

  if (cartoes.length === 0) {
    return <div className="screen"><h1>Faturas</h1><p className="empty">Nenhum cartão de crédito cadastrado. Cadastre em Ajustes.</p></div>;
  }

  const corDe = (id?: string) => CORES_CARTAO[Math.max(0, cartoes.findIndex((c) => c.id === id)) % CORES_CARTAO.length];
  const totalCartao = (id: string) => todas.filter((m) => m.pm?.id === id).reduce((a, m) => a + m.valor, 0);
  const total = todas.reduce((a, m) => a + m.valor, 0);
  const movs = filtro ? todas.filter((m) => m.pm?.id === filtro) : todas;
  const soma = (k: string) => movs.filter((m) => m.kind === k).reduce((a, m) => a + m.valor, 0);
  const ids = new Set(filtro ? [filtro] : cartoes.map((c) => c.id));

  // Parcelas que ainda vão cair depois deste mês, nos cartões em vista.
  let futuras = 0;
  for (const t of d.transactions) {
    if (!t.payment_method_id || !ids.has(t.payment_method_id) || t.parcelas <= 1) continue;
    for (const m of expandTransaction(t, lk)) if (diffMonths(ym, m.mes) > 0) futuras += m.valor;
  }
  for (const r of d.recurring) {
    if (!r.payment_method_id || !ids.has(r.payment_method_id) || !r.fim) continue;
    const restantes = diffMonths(diffMonths(r.inicio, ym) >= 0 ? ym : addMonths(r.inicio, -1), r.fim);
    if (restantes > 0) futuras += restantes * r.valor;
  }

  return (
    <div className="screen">
      <h1>Faturas</h1>

      <section className="hero" aria-label="Faturas do mês">
        <HeroArt />
        <div className="between">
          <button className="icon-btn" style={{ background: 'rgba(255,255,255,.14)', border: 'none' }} aria-label="Mês anterior" onClick={() => setYm(addMonths(ym, -1))}><Icon name="left" color="#fff" /></button>
          <span className="small strong">Faturas de {monthLabel(ym)}</span>
          <button className="icon-btn" style={{ background: 'rgba(255,255,255,.14)', border: 'none' }} aria-label="Próximo mês" onClick={() => setYm(addMonths(ym, 1))}><Icon name="right" color="#fff" /></button>
        </div>
        <span className="display money" style={{ fontSize: 36, textAlign: 'center' }}>{brl(total)}</span>
        <span className="small" style={{ color: 'var(--hero-ink-2)', textAlign: 'center' }}>
          {cartoes.length === 1 ? 'Total do cartão de crédito' : `Todos os cartões de crédito · ${cartoes.length} faturas`}
        </span>
      </section>

      <div className="fat-cartoes" role="group" aria-label="Total por cartão (toque para filtrar)">
        {cartoes.map((c) => {
          const ativo = filtro === c.id;
          return (
            <button key={c.id} className={`card fat-cartao${ativo ? ' ativo' : ''}`} aria-pressed={ativo}
              onClick={() => setFiltro(ativo ? null : c.id)} style={{ borderLeftColor: corDe(c.id) }}>
              <span className="strong small">{nomeCartao(c, cartoes)}</span>
              <span className="money strong">{brl(totalCartao(c.id))}</span>
              <span className="muted" style={{ fontSize: 11 }}>
                {c.fechamento ? `fecha dia ${c.fechamento}` : 'sem fechamento'}{c.vencimento ? ` · vence ${c.vencimento}` : ''}
              </span>
            </button>
          );
        })}
      </div>
      {filtro
        ? <button className="link" style={{ alignSelf: 'center' }} onClick={() => setFiltro(null)}>Mostrar todos os cartões</button>
        : cartoes.length > 1 && <p className="muted" style={{ textAlign: 'center', fontSize: 11, margin: '-4px 0 0' }}>Toque num cartão para ver só as compras dele.</p>}

      <div className="grid3">
        <div className="card" style={{ padding: 10, gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Fixas</span><span className="money strong small">{brl(soma('fixa'))}</span></div>
        <div className="card" style={{ padding: 10, gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Parcelas</span><span className="money strong small">{brl(soma('parcela'))}</span></div>
        <div className="card" style={{ padding: 10, gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>Do dia a dia</span><span className="money strong small">{brl(soma('lancamento'))}</span></div>
      </div>

      <div className="card flush">
        {movs.length === 0 && <p className="empty">Nenhuma compra {filtro ? 'neste cartão' : 'nos cartões'} neste mês.</p>}
        {[...movs].sort((a, b) => b.valor - a.valor).map((m) => (
          <button key={m.key} className="item" onClick={() => openMov(m)}>
            <span className="dot" style={{ background: catColor(m.category) }} />
            <span className="col" style={{ flex: 1, gap: 3, minWidth: 0 }}>
              <span className="strong small">{m.descricao || m.category?.nome}{m.parcela ? ` · ${m.parcela}` : ''}</span>
              <span className="muted">{m.category?.nome} · {m.kind === 'fixa' ? 'conta fixa' : m.kind === 'parcela' ? `parcela · compra em ${m.data.slice(8)}/${m.data.slice(5, 7)}` : `${m.data.slice(8)}/${m.data.slice(5, 7)}`}</span>
              <span className="fat-tags">
                <span className="fat-tag" style={{ color: corDe(m.pm?.id) }}><Icon name="card" size={12} /> {nomeCartao(m.pm, cartoes)}</span>
                <span className="fat-tag"><Icon name="users" size={12} /> {m.kind === 'fixa' ? 'paga' : 'lançou'}: {m.pessoa}</span>
              </span>
            </span>
            <span className="money strong small">{brl(m.valor)}</span>
          </button>
        ))}
      </div>
      {futuras > 0 && <p className="muted" style={{ textAlign: 'center' }}>Parcelas {filtro ? 'deste cartão' : 'nos cartões'} já agendadas para os próximos meses: <strong>{brl(futuras)}</strong></p>}
    </div>
  );
}
