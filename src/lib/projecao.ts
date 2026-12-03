import { addMonths, endOfMonth, startOfMonth, subMonths } from 'date-fns';

import { dataNoMes, paraISO } from './datas';
import type { Conta, FonteRenda, Recorrencia, Transacao } from './types';

/**
 * Projeção financeira — opção (b) da resposta 23:
 *   receitas previstas = fontes de renda ativas (mensais)
 *   despesas previstas = contas pendentes do mês (inclui parcelas de financiamento)
 *                      + recorrências ainda não materializadas no mês
 *                      + MÉDIA dos gastos variáveis dos últimos 3 meses fechados
 * Gastos variáveis = despesas que NÃO vieram de uma conta (conta_id nulo).
 * RN005: alerta de risco quando despesas previstas > receitas previstas no mês
 * (o saldo em conta é desprezado — resposta 21).
 */

export const MESES_HISTORICO = 3;
/** Deve ser igual a MESES_MATERIALIZADOS em db.ts. */
const MESES_MATERIALIZADOS = 2;
export const MESES_PROJECAO = 6;

export interface MesProjetado {
  mes: Date;
  inicio: string;
  fim: string;
  receitas_centavos: number;
  despesas_fixas_centavos: number; // contas + recorrências
  despesas_variaveis_centavos: number; // média histórica
  despesas_centavos: number;
  resultado_centavos: number;
  saldo_acumulado_centavos: number;
  risco: boolean;
}

export interface Projecao {
  meses: MesProjetado[];
  media_variavel_centavos: number;
  meses_com_historico: number;
}

export function calcularProjecao(params: {
  hoje: Date;
  fontes: FonteRenda[];
  contasPendentes: Conta[];
  recorrencias: Recorrencia[];
  transacoes: Transacao[]; // ao menos os últimos MESES_HISTORICO meses
  saldoAtual_centavos: number;
}): Projecao {
  const { hoje, fontes, contasPendentes, recorrencias, transacoes } = params;

  // Média dos gastos variáveis nos meses fechados que têm histórico
  const inicioAtual = startOfMonth(hoje);
  let somaVariavel = 0;
  let mesesComHistorico = 0;
  for (let k = 1; k <= MESES_HISTORICO; k++) {
    const ini = paraISO(startOfMonth(subMonths(inicioAtual, k)));
    const fim = paraISO(endOfMonth(subMonths(inicioAtual, k)));
    const doMes = transacoes.filter((t) => t.data >= ini && t.data <= fim);
    if (!doMes.length) continue;
    mesesComHistorico++;
    somaVariavel += doMes.filter((t) => t.tipo === 'despesa' && !t.conta_id).reduce((s, t) => s + t.valor_centavos, 0);
  }
  const mediaVariavel = mesesComHistorico ? Math.round(somaVariavel / mesesComHistorico) : 0;

  const receitaMensal = fontes.filter((f) => f.ativa).reduce((s, f) => s + f.valor_centavos, 0);
  const meses: MesProjetado[] = [];
  let saldo = params.saldoAtual_centavos;

  for (let m = 0; m < MESES_PROJECAO; m++) {
    const mes = addMonths(inicioAtual, m);
    const ini = paraISO(startOfMonth(mes));
    const fim = paraISO(endOfMonth(mes));

    // contas vencidas e não pagas entram no mês corrente
    const contasMes = contasPendentes.filter((c) => (m === 0 || c.vencimento >= ini) && c.vencimento <= fim);
    let fixas = contasMes.reduce((s, c) => s + c.valor_centavos, 0);

    // Recorrências viram contas reais só nos próximos MESES_MATERIALIZADOS meses
    // (ver db.materializarRecorrencias); depois disso entram aqui de forma "virtual".
    if (m >= MESES_MATERIALIZADOS) {
      for (const r of recorrencias) {
        if (!r.ativa) continue;
        const venc = paraISO(dataNoMes(mes.getFullYear(), mes.getMonth(), r.dia_vencimento));
        if (venc < r.inicio || (r.fim && venc > r.fim)) continue;
        if (!contasMes.some((c) => c.recorrencia_id === r.id)) fixas += r.valor_centavos;
      }
    }

    let variavel = mediaVariavel;
    let receitas = receitaMensal;
    let aindaVaiAcontecer: number; // efeito no saldo do que falta acontecer no mês
    if (m === 0) {
      // Mês corrente: soma o realizado com o que ainda falta, sem contar duas vezes.
      const doMes = transacoes.filter((t) => t.data >= ini && t.data <= fim);
      const gastoVariavel = doMes.filter((t) => t.tipo === 'despesa' && !t.conta_id).reduce((s, t) => s + t.valor_centavos, 0);
      const pagas = doMes.filter((t) => t.tipo === 'despesa' && t.conta_id).reduce((s, t) => s + t.valor_centavos, 0);
      const recebidas = doMes.filter((t) => t.tipo === 'receita').reduce((s, t) => s + t.valor_centavos, 0);
      const pendentes = fixas;
      variavel = Math.max(mediaVariavel, gastoVariavel);
      receitas = Math.max(receitaMensal, recebidas);
      fixas = pendentes + pagas;
      aindaVaiAcontecer = receitas - recebidas - pendentes - (variavel - gastoVariavel);
    } else {
      aindaVaiAcontecer = receitas - fixas - variavel;
    }

    const despesas = fixas + variavel;
    const resultado = receitas - despesas;
    saldo += aindaVaiAcontecer; // o saldo atual já reflete o que foi realizado
    meses.push({
      mes,
      inicio: ini,
      fim,
      receitas_centavos: receitas,
      despesas_fixas_centavos: fixas,
      despesas_variaveis_centavos: variavel,
      despesas_centavos: despesas,
      resultado_centavos: resultado,
      saldo_acumulado_centavos: saldo,
      risco: despesas > receitas,
    });
  }
  return { meses, media_variavel_centavos: mediaVariavel, meses_com_historico: mesesComHistorico };
}

/** Saldo atual = saldo inicial + movimentações a partir da data do saldo inicial. */
export function calcularSaldoAtual(saldoInicial: number, dataSaldo: string | null, transacoes: Transacao[]): number {
  return transacoes
    .filter((t) => !dataSaldo || t.data > dataSaldo)
    .reduce((s, t) => s + (t.tipo === 'receita' ? t.valor_centavos : -t.valor_centavos), saldoInicial);
}
