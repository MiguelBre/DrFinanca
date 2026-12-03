import type { TipoTransacao } from './types';

export interface Categoria {
  id: string;
  nome: string;
  tipo: TipoTransacao | 'ambos';
  cor: string;
  icone: string;
  /** true = criada pelo usuário (pode renomear/excluir — resposta 3) */
  propria?: boolean;
}

/** Id de categoria: um dos ids padrão abaixo ou o uuid de uma categoria do usuário. */
export type CategoriaId = string;

/**
 * Categorias PADRÃO — iguais à função categorias_padrao() do banco (supabase/schema.sql).
 * Não podem ser renomeadas nem excluídas.
 */
export const CATEGORIAS_PADRAO: readonly Categoria[] = [
  { id: 'salario', nome: 'Salário', tipo: 'receita', cor: '#1B8A5A', icone: 'briefcase' },
  { id: 'renda_extra', nome: 'Renda extra', tipo: 'receita', cor: '#3FB67B', icone: 'cash-plus' },
  { id: 'outras_receitas', nome: 'Outras receitas', tipo: 'receita', cor: '#8BD3A8', icone: 'plus-circle' },
  { id: 'moradia', nome: 'Moradia', tipo: 'despesa', cor: '#5B6CF0', icone: 'home' },
  { id: 'contas_consumo', nome: 'Água, luz e internet', tipo: 'despesa', cor: '#F2A93B', icone: 'flash' },
  { id: 'alimentacao', nome: 'Alimentação', tipo: 'despesa', cor: '#E4572E', icone: 'food' },
  { id: 'transporte', nome: 'Transporte', tipo: 'despesa', cor: '#17A2B8', icone: 'car' },
  { id: 'saude', nome: 'Saúde', tipo: 'despesa', cor: '#D63384', icone: 'medical-bag' },
  { id: 'educacao', nome: 'Educação', tipo: 'despesa', cor: '#6F42C1', icone: 'school' },
  { id: 'lazer', nome: 'Lazer', tipo: 'despesa', cor: '#FD7E14', icone: 'party-popper' },
  { id: 'compras', nome: 'Compras', tipo: 'despesa', cor: '#20C997', icone: 'shopping' },
  { id: 'assinaturas', nome: 'Assinaturas', tipo: 'despesa', cor: '#0D6EFD', icone: 'television-play' },
  { id: 'financiamento', nome: 'Financiamento', tipo: 'despesa', cor: '#A0522D', icone: 'bank' },
  { id: 'impostos_taxas', nome: 'Impostos e taxas', tipo: 'despesa', cor: '#6C757D', icone: 'file-document' },
  { id: 'perdas', nome: 'Perdas financeiras', tipo: 'despesa', cor: '#B02A37', icone: 'trending-down' },
  { id: 'investimento', nome: 'Investimento', tipo: 'despesa', cor: '#0E7C66', icone: 'chart-line' },
  { id: 'outros', nome: 'Outros', tipo: 'ambos', cor: '#ADB5BD', icone: 'dots-horizontal' },
];

/** Compatibilidade: lista padrão. Para a lista completa (com as do usuário) use todasCategorias(). */
export const CATEGORIAS = CATEGORIAS_PADRAO;

const PADRAO = new Map<string, Categoria>(CATEGORIAS_PADRAO.map((c) => [c.id, c]));
let proprias = new Map<string, Categoria>();

/** Registra as categorias criadas pelo usuário (chamado ao carregar/alterar categorias). */
export function registrarCategoriasProprias(lista: Omit<Categoria, 'propria'>[]) {
  proprias = new Map(lista.map((c) => [c.id, { ...c, propria: true }]));
}

export function todasCategorias(): Categoria[] {
  return [...CATEGORIAS_PADRAO, ...proprias.values()];
}

export function categoria(id: string): Categoria {
  return proprias.get(id) ?? PADRAO.get(id) ?? PADRAO.get('outros')!;
}

export function ehPadrao(id: string): boolean {
  return PADRAO.has(id);
}

