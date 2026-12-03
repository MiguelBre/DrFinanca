import { listarContas, materializarRecorrencias } from './db';
import { reagendarAvisos } from './notificacoes';
import { processarRelatorioCiclo, sincronizarOrcamento } from './orcamentoServico';

/**
 * Rotina executada ao abrir o app e após mudanças em contas/recorrências:
 * 1. gera as contas do mês das despesas recorrentes;
 * 2. reagenda os avisos de vencimento (7 dias e 1 dia antes, às 9h);
 * 3. salva o relatório do ciclo que terminou e atualiza alertas de limite e o resumo da véspera.
 */
export async function sincronizarContas(): Promise<void> {
  await materializarRecorrencias();
  const pendentes = await listarContas({ status: 'pendente' });
  await reagendarAvisos(pendentes);
  // pagar/desfazer uma conta muda o gasto do ciclo
  await sincronizarOrcamento();
}

export async function sincronizarTudo(): Promise<void> {
  try {
    await sincronizarContas();
  } catch (e) {
    console.warn('Falha ao sincronizar contas', e);
  }
  try {
    await processarRelatorioCiclo();
  } catch (e) {
    console.warn('Falha ao gerar relatório do ciclo', e);
  }
}
