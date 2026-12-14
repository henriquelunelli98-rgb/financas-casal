/** Aparência do app: guardada em cada aparelho (não faz parte dos dados do casal). */

export type Modo = 'auto' | 'claro' | 'escuro';
export type Fundo = 'aliancas' | 'pontos' | 'ondas' | 'aurora' | 'liso';

export interface Aparencia {
  modo: Modo;
  cor: string;
  fundo: Fundo;
}

/** Cores de destaque. `hero` é o fundo dos cartões de destaque; `swatch` é a amostra em Ajustes. */
export const CORES: { id: string; nome: string; swatch: string; hero: string }[] = [
  { id: 'petroleo', nome: 'Verde-petróleo', swatch: '#0F766E', hero: '#0F3D3A' },
  { id: 'oceano', nome: 'Azul oceano', swatch: '#1D4ED8', hero: '#172554' },
  { id: 'ametista', nome: 'Ametista', swatch: '#6D28D9', hero: '#2E1065' },
  { id: 'rose', nome: 'Rosé', swatch: '#BE185D', hero: '#500724' },
  { id: 'terracota', nome: 'Terracota', swatch: '#C2410C', hero: '#431407' },
  { id: 'grafite', nome: 'Grafite', swatch: '#374151', hero: '#111827' },
];

export const FUNDOS: { id: Fundo; nome: string }[] = [
  { id: 'aliancas', nome: 'Alianças' },
  { id: 'pontos', nome: 'Pontos' },
  { id: 'ondas', nome: 'Ondas' },
  { id: 'aurora', nome: 'Aurora' },
  { id: 'liso', nome: 'Liso' },
];

export const PADRAO: Aparencia = { modo: 'auto', cor: 'petroleo', fundo: 'aliancas' };
const KEY = 'financas-casal-aparencia';

export function lerAparencia(): Aparencia {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Aparencia> | null;
    if (!a) return PADRAO;
    return {
      modo: a.modo === 'claro' || a.modo === 'escuro' ? a.modo : 'auto',
      cor: CORES.some((c) => c.id === a.cor) ? a.cor! : PADRAO.cor,
      fundo: FUNDOS.some((f) => f.id === a.fundo) ? a.fundo! : PADRAO.fundo,
    };
  } catch {
    return PADRAO;
  }
}

const sistemaEscuro = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

/** Aplica no documento: data-tema (claro/escuro), data-cor e a cor da barra do celular. */
export function aplicarAparencia(a: Aparencia) {
  const escuro = a.modo === 'escuro' || (a.modo === 'auto' && sistemaEscuro());
  const root = document.documentElement;
  root.dataset.tema = escuro ? 'escuro' : 'claro';
  root.dataset.cor = a.cor;
  root.dataset.fundo = a.fundo;
  root.style.colorScheme = escuro ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', escuro ? '#0F1214' : '#F6F5F1');
}

export function salvarAparencia(a: Aparencia) {
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* sem armazenamento: vale só nesta sessão */ }
  aplicarAparencia(a);
  window.dispatchEvent(new CustomEvent('aparencia', { detail: a }));
}

/** Acompanha a troca claro/escuro do celular quando o modo é "automático". */
export function acompanharSistema() {
  if (typeof matchMedia !== 'function') return;
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const a = lerAparencia();
    if (a.modo === 'auto') aplicarAparencia(a);
  });
}
