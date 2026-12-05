import { createContext, useContext } from 'react';
import type { Store } from './data/store';
import type { AppData, Movimento, YM } from './lib/types';

export type Tab = 'inicio' | 'lancamentos' | 'faturas' | 'metas' | 'relatorios' | 'ajustes';

export interface Ctx {
  d: AppData;
  store: Store;
  ym: YM;
  setYm: (ym: YM) => void;
  go: (t: Tab) => void;
  toast: (msg: string) => void;
  /** Abre o formulário de lançamento (novo, ou edição do lançamento de origem). */
  openNew: () => void;
  openMov: (m: Movimento) => void;
  /** Executa uma alteração e mostra o erro, se houver. */
  run: (fn: () => Promise<void>, ok?: string) => Promise<boolean>;
}

export const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('AppCtx ausente');
  return c;
}
