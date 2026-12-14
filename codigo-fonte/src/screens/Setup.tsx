import { useState } from 'react';
import { defaultCategories, GRUPOS } from '../lib/defaults';
import { addMonths, brl, intervaloParcelas, monthLabel, uid } from '../lib/finance';
import { ATALHOS_AVISTA, ATALHOS_CARTAO, ATALHOS_FIXAS, validarCartoes, validarFixas, type SetupCartao, type SetupFixa, type SetupResult } from '../lib/setup';
import { Icon, Logo, ModoRapido, fmtValorInput, parseValor } from '../components/ui';

const CATS = defaultCategories(uid);
const DESPESAS = CATS.filter((c) => c.tipo === 'despesa');
const INVEST = CATS.filter((c) => c.tipo === 'investimento');
const PASSOS = ['Vocês', 'Cartões', 'Saldo', 'Contas fixas', 'Metas', 'Pronto'];

const dia = (s: string) => { const n = Number(s.replace(/\D/g, '')); return n >= 1 && n <= 31 ? n : null; };

/** Campo de dinheiro que guarda o texto digitado e devolve o número. */
function Valor({ id, value, onChange, placeholder = '0,00' }: { id: string; value: number; onChange: (n: number) => void; placeholder?: string }) {
  const [txt, setTxt] = useState(value ? fmtValorInput(value) : '');
  return (
    <input id={id} className="input money" inputMode="decimal" placeholder={placeholder} value={txt}
      onChange={(e) => { setTxt(e.target.value); const n = parseValor(e.target.value); onChange(Number.isNaN(n) ? 0 : n); }}
      onBlur={() => { const n = parseValor(txt); setTxt(Number.isNaN(n) || !n ? '' : fmtValorInput(n)); }} />
  );
}

const somaMetas = (r: SetupResult, cats: { nome: string }[]) => cats.reduce((s, c) => s + (r.metas[c.nome] > 0 ? r.metas[c.nome] : 0), 0);
/** Total das contas fixas no mês em que o controle começa (parceladas só se ainda estiverem correndo). */
const totalFixasSetup = (r: SetupResult) => r.fixas.reduce((s, f) => s + (f.parcelas && (f.parcelaAtual ?? 1) > f.parcelas ? 0 : f.valor || 0), 0);

/** Total sempre à vista enquanto preenche as contas fixas. */
function ResumoFixas({ r }: { r: SetupResult }) {
  const semFim = r.fixas.filter((f) => !f.parcelas).reduce((s, f) => s + (f.valor || 0), 0);
  const parc = r.fixas.filter((f) => f.parcelas);
  return (
    <div className="sum-bar" role="status" aria-live="polite">
      <div className="between"><span className="small strong">Total das contas fixas</span><span className="display money" style={{ fontSize: 20 }}>{brl(totalFixasSetup(r))}</span></div>
      <span className="muted">
        Em {monthLabel(r.saldoInicio)}: {brl(semFim)} todo mês{parc.length ? ` + ${brl(totalFixasSetup(r) - semFim)} em ${parc.length} parcelada${parc.length > 1 ? 's' : ''}` : ''}.
        {parc.length > 0 && ` Em ${monthLabel(addMonths(r.saldoInicio, 1), true).toLowerCase()} pode mudar conforme as parcelas acabam.`}
      </span>
    </div>
  );
}

/** Total sempre à vista enquanto preenche as metas. */
function ResumoMetas({ r }: { r: SetupResult }) {
  const gastos = somaMetas(r, DESPESAS); const guardar = somaMetas(r, INVEST); const fixas = totalFixasSetup(r);
  return (
    <div className="sum-bar" role="status" aria-live="polite">
      <div className="grid3">
        <span className="col" style={{ gap: 0 }}><span className="muted">Gastos</span><span className="money strong small">{brl(gastos)}</span></span>
        <span className="col" style={{ gap: 0 }}><span className="muted">Guardar</span><span className="money strong small">{brl(guardar)}</span></span>
        <span className="col" style={{ gap: 0 }}><span className="muted">Total por mês</span><span className="money strong small" style={{ color: 'var(--accent-ink)' }}>{brl(gastos + guardar)}</span></span>
      </div>
      {fixas > 0 && <span className="muted">As contas fixas já somam {brl(fixas)}: elas contam dentro das metas das categorias delas.</span>}
    </div>
  );
}

