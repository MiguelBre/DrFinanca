import { addMonths, startOfMonth } from 'date-fns';

import type { CategoriaId } from './categorias';
import { dataNoMes, hojeISO, paraISO } from './datas';
import { calcularParcelas } from './financiamento';
import { resolverLimite, type DefinicaoLimite } from './orcamento';
import { supabase } from './supabase';
import type {
  CategoriaPropria,
  Conta,
  Limite,
  DataISO,
  Financiamento,
  FonteRenda,
  Perfil,
  Recorrencia,
  Relatorio,
  Transacao,
} from './types';

/** Desembrulha a resposta do Supabase lançando o erro, se houver. */
function ok<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

// ---------------------------------------------------------------- Perfil
export async function obterPerfil(): Promise<Perfil | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const r = await supabase.from('perfis').select('*').eq('id', u.user.id).maybeSingle();
  const perfil = ok(r) as Perfil | null;
  if (perfil) return perfil;
  // Primeiro acesso: cria o perfil com o nome informado no cadastro.
  // Várias telas chamam esta função ao mesmo tempo; "ignoreDuplicates" evita o erro
  // de chave duplicada quando duas chamadas tentam criar o perfil juntas.
  const nome = (u.user.user_metadata?.nome as string | undefined) ?? '';
  ok(await supabase.from('perfis').upsert({ id: u.user.id, nome }, { onConflict: 'id', ignoreDuplicates: true }));
  return ok(await supabase.from('perfis').select('*').eq('id', u.user.id).single()) as Perfil;
}

export async function atualizarPerfil(campos: Partial<Omit<Perfil, 'id'>>) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Não autenticado');
  ok(await supabase.from('perfis').update(campos).eq('id', u.user.id));
}

// ---------------------------------------------------------------- Transações
export async function listarTransacoes(inicio?: DataISO, fim?: DataISO): Promise<Transacao[]> {
  let q = supabase.from('transacoes').select('*').order('data', { ascending: false }).order('criado_em', { ascending: false });
  if (inicio) q = q.gte('data', inicio);
  if (fim) q = q.lte('data', fim);
  return ok(await q) as Transacao[];
}

export async function obterTransacao(id: string): Promise<Transacao> {
  return ok(await supabase.from('transacoes').select('*').eq('id', id).single()) as Transacao;
}

export async function contarTransacoes(inicio: DataISO, fim: DataISO): Promise<number> {
  const r = await supabase.from('transacoes').select('id', { count: 'exact', head: true }).gte('data', inicio).lte('data', fim);
  if (r.error) throw r.error;
  return r.count ?? 0;
}

export type NovaTransacao = Omit<Transacao, 'id' | 'conta_id' | 'fitid' | 'categoria_auto'> &
  Partial<Pick<Transacao, 'fitid' | 'categoria_auto'>>;

export async function criarTransacoes(lista: NovaTransacao[]) {
  if (!lista.length) return;
  // envia em lotes para não estourar o tamanho da requisição
  for (let i = 0; i < lista.length; i += 500) ok(await supabase.from('transacoes').insert(lista.slice(i, i + 500)));
}

export async function atualizarTransacao(id: string, campos: Partial<Omit<Transacao, 'id'>>) {
  ok(await supabase.from('transacoes').update(campos).eq('id', id));
}

export async function excluirTransacao(id: string) {
  ok(await supabase.from('transacoes').delete().eq('id', id));
}

// ---------------------------------------------------------------- Fontes de renda
export async function listarFontes(): Promise<FonteRenda[]> {
  return ok(await supabase.from('fontes_renda').select('*').order('criado_em')) as FonteRenda[];
}
/** Salva a fonte e devolve o id. A primeira fonte cadastrada vira a principal automaticamente. */
export async function salvarFonte(f: Omit<FonteRenda, 'id' | 'principal'> & { id?: string }): Promise<string> {
  if (f.id) {
    ok(await supabase.from('fontes_renda').update(f).eq('id', f.id));
    return f.id;
  }
  const existentes = await listarFontes();
  const criada = ok(await supabase.from('fontes_renda').insert(f).select('id').single()) as { id: string };
  if (!existentes.some((x) => x.principal)) await definirRendaPrincipal(criada.id);
  return criada.id;
}
export async function excluirFonte(id: string) {
  ok(await supabase.from('fontes_renda').delete().eq('id', id));
  // se a principal foi excluída, a próxima ativa assume
  const restantes = await listarFontes();
  if (restantes.length && !restantes.some((x) => x.principal)) {
    await definirRendaPrincipal((restantes.find((x) => x.ativa) ?? restantes[0]).id);
  }
}
export async function definirRendaPrincipal(id: string) {
  ok(await supabase.rpc('definir_renda_principal', { p_id: id }));
}

