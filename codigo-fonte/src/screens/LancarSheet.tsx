import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { brl, monthLabel, refMonth, splitInstallments, todayISO, uid, addMonths } from '../lib/finance';
import { GRUPOS } from '../lib/defaults';
import type { Tipo, Transaction } from '../lib/types';
import { Icon, Sheet, fmtValorInput, parseValor } from '../components/ui';

export default function LancarSheet({ initial, onClose }: { initial?: Transaction; onClose: () => void }) {
  const { d, store, run } = useApp();
  const catById = new Map(d.categories.map((c) => [c.id, c]));
  const [tipo, setTipo] = useState<Tipo>(initial ? catById.get(initial.category_id)?.tipo ?? 'despesa' : 'despesa');
  const [valor, setValor] = useState(initial ? fmtValorInput(initial.valor) : '');
  const [catId, setCatId] = useState(initial?.category_id ?? '');
  const [pmId, setPmId] = useState(initial?.payment_method_id ?? '');
  const [parcelas, setParcelas] = useState(initial?.parcelas ?? 1);
  const [data, setData] = useState(initial?.data ?? todayISO());
  const [descricao, setDescricao] = useState(initial?.descricao ?? '');
  const [pessoa, setPessoa] = useState(initial?.pessoa ?? d.me);
  const [verTodas, setVerTodas] = useState(false);
  const [saving, setSaving] = useState(false);

  const cats = d.categories.filter((c) => c.tipo === tipo);
  const pm = d.paymentMethods.find((p) => p.id === pmId);
  const v = parseValor(valor);
  const credito = pm?.tipo === 'credito';
  const n = credito ? parcelas : 1;
  const primeiro = data ? refMonth(data, pm) : null;

  const grupos = useMemo(() => {
    if (tipo !== 'despesa') return [{ nome: null as string | null, cats }];
    const out = GRUPOS.map((g) => ({ nome: g as string | null, cats: cats.filter((c) => c.grupo === g) }));
    const outros = cats.filter((c) => !c.grupo || !GRUPOS.includes(c.grupo));
    if (outros.length) out.push({ nome: 'Outras', cats: outros });
    return out.filter((g) => g.cats.length);
  }, [tipo, cats]);
  const MAIS_USADAS = 8;
  const flat = grupos.flatMap((g) => g.cats);
  const showGrouped = verTodas || tipo !== 'despesa';

  const valido = v > 0 && catId && data && pessoa && catById.get(catId)?.tipo === tipo;

  async function salvar() {
    if (!valido) return;
    setSaving(true);
    const t: Transaction = {
      id: initial?.id ?? uid(), data, valor: v, category_id: catId, payment_method_id: pmId || null,
      descricao: descricao.trim(), pessoa, parcelas: n,
    };
    const ok = await run(() => store.saveTransaction(t), initial ? 'Lançamento atualizado' : 'Lançado!');
    setSaving(false);
    if (ok) onClose();
  }

  async function excluir() {
    if (!initial || !confirm('Excluir este lançamento' + (initial.parcelas > 1 ? ' e todas as parcelas' : '') + '?')) return;
    if (await run(() => store.deleteTransaction(initial.id), 'Lançamento excluído')) onClose();
  }

  return (
    <Sheet title={initial ? 'Editar lançamento' : 'Novo lançamento'} onClose={onClose}
      right={initial ? <button className="icon-btn" style={{ border: 'none' }} aria-label="Excluir" onClick={excluir}><Icon name="trash" color="var(--danger)" /></button> : undefined}>
      <div className="seg" role="group" aria-label="Tipo">
        {(['despesa', 'receita', 'investimento'] as Tipo[]).map((t) => (
          <button key={t} aria-pressed={tipo === t} onClick={() => { setTipo(t); setCatId(''); if (t !== 'despesa' && pm?.tipo === 'credito') setPmId(''); }}>{{ despesa: 'Despesa', receita: 'Receita', investimento: 'Investimento' }[t]}</button>
        ))}
      </div>

      <div className="col" style={{ alignItems: 'center', gap: 0 }}>
        <label htmlFor="valor" className="label">Valor{n > 1 ? ' total da compra' : ''}</label>
        <input id="valor" className="big-input money" inputMode="decimal" placeholder="R$ 0,00" value={valor} autoFocus={!initial}
          onChange={(e) => setValor(e.target.value)} onBlur={() => { if (v > 0) setValor(fmtValorInput(v)); }} />
      </div>

      <div className="col" style={{ gap: 8 }}>
        <span className="label">Categoria</span>
        {showGrouped ? grupos.map((g) => (
          <div key={g.nome ?? 'x'} className="col" style={{ gap: 6 }}>
            {g.nome && <span className="muted">{g.nome}</span>}
            <div className="chips">{g.cats.map((c) => <button key={c.id} className="chip" aria-pressed={catId === c.id} onClick={() => setCatId(c.id)}>{c.nome}</button>)}</div>
          </div>
        )) : (
          <div className="chips">
            {[...flat.slice(0, MAIS_USADAS), ...(catId && !flat.slice(0, MAIS_USADAS).some((c) => c.id === catId) ? flat.filter((c) => c.id === catId) : [])].map((c) => (
              <button key={c.id} className="chip" aria-pressed={catId === c.id} onClick={() => setCatId(c.id)}>{c.nome}</button>
            ))}
            <button className="chip" onClick={() => setVerTodas(true)}>Ver todas ({flat.length})</button>
          </div>
        )}
      </div>

      <div className="col" style={{ gap: 8 }}>
        <span className="label">{tipo === 'receita' ? 'Recebido em' : 'Pagou com'}</span>
        <div className="grid2">
          {d.paymentMethods.filter((p) => tipo === 'despesa' || p.tipo === 'avista').map((p) => (
            <button key={p.id} className="opt" aria-pressed={pmId === p.id} onClick={() => setPmId(pmId === p.id ? '' : p.id)}>{p.nome}</button>
          ))}
        </div>
      </div>

      {credito && tipo === 'despesa' && (
        <div className="card" style={{ background: 'var(--bg)', border: 'none', gap: 8 }}>
          <div className="between">
            <label htmlFor="parcelas" className="small strong">Parcelas</label>
            <div className="row">
              <button className="icon-btn" aria-label="Menos parcelas" onClick={() => setParcelas(Math.max(1, parcelas - 1))}>−</button>
              <input id="parcelas" className="input" style={{ width: 56, textAlign: 'center' }} inputMode="numeric" value={parcelas}
                onChange={(e) => setParcelas(Math.min(48, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))} />
              <button className="icon-btn" aria-label="Mais parcelas" onClick={() => setParcelas(Math.min(48, parcelas + 1))}>+</button>
            </div>
          </div>
          {primeiro && v > 0 && (
            <span className="small" style={{ color: 'var(--ink-2)' }}>
              {n > 1 ? <>{n}x de <strong>{brl(splitInstallments(v, n)[1])}</strong> · 1ª na fatura de {monthLabel(primeiro)} · última em {monthLabel(addMonths(primeiro, n - 1))}</>
                : <>Entra na fatura de <strong>{monthLabel(primeiro)}</strong></>}
            </span>
          )}
        </div>
      )}

      <div className="grid2">
        <div className="field"><label htmlFor="data">Data{credito ? ' da compra' : ''}</label><input id="data" type="date" className="input" value={data} onChange={(e) => setData(e.target.value)} /></div>
        <div className="field"><label htmlFor="desc">Descrição</label><input id="desc" className="input" value={descricao} placeholder="opcional" onChange={(e) => setDescricao(e.target.value)} /></div>
      </div>

      <div className="col" style={{ gap: 8 }}>
        <span className="label">Quem lançou</span>
        <div className="grid2">
          {d.members.map((m) => <button key={m.nome} className="opt" aria-pressed={pessoa === m.nome} onClick={() => setPessoa(m.nome)}>{m.nome}</button>)}
        </div>
      </div>

      <button className="btn" disabled={!valido || saving} onClick={salvar}>{saving ? 'Salvando…' : 'Salvar'}</button>
      {!valido && v > 0 && !catId && <span className="muted" style={{ textAlign: 'center' }}>Escolha a categoria para salvar.</span>}
    </Sheet>
  );
}
