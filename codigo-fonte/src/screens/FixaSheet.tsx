import { useState } from 'react';
import { useApp } from '../context';
import { brl, monthLabel } from '../lib/finance';
import type { Movimento } from '../lib/types';
import { Sheet, fmtValorInput, parseValor } from '../components/ui';

/** Ajusta o valor de uma conta fixa só no mês (ex.: conta de luz deste mês). */
export default function FixaSheet({ mov, onClose, onEditBill }: { mov: Movimento; onClose: () => void; onEditBill: () => void }) {
  const { d, store, run } = useApp();
  const bill = d.recurring.find((r) => r.id === mov.sourceId);
  const has = d.overrides.some((o) => o.recurring_id === mov.sourceId && o.mes === mov.mes);
  const [valor, setValor] = useState(fmtValorInput(mov.valor));
  if (!bill) return null;
  const v = parseValor(valor);

  return (
    <Sheet title={bill.nome} onClose={onClose} short>
      <span className="small" style={{ color: 'var(--ink-2)' }}>Conta fixa · valor padrão {brl(bill.valor)}. Mude abaixo só o valor de <strong>{monthLabel(mov.mes)}</strong>. Use 0 se não houve essa conta no mês.</span>
      <div className="field">
        <label htmlFor="vfixa">Valor em {monthLabel(mov.mes)}</label>
        <input id="vfixa" className="input money" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
      </div>
      <button className="btn" disabled={!(v >= 0)} onClick={async () => { if (await run(() => store.setOverride(bill.id, mov.mes, v), 'Valor do mês salvo')) onClose(); }}>Salvar valor do mês</button>
      {has && <button className="btn secondary" onClick={async () => { if (await run(() => store.setOverride(bill.id, mov.mes, null), 'Voltou ao valor padrão')) onClose(); }}>Voltar ao valor padrão</button>}
      <button className="link" onClick={onEditBill}>Editar a conta fixa (todos os meses)</button>
    </Sheet>
  );
}
