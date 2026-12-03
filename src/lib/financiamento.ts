import { addMonths } from 'date-fns';

import { deISO, paraISO } from './datas';
import type { DataISO } from './types';

export interface Parcela {
  numero: number;
  vencimento: DataISO;
  valor_centavos: number;
  juros_centavos: number;
  amortizacao_centavos: number;
  saldo_devedor_centavos: number;
}

/** Converte taxa anual em mensal equivalente (juros compostos). Entrada/saída em %. */
export function taxaMensal(taxa: number, periodo: 'mensal' | 'anual'): number {
  if (periodo === 'mensal') return taxa;
  return (Math.pow(1 + taxa / 100, 1 / 12) - 1) * 100;
}

/**
 * Calcula as parcelas de um financiamento.
 * - Price: parcelas iguais. PMT = PV · i / (1 − (1+i)^−n)
 * - SAC: amortização constante, parcelas decrescentes.
 * Trabalha em centavos; a última parcela absorve a diferença de arredondamento.
 */
export function calcularParcelas(params: {
  valor_financiado_centavos: number;
  taxa_juros: number;
  taxa_periodo: 'mensal' | 'anual';
  num_parcelas: number;
  sistema: 'price' | 'sac';
  primeiro_vencimento: DataISO;
}): Parcela[] {
  const { valor_financiado_centavos: pv, num_parcelas: n, sistema } = params;
  const i = taxaMensal(params.taxa_juros, params.taxa_periodo) / 100;
  const primeiro = deISO(params.primeiro_vencimento);
  const parcelas: Parcela[] = [];
  let saldo = pv;

  const pmtPrice = i === 0 ? pv / n : (pv * i) / (1 - Math.pow(1 + i, -n));
  const amortSac = pv / n;

  for (let k = 1; k <= n; k++) {
    const juros = Math.round(saldo * i);
    let amortizacao: number;
    if (sistema === 'price') {
      amortizacao = Math.round(pmtPrice) - juros;
    } else {
      amortizacao = Math.round(amortSac);
    }
    if (k === n) amortizacao = saldo; // fecha o saldo exatamente
    saldo -= amortizacao;
    parcelas.push({
      numero: k,
      vencimento: paraISO(addMonths(primeiro, k - 1)),
      valor_centavos: amortizacao + juros,
      juros_centavos: juros,
      amortizacao_centavos: amortizacao,
      saldo_devedor_centavos: saldo,
    });
  }
  return parcelas;
}
