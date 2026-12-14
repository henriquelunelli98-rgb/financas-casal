import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { brl, movimentosDoMes, resumo } from '../lib/finance';
import type { Tipo } from '../lib/types';
import { Avatar, MonthNav, catColor } from '../components/ui';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export default function Lancamentos() {
  const { d, ym, setYm, openMov } = useApp();
  const [tipo, setTipo] = useState<Tipo | 'todos'>('todos');
  const [pessoa, setPessoa] = useState<string>('todos');
  const all = useMemo(() => movimentosDoMes(d, ym), [d, ym]);
  const movs = all.filter((m) => (tipo === 'todos' || m.tipo === tipo) && (pessoa === 'todos' || m.pessoa === pessoa));
  const r = resumo(movs);

  const byDay = new Map<string, typeof movs>();
  for (const m of movs) {
    const k = m.kind === 'parcela' ? 'parcelas' : m.data;
    byDay.set(k, [...(byDay.get(k) ?? []), m]);
  }
  const days = [...byDay.keys()].filter((k) => k !== 'parcelas').sort().reverse();
  if (byDay.has('parcelas')) days.push('parcelas');

  return (
    <div className="screen">
      <MonthNav ym={ym} setYm={setYm} title="Lançamentos" />
      <div className="seg" role="group" aria-label="Tipo">
        {(['todos', 'despesa', 'receita', 'investimento'] as const).map((t) => (
          <button key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>{{ todos: 'Todos', despesa: 'Despesas', receita: 'Receitas', investimento: 'Invest.' }[t]}</button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Pessoa">
        {['todos', ...d.members.map((m) => m.nome)].map((p) => (
          <button key={p} className="chip" aria-pressed={pessoa === p} onClick={() => setPessoa(p)}>{p === 'todos' ? 'Os dois' : p}</button>
        ))}
      </div>
      <div className="between small"><span className="muted">{movs.length} itens</span><span className="strong money">{tipo === 'todos' ? `Saldo ${brl(r.saldo)}` : brl(r.receitas + r.despesas + r.investimentos)}</span></div>

      {days.length === 0 && <p className="empty">Nenhum lançamento neste filtro.</p>}
      {days.map((day) => (
        <section key={day} className="col" style={{ gap: 4 }}>
          <span className="label">{day === 'parcelas' ? 'Parcelas que caem neste mês' : `${day.slice(8)}/${day.slice(5, 7)} · ${DIAS[new Date(day + 'T12:00').getDay()]}`}</span>
          <div className="card flush">
            {byDay.get(day)!.map((m) => (
              <button key={m.key} className="item" onClick={() => openMov(m)}>
                <Avatar nome={m.pessoa} members={d.members} />
                <span className="col" style={{ flex: 1, gap: 0, minWidth: 0 }}>
                  <span className="strong small">{m.descricao || m.category?.nome}</span>
                  <span className="muted"><span className="dot" style={{ display: 'inline-block', width: 8, height: 8, background: catColor(m.category), marginRight: 5 }} />{m.category?.nome}{m.pm ? ` · ${m.pm.nome}` : ''}{m.kind === 'fixa' ? ' · fixa' : ''}{m.parcela ? ` · parcela ${m.parcela}` : ''}</span>
                </span>
                <span className="money strong small" style={{ color: m.tipo === 'receita' ? 'var(--good)' : undefined }}>{m.tipo === 'receita' ? '+' : ''}{brl(m.valor)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
