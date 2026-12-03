import AsyncStorage from '@react-native-async-storage/async-storage';
import { subDays } from 'date-fns';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { deISO, formatarData, formatarMesAno } from './datas';
import { formatarReais } from './dinheiro';
import type { Conta } from './types';

/**
 * Notificações LOCAIS agendadas no aparelho (RF003).
 * O Expo Go não suporta push remoto no Android; as locais funcionam igual para o
 * usuário, inclusive com o app fechado e sem internet (RNF007).
 *
 * Regras (respostas 9 e 6):
 *  - aviso 7 dias antes e 1 dia antes do vencimento, às 9h (prazo fixo);
 *  - conta cadastrada com menos de 7 dias: só o aviso de 1 dia;
 *  - vence hoje ou amanhã no momento do cadastro: aviso imediato.
 */

export const HORA_AVISO = 9;
export const CANAL_NOTIFICACOES = 'vencimentos';
const CANAL = CANAL_NOTIFICACOES;
/** Notificação imediata no nosso canal (importância alta) em vez do canal padrão do Expo. */
export const IMEDIATA = { channelId: CANAL_NOTIFICACOES };
/** iOS só guarda 64 notificações agendadas; reservamos folga. */
const LIMITE_AGENDADAS = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function prepararNotificacoes(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Vencimentos, limites e alertas',
      importance: AndroidImportance.HIGH,
    });
  }
  const atual = await Notifications.getPermissionsAsync();
  if (atual.granted) return true;
  const pedido = await Notifications.requestPermissionsAsync();
  return pedido.granted;
}

function quandoAvisar(vencimentoISO: string, diasAntes: number): Date {
  const d = subDays(deISO(vencimentoISO), diasAntes);
  d.setHours(HORA_AVISO, 0, 0, 0);
  return d;
}

/** Cancela e reagenda todos os avisos de contas pendentes. Chamar sempre que as contas mudarem. */
export async function reagendarAvisos(contasPendentes: Conta[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const agendadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    agendadas
      .filter((n) => n.content.data?.tipo === 'vencimento')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  const agora = Date.now();
  const avisos: { quando: Date; conta: Conta; dias: 7 | 1 }[] = [];
  for (const c of contasPendentes) {
    for (const dias of [7, 1] as const) {
      const quando = quandoAvisar(c.vencimento, dias);
      if (quando.getTime() > agora) avisos.push({ quando, conta: c, dias });
    }
  }
  avisos.sort((a, b) => a.quando.getTime() - b.quando.getTime());

  for (const { quando, conta, dias } of avisos.slice(0, LIMITE_AGENDADAS)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: dias === 7 ? 'Conta vence em 7 dias' : 'Conta vence amanhã',
        body: `${conta.descricao} — ${formatarReais(conta.valor_centavos)} — vence em ${formatarData(conta.vencimento)}`,
        data: { tipo: 'vencimento', contaId: conta.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quando, channelId: CANAL },
    });
  }
}

/** Aviso imediato quando a conta é cadastrada já vencendo hoje/amanhã. */
export async function avisarSeUrgente(conta: Pick<Conta, 'id' | 'descricao' | 'valor_centavos' | 'vencimento'>) {
  if (Platform.OS === 'web') return;
  const amanha9h = quandoAvisar(conta.vencimento, 1);
  if (amanha9h.getTime() > Date.now()) return; // o aviso de 1 dia ainda vai acontecer
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  if (deISO(conta.vencimento).getTime() < hoje.getTime()) return; // já venceu
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Conta vencendo!',
      body: `${conta.descricao} — ${formatarReais(conta.valor_centavos)} — vence em ${formatarData(conta.vencimento)}`,
      data: { tipo: 'urgente', contaId: conta.id },
    },
    trigger: IMEDIATA, // canal de alta prioridade: aparece como banner no Android
  });
}

/**
 * RN005 / resposta 9: notificação no celular quando a projeção indica que as
 * despesas previstas superam as receitas previstas num mês. Avisa uma vez por mês projetado.
 */
export async function avisarRiscoFinanceiro(mesesEmRisco: { mes: Date; deficit_centavos: number }[]) {
  if (Platform.OS === 'web' || !mesesEmRisco.length) return;
  const CHAVE = 'drfinanca:riscos-avisados';
  let avisados: string[] = [];
  try {
    avisados = JSON.parse((await AsyncStorage.getItem(CHAVE)) ?? '[]');
  } catch {}
  const novos = mesesEmRisco.filter((m) => !avisados.includes(m.mes.toISOString().slice(0, 7)));
  if (!novos.length) return;
  const primeiro = novos[0];
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Alerta de risco financeiro',
      body:
        `Em ${formatarMesAno(primeiro.mes)} suas despesas previstas superam as receitas em ${formatarReais(primeiro.deficit_centavos)}.` +
        (novos.length > 1 ? ` Outros ${novos.length - 1} mês(es) também estão em risco.` : ''),
      data: { tipo: 'risco' },
    },
    trigger: IMEDIATA, // canal de alta prioridade: aparece como banner no Android
  });
  const atualizados = [...avisados, ...novos.map((m) => m.mes.toISOString().slice(0, 7))].slice(-24);
  await AsyncStorage.setItem(CHAVE, JSON.stringify(atualizados));
}

export async function cancelarTodas() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem('drfinanca:riscos-avisados');
}
