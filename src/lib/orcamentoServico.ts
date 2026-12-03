import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { categoria, categoriasComLimite } from './categorias';
import { deISO } from './datas';
import { definicoesDeLimites, listarContas, listarFontes, listarLimites, listarRelatorios, listarTransacoes, salvarRelatorio } from './db';
import { formatarReais } from './dinheiro';
import { CANAL_NOTIFICACOES, HORA_AVISO, IMEDIATA } from './notificacoes';
import {
  calcularOrcamento,
  cicloDe,
  descreverUso,
  resumoVespera,
  tituloEstouro,
  transicoesDeAlerta,
  type DefinicaoLimite,
  type EstadoLimite,
  type Orcamento,
} from './orcamento';
import { agregar } from './relatorios';
import type { FonteRenda } from './types';

/** Carrega tudo o que o orçamento precisa e calcula o ciclo atual (ou outro, com `deslocamento`). */
export async function carregarOrcamento(deslocamento = 0, hoje = new Date()): Promise<{
  orcamento: Orcamento | null;
  principal: FonteRenda | null;
  /** Definição de cada limite (centavos ou { percentual }) — para a tela de edição. */
  limites: Record<string, DefinicaoLimite>;
}> {
  const [fontes, limitesLista] = await Promise.all([listarFontes(), listarLimites()]);
  const principal = fontes.find((f) => f.principal) ?? null;
  const limites = definicoesDeLimites(limitesLista);
  if (!principal) return { orcamento: null, principal: null, limites };
  const ciclo = cicloDe(hoje, principal.dia_recebimento, deslocamento);
  // Contas pendentes que vencem até o fim do ciclo ficam reservadas no limite (decisão de 03/12/2026).
  // Ciclos já encerrados (deslocamento < 0) usam só o que foi gasto; no ciclo atual entram também as atrasadas.
  const [transacoes, pendentes] = await Promise.all([
    listarTransacoes(ciclo.inicio, ciclo.fim),
    deslocamento < 0 ? Promise.resolve([]) : listarContas({ status: 'pendente', ate: ciclo.fim }),
  ]);
  const contasAVencer = deslocamento === 0 ? pendentes : pendentes.filter((c) => c.vencimento >= ciclo.inicio);
  const orcamento = calcularOrcamento({
    contasAVencer,
    ciclo,
    rendaPrincipal_centavos: principal.valor_centavos,
    transacoes,
    limites,
    categoriasDespesa: categoriasComLimite().map((c) => c.id),
  });
  return { orcamento, principal, limites };
}

// ---------------------------------------------------------------------------
// Alertas de limite (80% e 100%)
// Guarda o último estado de cada categoria no ciclo e avisa quando o estado SOBE.
// Se uma correção baixar o gasto, o aviso "rearma" (ver transicoesDeAlerta).
// ---------------------------------------------------------------------------
const CHAVE_ESTADOS = 'drfinanca:estados-limite';

interface EstadosSalvos {
  ciclo: string;
  estados: Record<string, EstadoLimite>;
}

export async function verificarAlertasLimite(o: Orcamento) {
  if (Platform.OS === 'web') return;
  let salvos: EstadosSalvos | null = null;
  try {
    salvos = JSON.parse((await AsyncStorage.getItem(CHAVE_ESTADOS)) ?? 'null');
  } catch {}
  // ciclo novo: começa do zero
  const anteriores = salvos && salvos.ciclo === o.ciclo.inicio ? salvos.estados : {};
  const { alertas, estados } = transicoesDeAlerta(anteriores, o.itens);

  for (const i of alertas) {
    const nome = categoria(i.categoria).nome;
    const conteudo =
      i.estado === 'ultrapassado'
        ? {
            title: tituloEstouro(i),
            body: `${descreverUso(i)} para um limite de ${formatarReais(i.limite_centavos)} — ${formatarReais(-i.saldo_centavos)} acima.`,
          }
        : {
            title: `${nome}: limite quase no fim`,
            body: `${Math.floor(i.percentual * 100)}% do limite de ${formatarReais(i.limite_centavos)} usado (${descreverUso(i).replace('Gasto de ', 'gasto de ')}). Restam ${formatarReais(i.saldo_centavos)} até ${deISO(o.ciclo.fim).toLocaleDateString('pt-BR')}.`,
          };
    await Notifications.scheduleNotificationAsync({
      content: { ...conteudo, data: { tipo: 'limite', categoria: i.categoria } },
      trigger: IMEDIATA, // canal de alta prioridade: aparece como banner no Android
    });
  }
  await AsyncStorage.setItem(CHAVE_ESTADOS, JSON.stringify({ ciclo: o.ciclo.inicio, estados } satisfies EstadosSalvos));
}

// ---------------------------------------------------------------------------
// Relatório da véspera do pagamento (substitui o relatório mensal — resposta 16)
// A notificação é local; por isso é REAGENDADA a cada mudança, com os números atuais.
// ---------------------------------------------------------------------------
export async function reagendarRelatorioVespera(o: Orcamento) {
  if (Platform.OS === 'web') return;
  const agendadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    agendadas
      .filter((n) => n.content.data?.tipo === 'vespera')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  const quando = deISO(o.ciclo.fim);
  quando.setHours(HORA_AVISO, 0, 0, 0);
  if (quando.getTime() <= Date.now()) return;
  const { titulo, corpo } = resumoVespera(o);
  await Notifications.scheduleNotificationAsync({
    content: { title: titulo, body: corpo, data: { tipo: 'vespera', ciclo: o.ciclo.inicio } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quando, channelId: CANAL_NOTIFICACOES },
  });
}

/**
 * Salva na conta o relatório do ciclo que terminou (resposta 16 + 25: fica salvo).
 * Só gera se o ciclo teve ao menos uma movimentação (RN006).
 */
export async function processarRelatorioCiclo(hoje = new Date()): Promise<string | null> {
  const { orcamento: anterior } = await carregarOrcamento(-1, hoje);
  if (!anterior) return null;
  const relatorios = await listarRelatorios();
  if (relatorios.some((r) => r.tipo_periodo === 'ciclo' && r.inicio === anterior.ciclo.inicio)) return null;
  const transacoes = await listarTransacoes(anterior.ciclo.inicio, anterior.ciclo.fim);
  if (!transacoes.length) return null;
  const { receitas, despesas, porCategoria } = agregar(transacoes);
  return salvarRelatorio({
    tipo_periodo: 'ciclo',
    inicio: anterior.ciclo.inicio,
    fim: anterior.ciclo.fim,
    total_receitas_centavos: receitas,
    total_despesas_centavos: despesas,
    resultado_centavos: receitas - despesas,
    qtd_transacoes: transacoes.length,
    por_categoria: porCategoria,
    agendado: true,
    renda_centavos: anterior.renda_centavos,
    limites: anterior.itens.map((i) => ({ categoria: i.categoria, limite_centavos: i.limite_centavos, gasto_centavos: i.gasto_centavos })),
  });
}

/** Rodar após qualquer mudança em transações, contas pagas ou limites. */
// Uma sincronização por vez: duas chamadas seguidas não podem ler o mesmo estado
// antigo e mandar o mesmo aviso duas vezes.
let fila: Promise<void> = Promise.resolve();

export function sincronizarOrcamento(): Promise<void> {
  fila = fila.then(async () => {
    try {
      const { orcamento } = await carregarOrcamento();
      if (!orcamento) return;
      await verificarAlertasLimite(orcamento);
      await reagendarRelatorioVespera(orcamento);
    } catch (e) {
      console.warn('Falha ao sincronizar orçamento', e);
    }
  });
  return fila;
}