// ---------------------------------------------------------------- Categorias próprias
export async function listarCategoriasProprias(): Promise<CategoriaPropria[]> {
  return ok(await supabase.from('categorias').select('id, nome, tipo, cor, icone').order('nome')) as CategoriaPropria[];
}
export async function criarCategoria(c: Omit<CategoriaPropria, 'id'>): Promise<string> {
  return (ok(await supabase.from('categorias').insert({ ...c, nome: c.nome.trim() }).select('id').single()) as { id: string }).id;
}
export async function atualizarCategoria(id: string, c: Partial<Omit<CategoriaPropria, 'id' | 'tipo'>>) {
  ok(await supabase.from('categorias').update(c.nome ? { ...c, nome: c.nome.trim() } : c).eq('id', id));
}
/** Movimentações da categoria vão para "Outros" e o limite é removido (resposta 4). */
export async function excluirCategoria(id: string) {
  ok(await supabase.rpc('excluir_categoria', { p_id: id }));
}
export async function contarUsoCategoria(id: string): Promise<number> {
  const r = await supabase.from('transacoes').select('id', { count: 'exact', head: true }).eq('categoria', id);
  if (r.error) throw r.error;
  return r.count ?? 0;
}

// ---------------------------------------------------------------- Limites do orçamento
export async function listarLimites(): Promise<Limite[]> {
  return ok(await supabase.from('limites').select('*')) as Limite[];
}
/** Limites salvos, no formato usado pelo cálculo (centavos ou { percentual }). */
export function definicoesDeLimites(lista: Limite[]): Record<string, DefinicaoLimite> {
  return Object.fromEntries(
    lista.map((l) => [l.categoria, l.percentual != null ? { percentual: Number(l.percentual) } : l.valor_centavos]),
  );
}

/**
 * Cria ou altera limites (categoria → centavos ou { percentual }).
 * Para limites em %, `rendaPrincipal_centavos` serve só para guardar o valor equivalente de referência.
 */
export async function salvarLimites(valores: Record<string, DefinicaoLimite>, rendaPrincipal_centavos = 0) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Não autenticado');
  const linhas = Object.entries(valores).map(([categoria, def]) => ({
    user_id: u.user!.id,
    categoria,
    valor_centavos: resolverLimite(def, rendaPrincipal_centavos),
    percentual: typeof def === 'object' ? def.percentual : null,
    atualizado_em: new Date().toISOString(),
  }));
  if (linhas.length) ok(await supabase.from('limites').upsert(linhas, { onConflict: 'user_id,categoria' }));
}

// ---------------------------------------------------------------- Recorrências
export async function listarRecorrencias(): Promise<Recorrencia[]> {
  return ok(await supabase.from('recorrencias').select('*').order('dia_vencimento')) as Recorrencia[];
}
export async function salvarRecorrencia(r: Omit<Recorrencia, 'id'> & { id?: string }) {
  if (r.id) {
    ok(await supabase.from('recorrencias').update(r).eq('id', r.id));
    // contas futuras ainda pendentes são regeneradas com os novos dados
    ok(await supabase.from('contas').delete().eq('recorrencia_id', r.id).eq('status', 'pendente').gte('vencimento', hojeISO()));
  } else ok(await supabase.from('recorrencias').insert(r));
}
export async function excluirRecorrencia(id: string) {
  // contas pendentes geradas por ela também saem; as pagas ficam no histórico
  ok(await supabase.from('contas').delete().eq('recorrencia_id', id).eq('status', 'pendente'));
  ok(await supabase.from('recorrencias').delete().eq('id', id));
}

/** Quantos meses à frente as recorrências viram contas pendentes. */
const MESES_MATERIALIZADOS = 2;

/**
 * Garante que cada recorrência ativa tenha sua conta pendente no mês atual e no próximo,
 * para que entre nas notificações (RN002) e possa ser paga.
 */
export async function materializarRecorrencias(): Promise<void> {
  const recs = (await listarRecorrencias()).filter((r) => r.ativa);
  if (!recs.length) return;
  const existentes = ok(
    await supabase.from('contas').select('recorrencia_id, vencimento').not('recorrencia_id', 'is', null),
  ) as { recorrencia_id: string; vencimento: string }[];
  const ja = new Set(existentes.map((c) => `${c.recorrencia_id}|${c.vencimento}`));
  const hoje = startOfMonth(new Date());
  const novas: Omit<Conta, 'id' | 'pago_em' | 'financiamento_id' | 'parcela_numero' | 'juros_centavos' | 'amortizacao_centavos'>[] = [];
  for (const r of recs) {
    for (let m = 0; m < MESES_MATERIALIZADOS; m++) {
      const mes = addMonths(hoje, m);
      const venc = paraISO(dataNoMes(mes.getFullYear(), mes.getMonth(), r.dia_vencimento));
      if (venc < r.inicio || (r.fim && venc > r.fim)) continue;
      if (ja.has(`${r.id}|${venc}`)) continue;
      novas.push({
        descricao: r.descricao,
        valor_centavos: r.valor_centavos,
        categoria: r.categoria,
        vencimento: venc,
        status: 'pendente',
        recorrencia_id: r.id,
      });
    }
  }
  if (novas.length) ok(await supabase.from('contas').insert(novas));
}