export default function Setup({ inicial, nomeFixo, onDone, onCancel }: {
  inicial: SetupResult;
  /** Na nuvem o nome de quem está logado já vem da conta. */
  nomeFixo?: boolean;
  onDone: (r: SetupResult) => Promise<void>;
  onCancel?: () => void;
}) {
  const [passo, setPasso] = useState(-1);
  const [r, setR] = useState<SetupResult>(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<SetupResult>) => { setR({ ...r, ...p }); setErro(null); };
  const pessoas = [r.meuNome.trim(), r.outroNome.trim()].filter(Boolean);

  const setCartao = (i: number, p: Partial<SetupCartao>) => set({ cartoes: r.cartoes.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const addCartao = (nome: string, tipo: SetupCartao['tipo'] = 'credito') => set({ cartoes: [...r.cartoes.filter((c) => c.tipo === 'credito'), { k: uid(), nome, tipo, titular: r.meuNome.trim() || null, fechamento: null, vencimento: null }, ...r.cartoes.filter((c) => c.tipo !== 'credito')] });
  const setFixa = (i: number, p: Partial<SetupFixa>) => set({ fixas: r.fixas.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  const addFixa = (nome: string, categoria: string) => set({ fixas: [...r.fixas, { k: uid(), nome, categoria, forma: r.cartoes.find((c) => c.tipo === 'avista')?.nome ?? r.cartoes[0]?.nome ?? null, pessoa: r.meuNome.trim(), valor: 0, dia: null }] });

  function validar(): string | null {
    if (passo === 0) {
      if (!r.meuNome.trim() || !r.outroNome.trim()) return 'Informe os dois nomes.';
      if (r.meuNome.trim().toLowerCase() === r.outroNome.trim().toLowerCase()) return 'Os nomes precisam ser diferentes.';
    }
    if (passo === 1) return validarCartoes(r.cartoes);
    if (passo === 3) return validarFixas(r.fixas);
    return null;
  }

  async function avancar() {
    const e = validar();
    if (e) { setErro(e); return; }
    if (passo < PASSOS.length - 1) { setPasso(passo + 1); window.scrollTo(0, 0); return; }
    setBusy(true);
    try { await onDone({ ...r, meuNome: r.meuNome.trim(), outroNome: r.outroNome.trim() }); } catch (x) { setErro((x as Error).message); setBusy(false); }
  }

  if (passo === -1) {
    const destaques: [string, string, string][] = [
      ['card', 'Cada compra na fatura certa', 'O dia de fechamento de cada cartão decide em que mês o gasto pesa.'],
      ['list', 'Parcelas e contas fixas sozinhas', 'Lançou o parcelado uma vez: as parcelas aparecem em cada fatura.'],
      ['target', 'Metas que avisam antes', 'Limite por categoria, com alerta aos 80% e quando estourar.'],
      ['chart', 'Relatórios lado a lado', 'Compare meses, veja a evolução e o que mais subiu ou caiu.'],
    ];
    return (
      <div className="splash">
        <div className="between">
          <div className="brand"><Logo size={44} /><span className="brand-name">Finanças<br />do Casal</span></div>
          <ModoRapido />
        </div>
        <div className="col" style={{ gap: 10 }}>
          <h1>Um caixa só<br />para os dois.</h1>
          <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 16, lineHeight: 1.5 }}>
            O controle financeiro do casal: tudo o que entra, sai e é guardado, num lugar só, com as faturas de cada cartão no mês certo.
          </p>
        </div>
        <section className="card" style={{ gap: 14 }}>
          {destaques.map(([ico, t, d]) => (
            <div key={t} className="feature">
              <span className="ico"><Icon name={ico} size={19} /></span>
              <span className="col" style={{ gap: 1 }}><span className="strong small">{t}</span><span className="muted">{d}</span></span>
            </div>
          ))}
        </section>
        <span className="muted">Começa vazio: em 5 passos vocês informam nomes, cartões, saldo, contas fixas e metas. O que não souber, dá para pular e ajustar depois.</span>
        <button className="btn" onClick={() => setPasso(0)}>Começar a configuração</button>
        {onCancel && <button className="link" onClick={onCancel}>Cancelar</button>}
      </div>
    );
  }

  return (
    <div className="app">
      <div className="screen" style={{ paddingBottom: 130 }}>
        <div className="col" style={{ gap: 8 }}>
          <span className="muted">Passo {passo + 1} de {PASSOS.length} · {PASSOS[passo]}</span>
          <div className="bar" style={{ height: 6 }}><div style={{ width: `${((passo + 1) / PASSOS.length) * 100}%`, background: 'var(--accent)' }} /></div>
        </div>

        {passo === 0 && (
          <>
            <h1>Quem vai usar</h1>
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)' }}>A renda é do casal. Os nomes servem só para registrar quem lançou cada item.</p>
            <div className="field"><label htmlFor="su-meu">Seu nome</label><input id="su-meu" className="input" autoComplete="given-name" disabled={nomeFixo} value={r.meuNome} onChange={(e) => set({ meuNome: e.target.value })} /></div>
            <div className="field"><label htmlFor="su-outro">Nome do cônjuge</label><input id="su-outro" className="input" value={r.outroNome} onChange={(e) => set({ outroNome: e.target.value })} /></div>
          </>
        )}

        {passo === 1 && (
          <>
            <h1>Cartões e formas de pagamento</h1>
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)' }}>
              Para cada cartão de crédito, informe o dia de <b>fechamento</b>: compra antes desse dia entra na fatura do mês; no dia ou depois, na do mês seguinte.
            </p>
            <div className="chips" aria-label="Adicionar cartão">
              {ATALHOS_CARTAO.map((n) => <button key={n} className="chip" onClick={() => addCartao(n)}>+ {n}</button>)}
              <button className="chip" onClick={() => addCartao('')}>+ Outro cartão</button>
            </div>
            <div className="chips" aria-label="Adicionar forma à vista">
              {ATALHOS_AVISTA.filter((n) => !r.cartoes.some((c) => c.nome === n)).map((n) => <button key={n} className="chip" onClick={() => set({ cartoes: [...r.cartoes, { k: uid(), nome: n, tipo: 'avista', titular: null, fechamento: null, vencimento: null }] })}>+ {n}</button>)}
            </div>
            {r.cartoes.length === 0 && <p className="empty">Toque nos atalhos acima para adicionar os cartões e as formas de pagamento que vocês usam.</p>}
            {r.cartoes.map((c, i) => (
              <div key={c.k ?? `c${i}`} className="card" style={{ gap: 8 }}>
                <div className="row">
                  <input className="input" aria-label="Nome do cartão" placeholder="Ex.: Nubank" value={c.nome} onChange={(e) => setCartao(i, { nome: e.target.value })} />
                  <button className="icon-btn" aria-label={`Remover ${c.nome || 'cartão'}`} onClick={() => set({ cartoes: r.cartoes.filter((_, j) => j !== i) })}><Icon name="trash" size={18} /></button>
                </div>
                <div className="seg" role="group" aria-label="Tipo">
                  <button aria-pressed={c.tipo === 'credito'} onClick={() => setCartao(i, { tipo: 'credito' })}>Crédito</button>
                  <button aria-pressed={c.tipo === 'avista'} onClick={() => setCartao(i, { tipo: 'avista', fechamento: null, vencimento: null })}>À vista</button>
                </div>
                {c.tipo === 'credito' && (
                  <div className="grid3">
                    <div className="field"><label htmlFor={`fe${i}`}>Fecha dia</label><input id={`fe${i}`} className="input" inputMode="numeric" value={c.fechamento ?? ''} onChange={(e) => setCartao(i, { fechamento: dia(e.target.value) })} /></div>
                    <div className="field"><label htmlFor={`ve${i}`}>Vence dia</label><input id={`ve${i}`} className="input" inputMode="numeric" placeholder="opcional" value={c.vencimento ?? ''} onChange={(e) => setCartao(i, { vencimento: dia(e.target.value) })} /></div>
                    <div className="field"><label htmlFor={`ti${i}`}>Titular</label>
                      <select id={`ti${i}`} className="input" value={c.titular ?? ''} onChange={(e) => setCartao(i, { titular: e.target.value || null })}>
                        {pessoas.map((p) => <option key={p}>{p}</option>)}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </>
        )}

        {passo === 2 && (
          <>
            <h1>Saldo de hoje</h1>
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)' }}>Quanto o casal tem em conta (somando as contas correntes). Serve para o app mostrar o saldo acumulado mês a mês. Pode deixar zero.</p>
            <div className="field"><label htmlFor="su-saldo">Saldo em conta</label><Valor id="su-saldo" value={r.saldoInicial} onChange={(n) => set({ saldoInicial: n })} /></div>
            <div className="field"><label htmlFor="su-ini">Começar o controle em</label><input id="su-ini" type="month" className="input" value={r.saldoInicio} onChange={(e) => e.target.value && set({ saldoInicio: e.target.value })} /></div>
            <span className="muted">O saldo vale a partir de {monthLabel(r.saldoInicio)}; as contas fixas também começam nesse mês.</span>
          </>
        )}

        {passo === 3 && (
          <>
            <h1>Contas fixas</h1>
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)' }}>Contas que se repetem todo mês. Entram sozinhas em cada mês; quando o valor mudar (a luz, por exemplo), é só ajustar aquele mês. Pode pular e cadastrar depois.</p>
            <div className="chips" aria-label="Adicionar conta fixa">
              {ATALHOS_FIXAS.filter(([n]) => !r.fixas.some((f) => f.nome === n)).map(([n, c]) => <button key={n} className="chip" onClick={() => addFixa(n, c)}>+ {n}</button>)}
              <button className="chip" onClick={() => addFixa('', 'Outros')}>+ Outra</button>
            </div>
            <ResumoFixas r={r} />
            {r.fixas.length === 0 && <p className="empty">Nenhuma conta fixa ainda.</p>}
            {r.fixas.map((f, i) => (
              <div key={f.k ?? `f${i}`} className="card" style={{ gap: 8 }}>
                <div className="row">
                  <input className="input" aria-label="Nome da conta" placeholder="Nome da conta" value={f.nome} onChange={(e) => setFixa(i, { nome: e.target.value })} />
                  <button className="icon-btn" aria-label={`Remover ${f.nome || 'conta'}`} onClick={() => set({ fixas: r.fixas.filter((_, j) => j !== i) })}><Icon name="trash" size={18} /></button>
                </div>
                <div className="grid2">
                  <div className="field"><label htmlFor={`fv${i}`}>{f.parcelas ? 'Valor da parcela' : 'Valor por mês'}</label><Valor id={`fv${i}`} value={f.valor} onChange={(n) => setFixa(i, { valor: n })} /></div>
                  <div className="field"><label htmlFor={`fd${i}`}>Dia do vencimento</label><input id={`fd${i}`} className="input" inputMode="numeric" placeholder="opcional" value={f.dia ?? ''} onChange={(e) => setFixa(i, { dia: dia(e.target.value) })} /></div>
                </div>
                <div className="seg" role="group" aria-label="Repetição">
                  <button aria-pressed={!f.parcelas} onClick={() => setFixa(i, { parcelas: null })}>Todo mês (sem fim)</button>
                  <button aria-pressed={Boolean(f.parcelas)} onClick={() => setFixa(i, { parcelas: f.parcelas || 10, parcelaAtual: f.parcelaAtual || 1 })}>Parcelada</button>
                </div>
                {f.parcelas ? (
                  <>
                    <div className="grid2">
                      <div className="field"><label htmlFor={`fn${i}`}>Nº de parcelas</label>
                        <input id={`fn${i}`} className="input" inputMode="numeric" value={f.parcelas} onChange={(e) => setFixa(i, { parcelas: Math.min(120, Number(e.target.value.replace(/\D/g, '')) || 1) })} /></div>
                      <div className="field"><label htmlFor={`fa${i}`}>Em {monthLabel(r.saldoInicio, true).toLowerCase()}, é a parcela</label>
                        <input id={`fa${i}`} className="input" inputMode="numeric" value={f.parcelaAtual ?? 1} onChange={(e) => setFixa(i, { parcelaAtual: Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1) })} /></div>
                    </div>
                    <span className="muted">
                      {(f.parcelaAtual ?? 1) > f.parcelas ? 'A parcela atual não pode passar do total.'
                        : `Parcela ${f.parcelaAtual ?? 1}/${f.parcelas} em ${monthLabel(r.saldoInicio)}. Última parcela em ${monthLabel(intervaloParcelas(r.saldoInicio, f.parcelas, f.parcelaAtual ?? 1).fim)}; depois disso some sozinha.`}
                    </span>
                  </>
                ) : <span className="muted">Entra todo mês, sem data para acabar (ex.: aluguel, internet).</span>}
                <div className="field"><label htmlFor={`fc${i}`}>Categoria</label>
                  <select id={`fc${i}`} className="input" value={f.categoria} onChange={(e) => setFixa(i, { categoria: e.target.value })}>
                    {GRUPOS.map((g) => <optgroup key={g} label={g}>{DESPESAS.filter((c) => c.grupo === g).map((c) => <option key={c.nome}>{c.nome}</option>)}</optgroup>)}
                  </select>
                </div>
                <div className="grid2">
                  <div className="field"><label htmlFor={`ff${i}`}>Paga com</label>
                    <select id={`ff${i}`} className="input" value={f.forma ?? ''} onChange={(e) => setFixa(i, { forma: e.target.value || null })}>
                      {r.cartoes.map((c) => <option key={c.nome}>{c.nome}</option>)}
                    </select>
                  </div>
                  <div className="field"><label htmlFor={`fp${i}`}>Quem paga</label>
                    <select id={`fp${i}`} className="input" value={f.pessoa} onChange={(e) => setFixa(i, { pessoa: e.target.value })}>
                      {pessoas.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {passo === 4 && (
          <>
            <h1>Metas por mês</h1>
            <ResumoMetas r={r} />
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)' }}>Limite de gasto por categoria. O app avisa quando passar de 80% e quando estourar. Deixe em branco o que não quiser controlar.</p>
            {GRUPOS.map((g) => (
              <section key={g} className="card" style={{ gap: 8 }}>
                <h2>{g}</h2>
                {DESPESAS.filter((c) => c.grupo === g).map((c) => (
                  <div key={c.nome} className="between small" style={{ gap: 10 }}>
                    <label htmlFor={`m-${c.nome}`} style={{ flex: 1 }}>{c.nome}</label>
                    <span style={{ width: 130 }}><Valor id={`m-${c.nome}`} placeholder="sem meta" value={r.metas[c.nome] ?? 0} onChange={(n) => set({ metas: { ...r.metas, [c.nome]: n } })} /></span>
                  </div>
                ))}
              </section>
            ))}
            <section className="card" style={{ gap: 8 }}>
              <h2>Quanto guardar por mês</h2>
              {INVEST.map((c) => (
                <div key={c.nome} className="between small" style={{ gap: 10 }}>
                  <label htmlFor={`m-${c.nome}`} style={{ flex: 1 }}>{c.nome}</label>
                  <span style={{ width: 130 }}><Valor id={`m-${c.nome}`} placeholder="sem meta" value={r.metas[c.nome] ?? 0} onChange={(n) => set({ metas: { ...r.metas, [c.nome]: n } })} /></span>
                </div>
              ))}
            </section>
          </>
        )}

        {passo === 5 && (
          <>
            <h1>Tudo pronto</h1>
            <section className="card flush">
              {[
                ['Casal', `${r.meuNome.trim()} & ${r.outroNome.trim()}`],
                ['Cartões de crédito', String(r.cartoes.filter((c) => c.tipo === 'credito').length)],
                ['Formas à vista', String(r.cartoes.filter((c) => c.tipo === 'avista').length)],
                ['Saldo inicial', `${brl(r.saldoInicial)} em ${monthLabel(r.saldoInicio)}`],
                ['Contas fixas', r.fixas.length ? `${r.fixas.length} · ${brl(totalFixasSetup(r))} em ${monthLabel(r.saldoInicio, true).toLowerCase()}` : 'nenhuma'],
                ['Metas de gasto', `${brl(somaMetas(r, DESPESAS))}/mês`],
                ['Guardar por mês', brl(somaMetas(r, INVEST))],
              ].map(([k, v]) => (
                <div key={k} className="between small" style={{ padding: '10px 0', borderBottom: '1px solid var(--line-soft)' }}><span>{k}</span><span className="strong">{v}</span></div>
              ))}
            </section>
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)' }}>Nenhum lançamento é criado: vocês começam do zero. Tudo isso pode ser mudado depois em Ajustes.</p>
          </>
        )}

        {erro && <div className="banner" role="alert">{erro}</div>}
      </div>

      <div className="setup-bar">
        <button className="btn secondary" style={{ flex: 1 }} onClick={() => { setErro(null); setPasso(passo - 1); }}>Voltar</button>
        <button className="btn" style={{ flex: 2 }} disabled={busy} onClick={avancar}>
          {busy ? 'Salvando…' : passo === PASSOS.length - 1 ? 'Começar a usar' : passo === 3 || passo === 4 ? 'Continuar (pode pular)' : 'Continuar'}
        </button>
      </div>
    </div>
  );
}
