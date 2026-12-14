import { useEffect, useId, useState, type ReactNode } from 'react';
import { lerAparencia, salvarAparencia, type Fundo, type Modo } from '../lib/aparencia';
import { addMonths, monthLabel } from '../lib/finance';
import { GRUPO_COR } from '../lib/defaults';
import type { Category, YM } from '../lib/types';

export function Icon({ name, size = 20, color = 'currentColor' }: { name: string; size?: number; color?: string }) {
  const paths: Record<string, ReactNode> = {
    left: <path d="M15 6l-6 6 6 6" />,
    right: <path d="M9 6l6 6-6 6" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    plus: <path d="M12 5v14M5 12h14" />,
    home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
    card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></>,
    gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
    chart: <path d="M3 20h18M6 16v-5M11 16V6M16 16v-8M21 16v-3" />,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
    auto: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></>,
    users: <><circle cx="9" cy="8" r="3.5" /><circle cx="17" cy="9" r="2.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M15 14.5a5 5 0 0 1 6.5 4.8" /></>,
    trash: <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function MonthNav({ ym, setYm, title }: { ym: YM; setYm: (y: YM) => void; title?: string }) {
  return (
    <div className="between">
      <div className="col" style={{ gap: 0 }}>
        {title && <span className="muted" style={{ fontSize: 13 }}>{title}</span>}
        <h1>{monthLabel(ym)}</h1>
      </div>
      <div className="row">
        <button className="icon-btn" aria-label="Mês anterior" onClick={() => setYm(addMonths(ym, -1))}><Icon name="left" /></button>
        <button className="icon-btn" aria-label="Próximo mês" onClick={() => setYm(addMonths(ym, 1))}><Icon name="right" /></button>
      </div>
    </div>
  );
}

export function catColor(c: Category | undefined): string {
  if (!c) return '#9CA3AF';
  if (c.tipo === 'receita') return GRUPO_COR.Receitas;
  if (c.tipo === 'investimento') return GRUPO_COR.Investimentos;
  return GRUPO_COR[c.grupo ?? ''] ?? '#4B5563';
}

export function Avatar({ nome, members }: { nome: string; members: { nome: string }[] }) {
  const second = members.length > 1 && members[1].nome === nome;
  return (
    <span className="avatar" style={{ background: second ? 'var(--s-soft)' : 'var(--h-soft)', color: second ? 'var(--s-ink)' : 'var(--h-ink)' }} aria-label={nome}>
      {nome.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Sheet({ title, onClose, children, short, right }: { title: string; onClose: () => void; children: ReactNode; short?: boolean; right?: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet${short ? ' short' : ''}`}>
        <div className="sheet-head">
          <button className="icon-btn" style={{ border: 'none' }} aria-label="Fechar" onClick={onClose}><Icon name="close" /></button>
          <h2 style={{ fontSize: 17 }}>{title}</h2>
          <span style={{ width: 44, display: 'flex', justifyContent: 'flex-end' }}>{right}</span>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/** Aceita "1.234,56", "1234,56" ou "1234.56". */
export function parseValor(s: string): number {
  const clean = s.replace(/[^\d,.-]/g, '');
  if (!clean) return NaN;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return Math.round(Number(normalized) * 100) / 100;
}

export function fmtValorInput(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Marca do app: duas alianças entrelaçadas. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Finanças do Casal">
      <rect width="48" height="48" rx="13" fill="var(--accent-dark)" />
      <circle cx="19" cy="23" r="9" fill="none" stroke="var(--accent-2)" strokeWidth="3.4" />
      <circle cx="29" cy="23" r="9" fill="none" stroke="#fff" strokeWidth="3.4" />
      <path d="M17 37h14" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Desenho grande e discreto usado nos cartões de destaque. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="38" cy="50" r="26" fill="none" stroke="#fff" strokeWidth="7" />
      <circle cx="62" cy="50" r="26" fill="none" stroke="#fff" strokeWidth="7" />
    </svg>
  );
}

function Padrao({ fundo }: { fundo: Fundo }) {
  const id = 'wp' + useId().replace(/[^a-zA-Z0-9]/g, '');
  if (fundo === 'aurora' || fundo === 'liso') return null;
  const p = {
    aliancas: (
      <pattern id={id} width="76" height="76" patternUnits="userSpaceOnUse">
        <g fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="16" cy="18" r="8" /><circle cx="26" cy="18" r="8" />
          <circle cx="54" cy="56" r="8" /><circle cx="64" cy="56" r="8" />
        </g>
      </pattern>
    ),
    pontos: (
      <pattern id={id} width="18" height="18" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.6" fill="currentColor" />
      </pattern>
    ),
    ondas: (
      <pattern id={id} width="80" height="28" patternUnits="userSpaceOnUse">
        <path d="M0 14c10-9 30-9 40 0s30 9 40 0" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </pattern>
    ),
  }[fundo];
  return (
    <svg aria-hidden="true">
      <defs>{p}</defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Papel de parede atrás de todas as telas; acompanha a escolha feita em Ajustes. */
export function Wallpaper() {
  const [fundo, setFundo] = useState<Fundo>(() => lerAparencia().fundo);
  useEffect(() => {
    const on = (e: Event) => setFundo((e as CustomEvent).detail.fundo);
    window.addEventListener('aparencia', on);
    return () => window.removeEventListener('aparencia', on);
  }, []);
  return <div className="wallpaper" aria-hidden="true"><Padrao fundo={fundo} /></div>;
}

/** Miniatura de um papel de parede (usada em Ajustes). */
export function FundoPreview({ fundo }: { fundo: Fundo }) {
  return (
    <span className="fundo-art" aria-hidden="true">
      {fundo === 'aurora' && <span className="fundo-aurora" />}
      <Padrao fundo={fundo} />
    </span>
  );
}

const MODOS: { id: Modo; nome: string; icon: string }[] = [
  { id: 'auto', nome: 'Automático', icon: 'auto' },
  { id: 'claro', nome: 'Claro', icon: 'sun' },
  { id: 'escuro', nome: 'Escuro', icon: 'moon' },
];
export { MODOS };

/** Botão que alterna automático → claro → escuro. */
export function ModoRapido() {
  const [a, setA] = useState(lerAparencia);
  const atual = MODOS.find((m) => m.id === a.modo)!;
  const prox = MODOS[(MODOS.indexOf(atual) + 1) % MODOS.length];
  return (
    <button className="icon-btn" aria-label={`Aparência: ${atual.nome}. Tocar para ${prox.nome.toLowerCase()}`} title={atual.nome}
      onClick={() => { const n = { ...a, modo: prox.id }; setA(n); salvarAparencia(n); }}>
      <Icon name={atual.icon} />
    </button>
  );
}