export function categoriasDoTipo(tipo: TipoTransacao): Categoria[] {
  return todasCategorias().filter((c) => c.tipo === tipo || c.tipo === 'ambos');
}

/** Categorias que recebem limite no orçamento (todas as de despesa, inclusive 'Outros'). */
export function categoriasComLimite(): Categoria[] {
  return categoriasDoTipo('despesa');
}

/**
 * Palavras-chave para a sugestão automática de categoria na importação
 * (resposta 5). A sugestão é sempre sinalizada para o usuário revisar.
 */
const PALAVRAS_CHAVE: { categoria: CategoriaId; termos: string[] }[] = [
  { categoria: 'salario', termos: ['salario', 'pagamento de salario', 'folha', 'proventos', 'vencimentos'] },
  { categoria: 'renda_extra', termos: ['freela', 'pix recebido', 'transferencia recebida', 'ted recebida', 'rendimento'] },
  { categoria: 'moradia', termos: ['aluguel', 'condominio', 'iptu', 'imobiliaria'] },
  { categoria: 'contas_consumo', termos: ['energia', 'eletric', 'enel', 'cemig', 'cpfl', 'light', 'copel', 'sabesp', 'agua', 'saneamento', 'internet', 'vivo', 'claro', 'tim ', 'oi ', 'net ', 'gas'] },
  { categoria: 'alimentacao', termos: ['ifood', 'restaurante', 'lanchonete', 'padaria', 'mercado', 'supermercado', 'atacad', 'assai', 'carrefour', 'pao de acucar', 'burger', 'mcdonald', 'pizza', 'acougue', 'hortifruti', 'rappi'] },
  { categoria: 'transporte', termos: ['uber', '99app', '99 pop', 'posto', 'combustivel', 'gasolina', 'shell', 'ipiranga', 'petrobras', 'estacionamento', 'metro', 'onibus', 'pedagio', 'sem parar', 'bilhete unico'] },
  { categoria: 'saude', termos: ['farmacia', 'drogaria', 'droga raia', 'drogasil', 'hospital', 'clinica', 'laboratorio', 'unimed', 'amil', 'odonto', 'medico'] },
  { categoria: 'educacao', termos: ['escola', 'faculdade', 'fatec', 'curso', 'udemy', 'alura', 'livraria', 'mensalidade'] },
  { categoria: 'lazer', termos: ['cinema', 'ingresso', 'show', 'bar ', 'steam', 'playstation', 'xbox', 'viagem', 'hotel', 'airbnb'] },
  { categoria: 'assinaturas', termos: ['netflix', 'spotify', 'amazon prime', 'prime video', 'disney', 'hbo', 'max ', 'youtube', 'globoplay', 'apple.com', 'google one', 'icloud', 'deezer'] },
  { categoria: 'compras', termos: ['amazon', 'mercado livre', 'mercadolivre', 'shopee', 'magalu', 'magazine', 'americanas', 'shein', 'aliexpress', 'renner', 'riachuelo', 'loja'] },
  { categoria: 'investimento', termos: ['aplicacao', 'cdb', 'tesouro direto', 'corretora', 'invest'] },
  { categoria: 'financiamento', termos: ['financiamento', 'emprestimo', 'parcela', 'consorcio', 'crediario'] },
  { categoria: 'impostos_taxas', termos: ['iof', 'tarifa', 'anuidade', 'imposto', 'darf', 'ipva', 'multa', 'juros'] },
];

function normalizar(texto: string): string {
  return ` ${texto} `
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Retorna a categoria sugerida ou null se nenhuma palavra-chave bater. */
export function sugerirCategoria(descricao: string, tipo: TipoTransacao): CategoriaId | null {
  const texto = normalizar(descricao);
  for (const { categoria: cat, termos } of PALAVRAS_CHAVE) {
    const c = categoria(cat);
    if (c.tipo !== tipo && c.tipo !== 'ambos') continue;
    if (termos.some((t) => texto.includes(t))) return cat;
  }
  return null;
}
