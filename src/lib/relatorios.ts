import { categoria } from './categorias';
import { listarFontes, listarTransacoes } from './db';
import type { DataISO, Relatorio, TipoPeriodo, TotalCategoria, Transacao } from './types';

export type DadosRelatorio = Omit<Relatorio, 'id' | 'criado_em'>;

export function agregar(transacoes: Transacao[]): {
  receitas: number;
  despesas: number;
  porCategoria: TotalCategoria[];
} {
  const mapa = new Map<string, TotalCategoria>();
  let receitas = 0;
  let despesas = 0;
  for (const t of transacoes) {
    if (t.tipo === 'receita') receitas += t.valor_centavos;
    else despesas += t.valor_centavos;
    const k = `${t.tipo}|${t.categoria}`;
    const atual = mapa.get(k) ?? { categoria: t.categoria, tipo: t.tipo, total_centavos: 0 };
    atual.total_centavos += t.valor_centavos;
    mapa.set(k, atual);
  }
  const porCategoria = [...mapa.values()].sort((a, b) => b.total_centavos - a.total_centavos);
  return { receitas, despesas, porCategoria };
}

export class RelatorioIndisponivel extends Error {}

/**
 * Gera os dados do relatório de um período.
 * RN001: exige ao menos uma fonte de renda cadastrada.
 * RN006 / resposta 20: exige ao menos 1 entrada ou saída no período.
 */
export async function gerarRelatorio(tipo: TipoPeriodo, inicio: DataISO, fim: DataISO, agendado = false): Promise<DadosRelatorio> {
  const fontes = await listarFontes();
  if (!fontes.length) {
    throw new RelatorioIndisponivel('Cadastre ao menos uma fonte de renda (Perfil > Fontes de renda) para gerar relatórios.');
  }
  const transacoes = await listarTransacoes(inicio, fim);
  if (!transacoes.length) {
    throw new RelatorioIndisponivel('Não há movimentações neste período. Relatórios só podem ser gerados para períodos com ao menos uma entrada ou saída.');
  }
  const { receitas, despesas, porCategoria } = agregar(transacoes);
  return {
    tipo_periodo: tipo,
    inicio,
    fim,
    total_receitas_centavos: receitas,
    total_despesas_centavos: despesas,
    resultado_centavos: receitas - despesas,
    qtd_transacoes: transacoes.length,
    por_categoria: porCategoria,
    agendado,
  };
}

export function nomeCategoria(id: string) {
  return categoria(id).nome;
}
