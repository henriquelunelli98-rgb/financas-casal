import { useState } from 'react';
import { useApp } from '../context';
import { mesReferencia, addMonths, brl, diffMonths, fixaNoMes, monthLabel, todayISO, totalFixasNoMes, totalMetas, uid, lookups, expandTransaction } from '../lib/finance';
import { GRUPOS } from '../lib/defaults';
import { CORES, FUNDOS, lerAparencia, salvarAparencia, type Aparencia } from '../lib/aparencia';
import type { Category, PaymentMethod, RecurringBill, Tipo } from '../lib/types';
import { FundoPreview, Icon, Logo, MODOS, Sheet, catColor, fmtValorInput, parseValor } from '../components/ui';
import { LocalStore, backupValido } from '../data/localStore';
import { aplicarAtualizacao, procurarAtualizacao, versaoAtual } from '../lib/atualizacao';

function BotaoAtualizar() {
  const [estado, setEstado] = useState<'' | 'procurando' | 'ok' | 'nova'>('');
  const versao = versaoAtual().replace(/^index-|\.js$/g, '');
  return (
    <div className="between" style={{ gap: 8 }}>
      <span className="muted">Versão {versao}{estado === 'ok' ? ' · é a mais recente' : ''}</span>
      <button className="btn" style={{ width: 'auto', padding: '8px 14px' }} disabled={estado === 'procurando'} onClick={async () => {
        if (estado === 'nova') return aplicarAtualizacao();
        setEstado('procurando');
        setEstado((await procurarAtualizacao()) ? 'nova' : 'ok');
      }}>{estado === 'procurando' ? 'Procurando…' : estado === 'nova' ? 'Atualizar agora' : 'Procurar atualização'}</button>
    </div>
  );
}

