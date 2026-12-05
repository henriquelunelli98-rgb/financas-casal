import { defaultCategories } from './defaults';
import type { Category, PaymentMethod, RecurringBill, TipoPagamento, YM } from './types';

/** O que o casal informa na primeira configuração (tudo começa vazio). */
export interface SetupCartao {
  /** Só para a tela (chave da linha). */
  k?: string;
  nome: string;
  tipo: TipoPagamento;
  titular: string | null;
  fechamento: number | null;
  vencimento: number | null;
}

export interface SetupFixa {
  k?: string;
  nome: string;
  categoria: string;
  forma: string | null;
  pessoa: string;
  valor: number;
  dia: number | null;
}

export interface SetupResult {
  meuNome: string;
  outroNome: string;
  cartoes: SetupCartao[];
  saldoInicial: number;
  saldoInicio: YM;
  fixas: SetupFixa[];
  /** Meta mensal por nome de categoria (despesas e investimentos). */
  metas: Record<string, number>;
}

/** Atalhos para adicionar cartões na configuração (sem fechamento: o casal informa). */
export const ATALHOS_CARTAO = ['Nubank', 'Mercado Pago', 'Itaú', 'Inter', 'Santander', 'Bradesco', 'Banco do Brasil', 'Caixa', 'C6', 'XP'];

/** Atalhos de contas fixas e a categoria em que cada uma entra. */
export const ATALHOS_FIXAS: [nome: string, categoria: string][] = [
  ['Aluguel', 'Moradia'], ['Condomínio', 'Moradia'], ['Garagem', 'Moradia'], ['Financiamento do imóvel', 'Moradia'],
  ['Conta de luz', 'Contas da casa'], ['Água', 'Contas da casa'], ['Gás', 'Contas da casa'], ['Internet', 'Contas da casa'],
  ['Celular', 'Celular'], ['Streaming', 'Assinaturas / Streaming'], ['Spotify', 'Assinaturas / Streaming'],
  ['Seguro do carro', 'Veículo'], ['Plano de saúde', 'Saúde / Farmácia'], ['Academia', 'Academia / Esportes'],
  ['Curso / Faculdade', 'Educação / Cursos'], ['DAS (MEI)', 'Impostos e taxas'], ['Corte de cabelo', 'Cuidados pessoais'],
];

export function setupVazio(ym: YM, meuNome = '', outroNome = ''): SetupResult {
  return {
    meuNome, outroNome,
    cartoes: [
      { k: 'pix', nome: 'Pix / Débito', tipo: 'avista', titular: null, fechamento: null, vencimento: null },
      { k: 'din', nome: 'Dinheiro', tipo: 'avista', titular: null, fechamento: null, vencimento: null },
    ],
    saldoInicial: 0, saldoInicio: ym, fixas: [], metas: {},
  };
}

/** Problema que impede concluir um passo, ou null. */
export function validarCartoes(c: SetupCartao[]): string | null {
  if (c.length === 0) return 'Cadastre pelo menos uma forma de pagamento.';
  const nomes = c.map((x) => x.nome.trim().toLowerCase());
  if (nomes.some((n) => !n)) return 'Dê um nome para cada cartão ou forma de pagamento.';
  if (new Set(nomes).size !== nomes.length) return 'Há dois cartões com o mesmo nome.';
  const semFech = c.find((x) => x.tipo === 'credito' && !x.fechamento);
  if (semFech) return `Informe o dia de fechamento do ${semFech.nome}.`;
  return null;
}

export function validarFixas(f: SetupFixa[]): string | null {
  const ruim = f.find((x) => !x.nome.trim() || !(x.valor > 0));
  return ruim ? `Preencha nome e valor da conta fixa${ruim.nome ? ` "${ruim.nome}"` : ''} (ou remova).` : null;
}

/** Transforma a configuração em categorias, formas de pagamento e contas fixas. */
export function montarSetup(r: SetupResult, newId: () => string): { categories: Category[]; paymentMethods: PaymentMethod[]; recurring: RecurringBill[] } {
  const categories = defaultCategories(newId).map((c) => ({ ...c, meta: c.tipo === 'receita' ? null : (r.metas[c.nome] > 0 ? r.metas[c.nome] : null) }));
  const paymentMethods: PaymentMethod[] = r.cartoes.map((c, i) => ({
    id: newId(), nome: c.nome.trim(), tipo: c.tipo, titular: c.tipo === 'credito' ? c.titular : null,
    fechamento: c.tipo === 'credito' ? c.fechamento : null, vencimento: c.tipo === 'credito' ? c.vencimento : null, ordem: i,
  }));
  const cat = new Map(categories.map((c) => [c.nome, c.id]));
  const pm = new Map(paymentMethods.map((p) => [p.nome, p.id]));
  const recurring: RecurringBill[] = r.fixas.map((f) => ({
    id: newId(), nome: f.nome.trim(), category_id: cat.get(f.categoria) ?? cat.get('Outros')!,
    payment_method_id: f.forma ? pm.get(f.forma.trim()) ?? null : null, pessoa: f.pessoa, valor: f.valor, dia: f.dia, inicio: r.saldoInicio, fim: null,
  }));
  return { categories, paymentMethods, recurring };
}
