import type { Category, PaymentMethod, RecurringBill, Tipo, TipoPagamento } from './types';

export const GRUPOS = ['Casa', 'Transporte', 'Contas e assinaturas', 'Saúde e cuidados', 'Lazer e estilo de vida', 'Família e outros'];

export const GRUPO_COR: Record<string, string> = {
  Casa: '#0F766E',
  Transporte: '#1D4ED8',
  'Contas e assinaturas': '#6D28D9',
  'Saúde e cuidados': '#BE185D',
  'Lazer e estilo de vida': '#C2410C',
  'Família e outros': '#4B5563',
  Receitas: '#15803D',
  Investimentos: '#7E22CE',
};

type CatSeed = [nome: string, tipo: Tipo, grupo: string | null, meta: number | null];

/** Mesmas categorias, grupos e metas sugeridas da planilha CONTROLE_FINANCEIRO_CASAL_2027. */
const CATS: CatSeed[] = [
  ['Salário', 'receita', null, null],
  ['Renda extra / MEI', 'receita', null, null],
  ['Ajuda familiar', 'receita', null, null],
  ['13º / Férias / Bônus', 'receita', null, null],
  ['Reembolsos', 'receita', null, null],
  ['Outras receitas', 'receita', null, null],
  ['Moradia', 'despesa', 'Casa', 1613],
  ['Contas da casa', 'despesa', 'Casa', 310],
  ['Mercado', 'despesa', 'Casa', 700],
  ['Casa / Móveis / Utilidades', 'despesa', 'Casa', null],
  ['Combustível', 'despesa', 'Transporte', null],
  ['Pedágio / Estacionamento', 'despesa', 'Transporte', null],
  ['Veículo', 'despesa', 'Transporte', 125],
  ['Celular', 'despesa', 'Contas e assinaturas', 25],
  ['Assinaturas / Streaming', 'despesa', 'Contas e assinaturas', 224],
  ['Educação / Cursos', 'despesa', 'Contas e assinaturas', null],
  ['Impostos e taxas', 'despesa', 'Contas e assinaturas', 86],
  ['Saúde / Farmácia', 'despesa', 'Saúde e cuidados', null],
  ['Academia / Esportes', 'despesa', 'Saúde e cuidados', null],
  ['Cuidados pessoais', 'despesa', 'Saúde e cuidados', 40],
  ['Alimentação fora / Delivery', 'despesa', 'Lazer e estilo de vida', null],
  ['Lazer / Saídas', 'despesa', 'Lazer e estilo de vida', null],
  ['Viagens', 'despesa', 'Lazer e estilo de vida', null],
  ['Vestuário / Calçados', 'despesa', 'Lazer e estilo de vida', null],
  ['Eletrônicos', 'despesa', 'Lazer e estilo de vida', null],
  ['Presentes', 'despesa', 'Lazer e estilo de vida', null],
  ['Família / Ajuda', 'despesa', 'Família e outros', null],
  ['Pets', 'despesa', 'Família e outros', null],
  ['Outros', 'despesa', 'Família e outros', null],
  ['Reserva de emergência', 'investimento', null, 200],
  ['Investimento fixo (CDB)', 'investimento', null, 220],
  ['Caixinha IPVA / Licenciamento', 'investimento', null, 100],
  ['Caixinha Viagem', 'investimento', null, 100],
  ['Renda variável', 'investimento', null, null],
  ['Outros investimentos', 'investimento', null, null],
];

export function defaultCategories(newId: () => string): Category[] {
  return CATS.map(([nome, tipo, grupo, meta], i) => ({ id: newId(), nome, tipo, grupo, meta, ordem: i }));
}

type PmSeed = [nome: string, tipo: TipoPagamento, titularIdx: 0 | 1 | null, fechamento: number | null];
const PMS: PmSeed[] = [
  ['Nubank Henrique', 'credito', 0, 10],
  ['Nubank Samara', 'credito', 1, 10],
  ['Mercado Pago', 'credito', 0, 10],
  ['Pix / Débito', 'avista', null, null],
  ['Dinheiro', 'avista', null, null],
];

export function defaultPaymentMethods(newId: () => string, nomes: [string, string]): PaymentMethod[] {
  return PMS.map(([nome, tipo, t, fechamento], i) => ({
    id: newId(), nome, tipo, titular: t === null ? null : nomes[t], fechamento, vencimento: null, ordem: i,
  }));
}

type FixaSeed = [nome: string, categoria: string, forma: string, valor: number, dia: number | null];
/** Contas fixas de dez/2026 da planilha antiga do Henrique. */
const FIXAS: FixaSeed[] = [
  ['Aluguel do apê', 'Moradia', 'Pix / Débito', 1223, null],
  ['Garagem', 'Moradia', 'Pix / Débito', 390, 10],
  ['Conta de luz', 'Contas da casa', 'Pix / Débito', 198, null],
  ['Internet', 'Contas da casa', 'Pix / Débito', 111.9, null],
  ['Streamings', 'Assinaturas / Streaming', 'Nubank Henrique', 100, null],
  ['Spotify', 'Assinaturas / Streaming', 'Nubank Henrique', 6, null],
  ['IA (Claude)', 'Assinaturas / Streaming', 'Nubank Henrique', 118.4, null],
  ['Celular Henrique', 'Celular', 'Nubank Henrique', 25, null],
  ['Seguro do carro', 'Veículo', 'Pix / Débito', 124.85, null],
  ['DAS (MEI)', 'Impostos e taxas', 'Pix / Débito', 86, null],
  ['Corte de cabelo', 'Cuidados pessoais', 'Pix / Débito', 40, null],
];

export function defaultRecurring(newId: () => string, cats: Category[], pms: PaymentMethod[], pessoa: string, inicio: string): RecurringBill[] {
  const c = new Map(cats.map((x) => [x.nome, x.id]));
  const p = new Map(pms.map((x) => [x.nome, x.id]));
  return FIXAS.filter(([, cat]) => c.has(cat)).map(([nome, cat, forma, valor, dia]) => ({
    id: newId(), nome, category_id: c.get(cat)!, payment_method_id: p.get(forma) ?? null, pessoa, valor, dia, inicio, fim: null,
  }));
}