export function RecurringSheet({ bill, onClose }: { bill?: RecurringBill; onClose: () => void }) {
  const { d, store, run } = useApp();
  const despesas = d.categories.filter((c) => c.tipo === 'despesa');
  const [f, setF] = useState<RecurringBill>(bill ?? {
    id: uid(), nome: '', category_id: despesas[0]?.id ?? '', payment_method_id: null, pessoa: d.me, valor: 0, dia: null, inicio: mesReferencia(d.household.saldo_inicio), fim: null,
  });
  const [valor, setValor] = useState(bill ? fmtValorInput(bill.valor) : '');
  const set = (p: Partial<RecurringBill>) => setF({ ...f, ...p });
  const v = parseValor(valor);
  const hoje = mesReferencia(d.household.saldo_inicio);
  const [parcelas, setParcelas] = useState<number | null>(bill?.fim ? diffMonths(bill.inicio, bill.fim) + 1 : null);
  const fim = parcelas ? addMonths(f.inicio, parcelas - 1) : null;
  const ok = f.nome.trim() && f.category_id && v >= 0 && /^\d{4}-\d{2}$/.test(f.inicio);
  const situacao = fixaNoMes({ inicio: f.inicio, fim }, hoje);
  const totalCom = totalFixasNoMes({ recurring: [...d.recurring.filter((r) => r.id !== f.id), { ...f, valor: Number.isNaN(v) ? 0 : v, fim }], overrides: d.overrides }, hoje);

  return (
    <Sheet title={bill ? 'Conta fixa' : 'Nova conta fixa'} onClose={onClose}>
      <div className="field"><label htmlFor="rf-nome">Nome</label><input id="rf-nome" className="input" value={f.nome} placeholder="Ex.: Conta de luz" onChange={(e) => set({ nome: e.target.value })} /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="rf-valor">{parcelas ? 'Valor da parcela' : 'Valor por mês'}</label><input id="rf-valor" className="input money" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
        <div className="field"><label htmlFor="rf-dia">Dia de vencimento</label><input id="rf-dia" className="input" inputMode="numeric" value={f.dia ?? ''} onChange={(e) => set({ dia: Number(e.target.value.replace(/\D/g, '')) || null })} /></div>
      </div>
      <div className="field"><label htmlFor="rf-cat">Categoria</label>
        <select id="rf-cat" className="input" value={f.category_id} onChange={(e) => set({ category_id: e.target.value })}>
          {despesas.map((c) => <option key={c.id} value={c.id}>{c.grupo ? `${c.grupo} › ` : ''}{c.nome}</option>)}
        </select>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="rf-pm">Paga com</label>
          <select id="rf-pm" className="input" value={f.payment_method_id ?? ''} onChange={(e) => set({ payment_method_id: e.target.value || null })}>
            <option value="">—</option>
            {d.paymentMethods.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="rf-pessoa">Quem paga</label>
          <select id="rf-pessoa" className="input" value={f.pessoa} onChange={(e) => set({ pessoa: e.target.value })}>
            {d.members.map((m) => <option key={m.nome}>{m.nome}</option>)}
          </select>
        </div>
      </div>
      <div className="seg" role="group" aria-label="Repetição">
        <button aria-pressed={!parcelas} onClick={() => setParcelas(null)}>Todo mês (sem fim)</button>
        <button aria-pressed={Boolean(parcelas)} onClick={() => setParcelas(parcelas || 10)}>Parcelada</button>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="rf-ini">{parcelas ? '1ª parcela em' : 'Começa em'}</label><input id="rf-ini" type="month" className="input" value={f.inicio} onChange={(e) => e.target.value && set({ inicio: e.target.value })} /></div>
        {parcelas ? (
          <div className="field"><label htmlFor="rf-np">Nº de parcelas</label><input id="rf-np" className="input" inputMode="numeric" value={parcelas} onChange={(e) => setParcelas(Math.min(120, Number(e.target.value.replace(/\D/g, '')) || 1))} /></div>
        ) : <span />}
      </div>
      <span className="muted">
        {!parcelas ? 'Entra sozinha todo mês, sem data para acabar. Se o valor de um mês vier diferente, toque nela nos lançamentos e ajuste só aquele mês.'
          : situacao.ativa ? `Em ${monthLabel(hoje)} é a parcela ${situacao.parcela}/${parcelas}. Última em ${monthLabel(fim!)}; depois some sozinha.`
          : diffMonths(hoje, f.inicio) > 0 ? `Começa em ${monthLabel(f.inicio)} e termina em ${monthLabel(fim!)}.` : `Já terminou em ${monthLabel(fim!)}.`}
      </span>
      <div className="sum-bar" style={{ position: 'static' }}><div className="between small"><span>Contas fixas de {monthLabel(hoje)} com esta</span><span className="money strong">{brl(totalCom)}</span></div></div>
      <button className="btn" disabled={!ok} onClick={async () => { if (await run(() => store.saveRecurring({ ...f, nome: f.nome.trim(), valor: v, fim }), 'Conta fixa salva')) onClose(); }}>Salvar</button>
      {bill && <button className="btn danger" onClick={async () => { if (confirm(`Excluir "${bill.nome}" de todos os meses?`) && await run(() => store.deleteRecurring(bill.id), 'Conta fixa excluída')) onClose(); }}>Excluir conta fixa</button>}
    </Sheet>
  );
}

function PaymentSheet({ pm, onClose }: { pm?: PaymentMethod; onClose: () => void }) {
  const { d, store, run } = useApp();
  const [f, setF] = useState<PaymentMethod>(pm ?? { id: uid(), nome: '', tipo: 'credito', titular: d.me, fechamento: 10, vencimento: null, ordem: d.paymentMethods.length });
  const set = (p: Partial<PaymentMethod>) => setF({ ...f, ...p });
  const dia = (s: string) => { const n = Number(s.replace(/\D/g, '')); return n >= 1 && n <= 31 ? n : null; };
  return (
    <Sheet title={pm ? 'Forma de pagamento' : 'Novo cartão ou forma'} onClose={onClose}>
      <div className="field"><label htmlFor="pm-nome">Nome</label><input id="pm-nome" className="input" value={f.nome} placeholder="Ex.: Nubank" onChange={(e) => set({ nome: e.target.value })} /></div>
      <div className="seg" role="group" aria-label="Tipo">
        <button aria-pressed={f.tipo === 'credito'} onClick={() => set({ tipo: 'credito', fechamento: f.fechamento ?? 10 })}>Cartão de crédito</button>
        <button aria-pressed={f.tipo === 'avista'} onClick={() => set({ tipo: 'avista', fechamento: null, vencimento: null })}>À vista (Pix, débito)</button>
      </div>
      {f.tipo === 'credito' && (
        <>
          <div className="grid2">
            <div className="field"><label htmlFor="pm-fech">Fecha dia</label><input id="pm-fech" className="input" inputMode="numeric" value={f.fechamento ?? ''} onChange={(e) => set({ fechamento: dia(e.target.value) })} /></div>
            <div className="field"><label htmlFor="pm-venc">Vence dia</label><input id="pm-venc" className="input" inputMode="numeric" value={f.vencimento ?? ''} onChange={(e) => set({ vencimento: dia(e.target.value) })} /></div>
          </div>
          <div className="field"><label htmlFor="pm-tit">Titular</label>
            <select id="pm-tit" className="input" value={f.titular ?? ''} onChange={(e) => set({ titular: e.target.value || null })}>
              {d.members.map((m) => <option key={m.nome}>{m.nome}</option>)}
            </select>
          </div>
          <span className="muted">Compra antes do dia de fechamento entra na fatura do mês; no dia ou depois, na do mês seguinte.</span>
        </>
      )}
      <button className="btn" disabled={!f.nome.trim() || (f.tipo === 'credito' && !f.fechamento)} onClick={async () => { if (await run(() => store.savePaymentMethod({ ...f, nome: f.nome.trim() }), 'Salvo')) onClose(); }}>Salvar</button>
      {pm && <button className="btn danger" onClick={async () => { if (confirm(`Excluir "${pm.nome}"? Os lançamentos dela ficam sem forma de pagamento.`) && await run(() => store.deletePaymentMethod(pm.id), 'Excluído')) onClose(); }}>Excluir</button>}
    </Sheet>
  );
}

function CategorySheet({ cat, onClose }: { cat?: Category; onClose: () => void }) {
  const { d, store, run } = useApp();
  const [f, setF] = useState<Category>(cat ?? { id: uid(), nome: '', tipo: 'despesa', grupo: GRUPOS[0], meta: null, ordem: d.categories.length });
  const [meta, setMeta] = useState(cat?.meta ? fmtValorInput(cat.meta) : '');
  const set = (p: Partial<Category>) => setF({ ...f, ...p });
  const m = parseValor(meta);
  return (
    <Sheet title={cat ? 'Categoria' : 'Nova categoria'} onClose={onClose}>
      <div className="field"><label htmlFor="c-nome">Nome</label><input id="c-nome" className="input" value={f.nome} onChange={(e) => set({ nome: e.target.value })} /></div>
      <div className="seg" role="group" aria-label="Tipo">
        {(['despesa', 'receita', 'investimento'] as Tipo[]).map((t) => (
          <button key={t} aria-pressed={f.tipo === t} disabled={Boolean(cat)} onClick={() => set({ tipo: t, grupo: t === 'despesa' ? GRUPOS[0] : null })}>{{ despesa: 'Despesa', receita: 'Receita', investimento: 'Investimento' }[t]}</button>
        ))}
      </div>
      {f.tipo === 'despesa' && (
        <div className="field"><label htmlFor="c-grupo">Grupo</label>
          <select id="c-grupo" className="input" value={f.grupo ?? ''} onChange={(e) => set({ grupo: e.target.value })}>{GRUPOS.map((g) => <option key={g}>{g}</option>)}</select>
        </div>
      )}
      {f.tipo !== 'receita' && (
        <div className="field"><label htmlFor="c-meta">Meta mensal (deixe vazio para sem meta)</label><input id="c-meta" className="input money" inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} /></div>
      )}
      {f.tipo !== 'receita' && (() => {
        const t = totalMetas([...d.categories.filter((c) => c.id !== f.id), { tipo: f.tipo, meta: m > 0 ? m : null }]);
        return <div className="sum-bar" style={{ position: 'static' }}><div className="between small"><span>{f.tipo === 'despesa' ? 'Metas de gasto com esta' : 'Guardar por mês com esta'}</span><span className="money strong">{brl(f.tipo === 'despesa' ? t.gastos : t.guardar)}</span></div></div>;
      })()}
      <button className="btn" disabled={!f.nome.trim()} onClick={async () => { if (await run(() => store.saveCategory({ ...f, nome: f.nome.trim(), meta: m > 0 ? m : null }), 'Categoria salva')) onClose(); }}>Salvar</button>
      {cat && <button className="btn danger" onClick={async () => { if (confirm(`Excluir a categoria "${cat.nome}"?`) && await run(() => store.deleteCategory(cat.id), 'Categoria excluída')) onClose(); }}>Excluir categoria</button>}
    </Sheet>
  );
}

