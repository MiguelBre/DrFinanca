import { endOfMonth, startOfMonth } from 'date-fns';

import { categoria } from './categorias';
import { formatarMesAno, hojeISO, paraISO } from './datas';
import { formatarReais } from './dinheiro';
import type { Projecao } from './projecao';
import type { Conta, Perfil, Transacao } from './types';

/**
 * Sugestões para melhorar a saúde financeira — REGRAS FIXAS (resposta 24).
 * Não são recomendações de investimento.
 */
export interface Dica {
  id: string;
  nivel: 'perigo' | 'alerta' | 'info';
  titulo: string;
  texto: string;
}

export function gerarDicas(p: {
  hoje: Date;
  perfil: Perfil | null;
  transacoes: Transacao[];
  contasPendentes: Conta[];
  projecao: Projecao | null;
  temFonteRenda: boolean;
}): Dica[] {
  const dicas: Dica[] = [];
  const hoje = hojeISO();
  const ini = paraISO(startOfMonth(p.hoje));
  const fim = paraISO(endOfMonth(p.hoje));

  // 1. Contas vencidas
  const vencidas = p.contasPendentes.filter((c) => c.vencimento < hoje);
  if (vencidas.length) {
    const total = vencidas.reduce((s, c) => s + c.valor_centavos, 0);
    dicas.push({
      id: 'vencidas',
      nivel: 'perigo',
      titulo: `${vencidas.length} conta(s) vencida(s)`,
      texto: `Total de ${formatarReais(total)} em atraso. Pague o quanto antes para evitar juros e multas.`,
    });
  }

  // 2. Risco de endividamento (RN005)
  const emRisco = p.projecao?.meses.filter((m) => m.risco) ?? [];
  if (emRisco.length) {
    const m = emRisco[0];
    dicas.push({
      id: 'risco',
      nivel: 'perigo',
      titulo: 'Risco de endividamento',
      texto: `Em ${formatarMesAno(m.mes)} as despesas previstas superam as receitas em ${formatarReais(
        m.despesas_centavos - m.receitas_centavos,
      )}. Reveja gastos variáveis ou adie compras não essenciais.`,
    });
  }

  // 3. Categoria dominante no mês
  const despesasMes = p.transacoes.filter((t) => t.tipo === 'despesa' && t.data >= ini && t.data <= fim);
  const totalDesp = despesasMes.reduce((s, t) => s + t.valor_centavos, 0);
  if (totalDesp > 0) {
    const porCat = new Map<string, number>();
    despesasMes.forEach((t) => porCat.set(t.categoria, (porCat.get(t.categoria) ?? 0) + t.valor_centavos));
    const [catTop, valTop] = [...porCat.entries()].sort((a, b) => b[1] - a[1])[0];
    const frac = valTop / totalDesp;
    if (frac >= 0.35 && catTop !== 'moradia' && catTop !== 'financiamento') {
      dicas.push({
        id: 'categoria',
        nivel: 'alerta',
        titulo: `${categoria(catTop).nome} pesa no orçamento`,
        texto: `${(frac * 100).toFixed(0)}% das despesas deste mês foram com ${categoria(catTop).nome.toLowerCase()}. Defina um limite para essa categoria.`,
      });
    }
  }

  // 4. Gasto variável acima da média
  if (p.projecao && p.projecao.media_variavel_centavos > 0) {
    const variavelMes = despesasMes.filter((t) => !t.conta_id).reduce((s, t) => s + t.valor_centavos, 0);
    const media = p.projecao.media_variavel_centavos;
    if (variavelMes > media * 1.2) {
      dicas.push({
        id: 'variavel',
        nivel: 'alerta',
        titulo: 'Gastos acima do normal',
        texto: `Seus gastos variáveis neste mês (${formatarReais(variavelMes)}) já passaram ${(
          (variavelMes / media - 1) *
          100
        ).toFixed(0)}% da sua média dos últimos meses (${formatarReais(media)}).`,
      });
    }
  }

  // 5. Comprometimento da renda com contas fixas
  const mesAtual = p.projecao?.meses[0];
  if (mesAtual && mesAtual.receitas_centavos > 0) {
    const frac = mesAtual.despesas_fixas_centavos / mesAtual.receitas_centavos;
    if (frac > 0.5) {
      dicas.push({
        id: 'fixas',
        nivel: 'alerta',
        titulo: 'Muitas contas fixas',
        texto: `As contas fixas consomem ${(frac * 100).toFixed(0)}% da sua renda. O recomendado é manter abaixo de 50%.`,
      });
    }
  }

  // 6. Configuração incompleta
  if (!p.temFonteRenda) {
    dicas.push({
      id: 'renda',
      nivel: 'info',
      titulo: 'Cadastre uma fonte de renda',
      texto: 'Sem ao menos uma fonte de renda não é possível calcular projeções nem gerar relatórios.',
    });
  }
  if (p.perfil && !p.perfil.saldo_inicial_data) {
    dicas.push({
      id: 'saldo',
      nivel: 'info',
      titulo: 'Informe seu saldo inicial',
      texto: 'Com o saldo atual da sua conta, o app consegue prever quanto você terá nos próximos meses.',
    });
  }

  // 7. Mês positivo
  if (mesAtual && !mesAtual.risco && mesAtual.resultado_centavos > 0 && !dicas.some((d) => d.nivel === 'perigo')) {
    dicas.push({
      id: 'sobra',
      nivel: 'info',
      titulo: 'Mês no azul',
      texto: `A previsão é sobrar ${formatarReais(mesAtual.resultado_centavos)} este mês. Separar parte da sobra ajuda a formar uma reserva para imprevistos.`,
    });
  }
  return dicas;
}
