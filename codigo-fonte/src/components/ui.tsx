import { useEffect, type ReactNode } from 'react';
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