// ---------------------------------------------------------------- Contas a pagar
export async function listarContas(filtro?: { status?: 'pendente' | 'paga'; ate?: DataISO }): Promise<Conta[]> {
  let q = supabase.from('contas').select('*').order('vencimento', { ascending: true });
  if (filtro?.status) q = q.eq('status', filtro.status);
  if (filtro?.ate) q = q.lte('vencimento', filtro.ate);
  return ok(await q) as Conta[];
}
export async function obterConta(id: string): Promise<Conta> {
  return ok(await supabase.from('contas').select('*').eq('id', id).single()) as Conta;
}
export async function salvarConta(c: {
  id?: string;
  descricao: string;
  valor_centavos: number;
  categoria: CategoriaId;
  vencimento: DataISO;
}) {
  if (c.id) ok(await supabase.from('contas').update(c).eq('id', c.id));
  else ok(await supabase.from('contas').insert(c));
}
export async function excluirConta(id: string) {
  ok(await supabase.from('contas').delete().eq('id', id));
}
export async function pagarConta(id: string, valor_centavos: number, data: DataISO = hojeISO()) {
  ok(await supabase.rpc('pagar_conta', { p_conta_id: id, p_valor_centavos: valor_centavos, p_data: data }));
}
/** Desfaz o pagamento: apaga a transação (o gatilho do banco volta a conta para pendente). */
export async function desfazerPagamento(contaId: string) {
  ok(await supabase.from('transacoes').delete().eq('conta_id', contaId));
}

// ---------------------------------------------------------------- Financiamentos
export async function listarFinanciamentos(): Promise<Financiamento[]> {
  return ok(await supabase.from('financiamentos').select('*').order('criado_em')) as Financiamento[];
}
export async function criarFinanciamento(f: Omit<Financiamento, 'id'>) {
  const criado = ok(await supabase.from('financiamentos').insert(f).select('id').single()) as { id: string };
  const parcelas = calcularParcelas(f).map((p) => ({
    descricao: `${f.descricao} (${p.numero}/${f.num_parcelas})`,
    valor_centavos: p.valor_centavos,
    categoria: 'financiamento' as const,
    vencimento: p.vencimento,
    financiamento_id: criado.id,
    parcela_numero: p.numero,
    juros_centavos: p.juros_centavos,
    amortizacao_centavos: p.amortizacao_centavos,
  }));
  try {
    for (let i = 0; i < parcelas.length; i += 500) ok(await supabase.from('contas').insert(parcelas.slice(i, i + 500)));
  } catch (e) {
    await supabase.from('financiamentos').delete().eq('id', criado.id);
    throw e;
  }
}
export async function excluirFinanciamento(id: string) {
  // As parcelas (contas) caem por cascade; as TRANSAÇÕES já pagas permanecem
  // no histórico, apenas sem vínculo (conta_id = null).
  ok(await supabase.from('financiamentos').delete().eq('id', id));
}

// ---------------------------------------------------------------- Relatórios
export async function listarRelatorios(): Promise<Relatorio[]> {
  return ok(await supabase.from('relatorios').select('*').order('criado_em', { ascending: false })) as Relatorio[];
}
export async function obterRelatorio(id: string): Promise<Relatorio> {
  return ok(await supabase.from('relatorios').select('*').eq('id', id).single()) as Relatorio;
}
export async function salvarRelatorio(r: Omit<Relatorio, 'id' | 'criado_em'>): Promise<string> {
  return (ok(await supabase.from('relatorios').insert(r).select('id').single()) as { id: string }).id;
}
export async function excluirRelatorio(id: string) {
  ok(await supabase.from('relatorios').delete().eq('id', id));
}
export async function existeRelatorioAgendado(inicio: DataISO): Promise<boolean> {
  const r = await supabase.from('relatorios').select('id').eq('agendado', true).eq('inicio', inicio).limit(1);
  return (ok(r) as unknown[]).length > 0;
}

// ---------------------------------------------------------------- Conta do usuário
export async function excluirMinhaConta() {
  ok(await supabase.rpc('excluir_minha_conta'));
}
