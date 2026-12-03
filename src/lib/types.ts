import type { CategoriaId } from './categorias';

export type TipoTransacao = 'receita' | 'despesa';
export type OrigemTransacao = 'manual' | 'csv' | 'ofx' | 'conta' | 'renda';
export type TipoPeriodo = 'semanal' | 'mensal' | 'anual' | 'ciclo';

/** Datas trafegam como 'yyyy-MM-dd' (sem fuso). */
export type DataISO = string;

export interface Perfil {
  id: string;
  nome: string;
  saldo_inicial_centavos: number;
  saldo_inicial_data: DataISO | null;
  relatorio_mensal_auto: boolean;
}

export interface FonteRenda {
  id: string;
  descricao: string;
  valor_centavos: number;
  dia_recebimento: number;
  ativa: boolean;
  /** Define o ciclo do orçamento (resposta 9). No máximo uma por usuário. */
  principal: boolean;
}

export interface CategoriaPropria {
  id: string;
  nome: string;
  tipo: TipoTransacao;
  cor: string;
  icone: string;
}

export interface Limite {
  id: string;
  categoria: CategoriaId;
  /** Valor em reais; se `percentual` estiver preenchido, é só o valor calculado quando foi salvo. */
  valor_centavos: number;
  /** % da renda principal (0–100). Quando preenchido, o limite acompanha a renda. */
  percentual: number | null;
  atualizado_em: string;
}

export interface LimiteRelatorio {
  categoria: CategoriaId;
  limite_centavos: number;
  gasto_centavos: number;
}

export interface Recorrencia {
  id: string;
  descricao: string;
  valor_centavos: number;
  categoria: CategoriaId;
  dia_vencimento: number;
  inicio: DataISO;
  fim: DataISO | null;
  ativa: boolean;
}

export interface Financiamento {
  id: string;
  descricao: string;
  valor_financiado_centavos: number;
  taxa_juros: number;
  taxa_periodo: 'mensal' | 'anual';
  num_parcelas: number;
  sistema: 'price' | 'sac';
  primeiro_vencimento: DataISO;
}

export interface Conta {
  id: string;
  descricao: string;
  valor_centavos: number;
  categoria: CategoriaId;
  vencimento: DataISO;
  status: 'pendente' | 'paga';
  pago_em: DataISO | null;
  recorrencia_id: string | null;
  financiamento_id: string | null;
  parcela_numero: number | null;
  juros_centavos: number | null;
  amortizacao_centavos: number | null;
}

export interface Transacao {
  id: string;
  tipo: TipoTransacao;
  valor_centavos: number;
  categoria: CategoriaId;
  descricao: string;
  data: DataISO;
  origem: OrigemTransacao;
  conta_id: string | null;
  fitid: string | null;
  categoria_auto: boolean;
}

export interface TotalCategoria {
  categoria: CategoriaId;
  tipo: TipoTransacao;
  total_centavos: number;
}

export interface Relatorio {
  id: string;
  tipo_periodo: TipoPeriodo;
  inicio: DataISO;
  fim: DataISO;
  total_receitas_centavos: number;
  total_despesas_centavos: number;
  resultado_centavos: number;
  qtd_transacoes: number;
  por_categoria: TotalCategoria[];
  agendado: boolean;
  criado_em: string;
  /** Só no relatório do ciclo: limites e gastos por categoria. */
  limites?: LimiteRelatorio[] | null;
  renda_centavos?: number | null;
}