function baixarBackup(d: ReturnType<typeof useApp>['d']) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
  a.download = `financas-casal-backup-${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function AparenciaCard() {
  const [a, setA] = useState<Aparencia>(lerAparencia);
  const mudar = (p: Partial<Aparencia>) => { const n = { ...a, ...p }; setA(n); salvarAparencia(n); };
  return (
    <section className="card" style={{ gap: 12 }}>
      <h2>Aparência</h2>
      <div className="seg" role="group" aria-label="Modo de cor">
        {MODOS.map((m) => (
          <button key={m.id} aria-pressed={a.modo === m.id} onClick={() => mudar({ modo: m.id })}>
            <span className="row" style={{ justifyContent: 'center', gap: 5 }}><Icon name={m.icon} size={16} />{m.nome}</span>
          </button>
        ))}
      </div>
      <span className="muted">{a.modo === 'auto' ? 'Segue o modo claro/escuro do celular.' : a.modo === 'escuro' ? 'Fundo escuro, mais confortável à noite.' : 'Sempre claro.'}</span>
      <span className="label">Cor de destaque</span>
      <div className="grid3" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>
        {CORES.map((c) => (
          <button key={c.id} className="swatch" aria-pressed={a.cor === c.id} aria-label={c.nome} title={c.nome}
            style={{ background: `linear-gradient(135deg, ${c.swatch}, ${c.hero})` }} onClick={() => mudar({ cor: c.id })}>
            {a.cor === c.id && <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </button>
        ))}
      </div>
      <span className="muted">{CORES.find((c) => c.id === a.cor)?.nome}</span>
      <span className="label">Papel de parede</span>
      <div className="grid3" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {FUNDOS.map((f) => (
          <button key={f.id} className="fundo-opt" aria-pressed={a.fundo === f.id} onClick={() => mudar({ fundo: f.id })}>
            <FundoPreview fundo={f.id} /><span className="fundo-nome">{f.nome}</span>
          </button>
        ))}
      </div>
      <span className="muted">A aparência é de cada aparelho: cada um escolhe a sua.</span>
    </section>
  );
}

function exportCsv(d: ReturnType<typeof useApp>['d']) {
  const lk = lookups(d);
  const rows = [['Data', 'Quem lançou', 'Categoria', 'Grupo', 'Tipo', 'Descrição', 'Forma de pagamento', 'Valor', 'Parcela', 'Mês ref. (fatura)']];
  for (const t of [...d.transactions].sort((a, b) => a.data.localeCompare(b.data))) {
    for (const m of expandTransaction(t, lk)) {
      rows.push([m.data, m.pessoa, m.category?.nome ?? '', m.category?.grupo ?? '', m.tipo, m.descricao, m.pm?.nome ?? '', m.valor.toFixed(2).replace('.', ','), m.parcela ?? '', m.mes]);
    }
  }
  const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `lancamentos-casal-${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Ajustes({ onSignOut }: { onSignOut?: () => void }) {
  const { d, store, run, toast, go } = useApp();
  const [sheet, setSheet] = useState<null | { k: 'pm'; v?: PaymentMethod } | { k: 'fixa'; v?: RecurringBill } | { k: 'cat'; v?: Category }>(null);
  const [saldo, setSaldo] = useState(fmtValorInput(d.household.saldo_inicial));
  const demo = store instanceof LocalStore ? store : null;
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const catNome = new Map(d.categories.map((c) => [c.id, c]));

  return (
    <div className="screen">
      <div className="row" style={{ gap: 6 }}>
        <button className="icon-btn" aria-label="Voltar ao início" onClick={() => go('inicio')}><Icon name="left" /></button>
        <h1>Ajustes</h1>
      </div>
      <AparenciaCard />

      {demo && <div className="banner">Os dados ficam só neste aparelho. Façam backup de vez em quando (botão no fim da tela). Para os dois lançarem cada um no seu celular, liguem a nuvem (veja o guia no GitHub).</div>}

      <section className="card">
        <h2>{d.household.nome}</h2>
        <span className="small" style={{ color: 'var(--ink-2)' }}>{d.members.map((m) => m.nome).join(' e ')}{d.members.length < 2 ? ' · aguardando o cônjuge entrar' : ''}</span>
        {!demo && (
          <div className="between small">
            <span>Código de convite</span>
            <button className="chip strong" style={{ letterSpacing: 2 }} onClick={() => { navigator.clipboard?.writeText(d.household.invite_code); toast('Código copiado'); }}>{d.household.invite_code}</button>
          </div>
        )}
        <div className="grid2">
          <div className="field"><label htmlFor="saldo">Saldo inicial em conta</label><input id="saldo" className="input money" inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} onBlur={() => { const v = parseValor(saldo); if (!Number.isNaN(v) && v !== d.household.saldo_inicial) run(() => store.saveHousehold({ saldo_inicial: v }), 'Saldo inicial salvo'); }} /></div>
          <div className="field"><label htmlFor="saldo-ini">No início de</label><input id="saldo-ini" type="month" className="input" value={d.household.saldo_inicio} onChange={(e) => e.target.value && run(() => store.saveHousehold({ saldo_inicio: e.target.value }))} /></div>
        </div>
      </section>

      <section className="col" style={{ gap: 6 }}>
        <div className="between"><h2>Cartões e formas de pagamento</h2><button className="link" onClick={() => setSheet({ k: 'pm' })}>Adicionar</button></div>
        <div className="card flush">
          {d.paymentMethods.map((p) => (
            <button key={p.id} className="item" onClick={() => setSheet({ k: 'pm', v: p })}>
              <span className="col" style={{ flex: 1, gap: 0 }}><span className="strong small">{p.nome}</span><span className="muted">{p.tipo === 'credito' ? `Crédito · ${p.titular ?? ''} · fecha dia ${p.fechamento}${p.vencimento ? ` · vence dia ${p.vencimento}` : ''}` : 'À vista'}</span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="col" style={{ gap: 6 }}>
        <div className="between"><h2>Contas fixas</h2><button className="link" onClick={() => setSheet({ k: 'fixa' })}>Adicionar</button></div>
        {d.recurring.length > 0 && (() => {
          const hoje = mesReferencia(d.household.saldo_inicio);
          const total = totalFixasNoMes(d, hoje);
          const semFim = totalFixasNoMes({ recurring: d.recurring.filter((r) => !r.fim), overrides: d.overrides }, hoje);
          return (
            <div className="sum-bar" style={{ position: 'static' }}>
              <div className="between"><span className="small strong">Total em {monthLabel(hoje)}</span><span className="display money" style={{ fontSize: 18 }}>{brl(total)}</span></div>
              <span className="muted">{brl(semFim)} todo mês{total - semFim > 0.004 ? ` + ${brl(total - semFim)} em parcelas` : ''}.</span>
            </div>
          );
        })()}
        <div className="card flush">
          {d.recurring.length === 0 && <p className="empty">Nenhuma conta fixa.</p>}
          {d.recurring.map((r) => {
            const s = fixaNoMes(r, mesReferencia(d.household.saldo_inicio));
            const quando = !r.fim ? (s.ativa ? 'todo mês' : `todo mês, a partir de ${monthLabel(r.inicio, true).toLowerCase()}/${r.inicio.slice(2, 4)}`)
              : s.ativa ? `parcela ${s.parcela}/${s.total} · até ${monthLabel(r.fim, true).toLowerCase()}/${r.fim.slice(2, 4)}`
              : (s.parcela ?? 0) > (s.total ?? 0) ? `terminou em ${monthLabel(r.fim, true).toLowerCase()}/${r.fim.slice(2, 4)}` : `começa em ${monthLabel(r.inicio, true).toLowerCase()}/${r.inicio.slice(2, 4)}`;
            return (
              <button key={r.id} className="item" onClick={() => setSheet({ k: 'fixa', v: r })} style={{ opacity: s.ativa ? 1 : 0.55 }}>
                <span className="dot" style={{ background: catColor(catNome.get(r.category_id)) }} />
                <span className="col" style={{ flex: 1, gap: 0 }}><span className="strong small">{r.nome}</span><span className="muted">{catNome.get(r.category_id)?.nome} · {r.pessoa} · {quando}</span></span>
                <span className="money strong small">{brl(r.valor)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="col" style={{ gap: 6 }}>
        <div className="between"><h2>Categorias e metas</h2><button className="link" onClick={() => setSheet({ k: 'cat' })}>Adicionar</button></div>
        {(() => {
          const t = totalMetas(d.categories);
          return (
            <div className="sum-bar" style={{ position: 'static' }}>
              <div className="grid3">
                <span className="col" style={{ gap: 0 }}><span className="muted">Metas de gasto</span><span className="money strong small">{brl(t.gastos)}</span></span>
                <span className="col" style={{ gap: 0 }}><span className="muted">Guardar</span><span className="money strong small">{brl(t.guardar)}</span></span>
                <span className="col" style={{ gap: 0 }}><span className="muted">Total por mês</span><span className="money strong small" style={{ color: 'var(--accent-ink)' }}>{brl(t.gastos + t.guardar)}</span></span>
              </div>
            </div>
          );
        })()}
        {(['despesa', 'investimento', 'receita'] as Tipo[]).map((t) => (
          <div key={t} className="card flush">
            {d.categories.filter((c) => c.tipo === t).map((c) => (
              <button key={c.id} className="item" onClick={() => setSheet({ k: 'cat', v: c })}>
                <span className="dot" style={{ background: catColor(c) }} />
                <span className="col" style={{ flex: 1, gap: 0 }}><span className="strong small">{c.nome}</span><span className="muted">{c.grupo ?? { despesa: '', receita: 'Receita', investimento: 'Investimento' }[t]}</span></span>
                <span className="small money" style={{ color: 'var(--ink-2)' }}>{c.meta ? `meta ${brl(c.meta)}` : t === 'receita' ? '' : 'sem meta'}</span>
              </button>
            ))}
          </div>
        ))}
      </section>

      <section className="col" style={{ gap: 8 }}>
        <button className="btn secondary" onClick={() => exportCsv(d)}>Exportar lançamentos (CSV para Excel)</button>
        {demo && (
          <>
            <div className="card">
              <span className="small strong">Quem está usando este aparelho</span>
              <div className="grid2">{d.members.map((m) => <button key={m.nome} className="opt" aria-pressed={d.me === m.nome} onClick={() => demo.setMe(m.nome)}>{m.nome}</button>)}</div>
              <span className="muted">Aparece como "quem lançou" nos novos lançamentos.</span>
            </div>
            <div className="card">
              <span className="small strong">Backup</span>
              <span className="muted">Salva tudo num arquivo. Use para guardar uma cópia ou passar os dados para outro aparelho.</span>
              <div className="grid2">
                <button className="btn secondary" onClick={() => baixarBackup(d)}>Fazer backup</button>
                <label className="btn secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  Restaurar
                  <input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={async (e) => {
                    const file = e.target.files?.[0]; e.target.value = '';
                    if (!file) return;
                    try {
                      const data = JSON.parse(await file.text());
                      if (!backupValido(data)) throw new Error('Este arquivo não é um backup do app.');
                      if (!confirm('Substituir todos os dados deste aparelho pelos do backup?')) return;
                      await run(() => demo.replaceAll(data), 'Backup restaurado');
                      setBackupMsg(null);
                    } catch (x) { setBackupMsg((x as Error).message); }
                  }} />
                </label>
              </div>
              {backupMsg && <div className="banner" role="alert">{backupMsg}</div>}
            </div>
          </>
        )}
        <button className="btn danger" onClick={() => {
          const aviso = demo ? ' Dica: faça um backup antes.' : ' Isso vale para os dois.';
          if (confirm(`Recomeçar do zero? Apaga TODOS os lançamentos, cartões, contas fixas, categorias e metas e abre a configuração inicial de novo. Não dá para desfazer.${aviso}`)) {
            run(() => store.wipe(), 'Tudo apagado');
          }
        }}>Recomeçar do zero</button>
        {onSignOut && <button className="btn danger" onClick={onSignOut}>Sair da conta</button>}
      </section>

      <section className="card" style={{ gap: 8 }}>
        <div className="brand"><Logo size={40} /><span className="col" style={{ gap: 0 }}><span className="brand-name">Finanças do Casal</span><span className="muted">Um caixa só para os dois</span></span></div>
        <span className="small" style={{ color: 'var(--ink-2)', lineHeight: 1.5 }}>
          Controle financeiro do casal com renda unificada: lançamentos, faturas de cada cartão no mês certo, parcelamentos, contas fixas, metas e relatórios comparativos. Funciona sem internet depois de instalado.
        </span>
        <a className="link" href="https://github.com/henriquelunelli98-rgb/financas-casal" target="_blank" rel="noreferrer">Ver o projeto e o guia no GitHub</a>
        <BotaoAtualizar />
      </section>

      {sheet?.k === 'pm' && <PaymentSheet pm={sheet.v} onClose={() => setSheet(null)} />}
      {sheet?.k === 'fixa' && <RecurringSheet bill={sheet.v} onClose={() => setSheet(null)} />}
      {sheet?.k === 'cat' && <CategorySheet cat={sheet.v} onClose={() => setSheet(null)} />}
    </div>
  );
}
