import type { Category, Tipo } from './types';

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

type CatSeed = [nome: string, tipo: Tipo, grupo: string | null];

/** Categorias e grupos (a estrutura da planilha). Metas, cartões e contas fixas quem informa é o casal. */
const CATS: CatSeed[] = [
  ['Salário', 'receita', null],
  ['Renda extra / MEI', 'receita', null],
  ['Ajuda familiar', 'receita', null],
  ['13º / Férias / Bônus', 'receita', null],
  ['Reembolsos', 'receita', null],
  ['Outras receitas', 'receita', null],
  ['Moradia', 'despesa', 'Casa'],
  ['Contas da casa', 'despesa', 'Casa'],
  ['Mercado', 'despesa', 'Casa'],
  ['Casa / Móveis / Utilidades', 'despesa', 'Casa'],
  ['Combustível', 'despesa', 'Transporte'],
  ['Pedágio / Estacionamento', 'despesa', 'Transporte'],
  ['Veículo', 'despesa', 'Transporte'],
  ['Celular', 'despesa', 'Contas e assinaturas'],
  ['Assinaturas / Streaming', 'despesa', 'Contas e assinaturas'],
  ['Educação / Cursos', 'despesa', 'Contas e assinaturas'],
  ['Impostos e taxas', 'despesa', 'Contas e assinaturas'],
  ['Saúde / Farmácia', 'despesa', 'Saúde e cuidados'],
  ['Academia / Esportes', 'despesa', 'Saúde e cuidados'],
  ['Cuidados pessoais', 'despesa', 'Saúde e cuidados'],
  ['Alimentação fora / Delivery', 'despesa', 'Lazer e estilo de vida'],
  ['Lazer / Saídas', 'despesa', 'Lazer e estilo de vida'],
  ['Viagens', 'despesa', 'Lazer e estilo de vida'],
  ['Vestuário / Calçados', 'despesa', 'Lazer e estilo de vida'],
  ['Eletrônicos', 'despesa', 'Lazer e estilo de vida'],
  ['Presentes', 'despesa', 'Lazer e estilo de vida'],
  ['Família / Ajuda', 'despesa', 'Família e outros'],
  ['Pets', 'despesa', 'Família e outros'],
  ['Outros', 'despesa', 'Família e outros'],
  ['Reserva de emergência', 'investimento', null],
  ['Investimento fixo (CDB)', 'investimento', null],
  ['Caixinha IPVA / Licenciamento', 'investimento', null],
  ['Caixinha Viagem', 'investimento', null],
  ['Renda variável', 'investimento', null],
  ['Outros investimentos', 'investimento', null],
];

export function defaultCategories(newId: () => string): Category[] {
  return CATS.map(([nome, tipo, grupo], i) => ({ id: newId(), nome, tipo, grupo, meta: null, ordem: i }));
}
