import { addDays, addMonths, subMonths } from 'date-fns';

import { categoria, type Categoria } from './categorias';
import { dataNoMes, formatarData, paraISO } from './datas';
import { formatarReais } from './dinheiro';
import type { Conta, DataISO, Transacao } from './types';

/**
 * ORIENTAÇÃO ORÇAMENTÁRIA (sessão 2 — ver docs/REQUISITOS.md, seção 5)
 *
 * Vocabulário (resposta 11):
 *  - Renda do ciclo   = valor cadastrado da renda principal + receitas registradas no ciclo
 *                       que não sejam "Salário" (resposta 10 + escolha "Principal + extras").
 *  - Não atribuído    = renda do ciclo − soma dos limites (orçamento base zero).
 *  - Sobra            = dinheiro NÃO GASTO de um limite (limite − gasto, quando positivo).
 *  - Ultrapassado     = gasto acima do limite (vale também para Investimento — resposta 6).
 *  - A vencer         = contas a pagar pendentes da categoria com vencimento até o fim do ciclo
 *                       (recorrentes, avulsas, parcelas; atrasadas também). Ficam RESERVADAS no limite
 *                       desde o início do ciclo e os alertas consideram gasto + a vencer
 *                       (decisão da equipe, 03/12/2026). Ao pagar, a conta vira gasto.
 *
 * Ciclo (resposta 8): do dia de recebimento da renda principal até a véspera do próximo.
 */

/** "Perto do limite" a partir de 80% (sugestão aprovada — resposta 13). */
export const PERCENTUAL_ALERTA = 0.8;

export interface Ciclo {
  inicio: DataISO; // dia do recebimento
  fim: DataISO; // véspera do próximo recebimento (dia do relatório)
  proximoPagamento: DataISO;
}

/** Ciclo que contém `hoje`, para quem recebe todo dia `dia` (31 em fevereiro → último dia). */
export function cicloDe(hoje: Date, dia: number, deslocamento = 0): Ciclo {
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const nesteMes = dataNoMes(base.getFullYear(), base.getMonth(), dia);
  const hojeZero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  let inicioMes = hojeZero >= nesteMes ? base : subMonths(base, 1);
  inicioMes = addMonths(inicioMes, deslocamento);
  const inicio = dataNoMes(inicioMes.getFullYear(), inicioMes.getMonth(), dia);
  const prox = addMonths(inicioMes, 1);
  const proximo = dataNoMes(prox.getFullYear(), prox.getMonth(), dia);
  return { inicio: paraISO(inicio), fim: paraISO(addDays(proximo, -1)), proximoPagamento: paraISO(proximo) };
}

export function rotuloCiclo(c: Ciclo): string {
  return `${formatarData(c.inicio).slice(0, 5)} a ${formatarData(c.fim)}`;
}

export type EstadoLimite = 'ok' | 'perto' | 'ultrapassado';

/**
 * Definição de um limite: valor fixo em centavos OU porcentagem da RENDA PRINCIPAL
 * (pedido da equipe, 30/11). A porcentagem acompanha a renda: é recalculada sempre.
 */
export type DefinicaoLimite = number | { percentual: number };

/** Converte a definição em centavos. 10% de R$ 4.000,00 → 40000. */
export function resolverLimite(def: DefinicaoLimite, rendaPrincipal_centavos: number): number {
  if (typeof def === 'number') return def;
  return Math.round((rendaPrincipal_centavos * def.percentual) / 100);
}

/** Porcentagem da renda principal que um valor representa (para mostrar a equivalência). */
export function percentualDaRenda(valor_centavos: number, rendaPrincipal_centavos: number): number {
  return rendaPrincipal_centavos > 0 ? (valor_centavos / rendaPrincipal_centavos) * 100 : 0;
}

export interface ItemOrcamento {
  categoria: string;
  limite_centavos: number;
  gasto_centavos: number;
  /** contas pendentes da categoria que vencem até o fim do ciclo (reservadas no limite) */
  a_vencer_centavos: number;
  /** limite − gasto − a vencer: positivo = sobra, negativo = ultrapassou */
  saldo_centavos: number;
  percentual: number; // (gasto + a vencer) / limite (Infinity se limite 0 e houve uso)
  estado: EstadoLimite;
  /** Se o limite foi definido em % da renda principal, qual %; senão null. */
  percentual_renda: number | null;
}

export interface Orcamento {
  ciclo: Ciclo;
  renda_principal_centavos: number;
  extras_centavos: number;
  renda_centavos: number;
  atribuido_centavos: number;
  nao_atribuido_centavos: number;
  gasto_centavos: number;
  a_vencer_centavos: number;
  sobra_centavos: number; // soma das sobras positivas
  excesso_centavos: number; // soma dos estouros
  itens: ItemOrcamento[];
  sem_limite: string[]; // categorias de despesa ainda sem limite
}

export function estadoDoLimite(limite: number, gasto: number): EstadoLimite {
  if (gasto > limite) return 'ultrapassado';
  if (limite > 0 && gasto >= limite * PERCENTUAL_ALERTA) return 'perto';
  return 'ok';
}

export function calcularOrcamento(p: {
  ciclo: Ciclo;
  rendaPrincipal_centavos: number;
  transacoes: Transacao[]; // podem vir de fora do ciclo; são filtradas aqui
  limites: Record<string, DefinicaoLimite>; // categoria → centavos ou { percentual }
  categoriasDespesa: string[];
  /** contas pendentes a reservar no limite; o chamador já filtra as do ciclo (padrão: nenhuma) */
  contasAVencer?: Pick<Conta, 'categoria' | 'valor_centavos'>[];
}): Orcamento {
  const limites: Record<string, number> = Object.fromEntries(
    Object.entries(p.limites).map(([c, d]) => [c, resolverLimite(d, p.rendaPrincipal_centavos)]),
  );
  const doCiclo = p.transacoes.filter((t) => t.data >= p.ciclo.inicio && t.data <= p.ciclo.fim);
  const extras = doCiclo
    .filter((t) => t.tipo === 'receita' && t.categoria !== 'salario')
    .reduce((s, t) => s + t.valor_centavos, 0);
  const gastos = new Map<string, number>();
  for (const t of doCiclo) {
    if (t.tipo !== 'despesa') continue;
    gastos.set(t.categoria, (gastos.get(t.categoria) ?? 0) + t.valor_centavos);
  }

  const aVencer = new Map<string, number>();
  for (const c of p.contasAVencer ?? []) aVencer.set(c.categoria, (aVencer.get(c.categoria) ?? 0) + c.valor_centavos);

  const cats = new Set([...p.categoriasDespesa, ...gastos.keys(), ...aVencer.keys(), ...Object.keys(limites)]);
  const itens: ItemOrcamento[] = [];
  const semLimite: string[] = [];
  for (const c of cats) {
    const limite = limites[c];
    const def = p.limites[c];
    const gasto = gastos.get(c) ?? 0;
    const reservado = aVencer.get(c) ?? 0;
    const uso = gasto + reservado;
    if (limite == null) {
      if (p.categoriasDespesa.includes(c)) semLimite.push(c);
      if (uso === 0) continue;
    }
    const lim = limite ?? 0;
    itens.push({
      categoria: c,
      limite_centavos: lim,
      gasto_centavos: gasto,
      a_vencer_centavos: reservado,
      saldo_centavos: lim - uso,
      percentual: lim > 0 ? uso / lim : uso > 0 ? Infinity : 0,
      estado: estadoDoLimite(lim, uso),
      percentual_renda: def != null && typeof def === 'object' ? def.percentual : null,
    });
  }
  // mais críticos primeiro
  const peso = { ultrapassado: 0, perto: 1, ok: 2 } as const;
  itens.sort((a, b) => peso[a.estado] - peso[b.estado] || b.percentual - a.percentual);

  const renda = p.rendaPrincipal_centavos + extras;
  const atribuido = Object.values(limites).reduce((s, v) => s + v, 0);
  return {
    ciclo: p.ciclo,
    renda_principal_centavos: p.rendaPrincipal_centavos,
    extras_centavos: extras,
    renda_centavos: renda,
    atribuido_centavos: atribuido,
    nao_atribuido_centavos: renda - atribuido,
    gasto_centavos: [...gastos.values()].reduce((s, v) => s + v, 0),
    a_vencer_centavos: [...aVencer.values()].reduce((s, v) => s + v, 0),
    sobra_centavos: itens.reduce((s, i) => s + Math.max(0, i.saldo_centavos), 0),
    excesso_centavos: itens.reduce((s, i) => s + Math.max(0, -i.saldo_centavos), 0),
    itens,
    sem_limite: semLimite,
  };
}

/**
 * Quais alertas enviar (pedido da equipe, 30/11): avisa quando o estado SOBE
 * (ok → perto, ok → ultrapassado, perto → ultrapassado). Se uma correção fizer o gasto cair
 * (ex.: despesa lançada na categoria errada), o estado desce em silêncio e o aviso fica
 * "rearmado": se o gasto subir de novo, avisa outra vez. Enquanto o gasto continua acima, não repete.
 */
export function transicoesDeAlerta(
  anteriores: Record<string, EstadoLimite>,
  itens: ItemOrcamento[],
): { alertas: ItemOrcamento[]; estados: Record<string, EstadoLimite> } {
  const nivel = { ok: 0, perto: 1, ultrapassado: 2 } as const;
  const alertas: ItemOrcamento[] = [];
  const estados: Record<string, EstadoLimite> = {};
  for (const i of itens) {
    const antes = anteriores[i.categoria] ?? 'ok';
    if (nivel[i.estado] > nivel[antes]) alertas.push(i);
    estados[i.categoria] = i.estado;
  }
  return { alertas, estados };
}

/**
 * Resposta 15 + escolha "Partes iguais": distribui o não atribuído igualmente entre
 * as categorias sem limite. Centavos que sobram da divisão vão para as primeiras.
 * Se não houver dinheiro não atribuído, as categorias recebem R$ 0 (permitido).
 */
export function distribuirNaoAtribuido(naoAtribuido_centavos: number, categorias: string[]): Record<string, number> {
  const res: Record<string, number> = {};
  if (!categorias.length) return res;
  const total = Math.max(0, naoAtribuido_centavos);
  const parte = Math.floor(total / categorias.length);
  let resto = total - parte * categorias.length;
  for (const c of categorias) {
    res[c] = parte + (resto > 0 ? 1 : 0);
    if (resto > 0) resto--;
  }
  return res;
}

// ---------------------------------------------------------------------------
// Sugestões com ação (resposta 17)
// ---------------------------------------------------------------------------
export type AcaoSugestao =
  | { tipo: 'ajustar_limite'; categoria: string; novo_valor_centavos: number }
  | { tipo: 'criar_categoria'; nome: string; valor_centavos: number }
  | { tipo: 'distribuir' };

export interface Sugestao {
  id: string;
  nivel: 'perigo' | 'alerta' | 'info';
  titulo: string;
  texto: string;
  acoes: { rotulo: string; acao: AcaoSugestao }[];
}

export function sugerirAjustes(o: Orcamento, categoriasExistentes: Categoria[]): Sugestao[] {
  const s: Sugestao[] = [];
  const limiteDe = (id: string) => o.itens.find((i) => i.categoria === id)?.limite_centavos ?? 0;

  if (o.sem_limite.length) {
    s.push({
      id: 'sem-limite',
      nivel: 'alerta',
      titulo: `${o.sem_limite.length} categoria(s) sem limite`,
      texto: 'Toda categoria de despesa precisa de um limite. O app pode dividir o dinheiro não atribuído igualmente entre elas.',
      acoes: [{ rotulo: 'Distribuir automaticamente', acao: { tipo: 'distribuir' } }],
    });
  }

  if (o.nao_atribuido_centavos > 0 && !o.sem_limite.length) {
    const v = o.nao_atribuido_centavos;
    const emergencia = categoriasExistentes.find((c) => c.nome.trim().toLowerCase() === 'emergência' || c.nome.trim().toLowerCase() === 'emergencia');
    s.push({
      id: 'nao-atribuido',
      nivel: 'info',
      titulo: `${formatarReais(v)} sem finalidade`,
      texto: 'Esse dinheiro da sua renda ainda não está em nenhum limite. Dê um destino a ele para que todo o dinheiro tenha uma finalidade.',
      acoes: [
        { rotulo: 'Somar ao Investimento', acao: { tipo: 'ajustar_limite', categoria: 'investimento', novo_valor_centavos: limiteDe('investimento') + v } },
        emergencia
          ? { rotulo: 'Somar à Emergência', acao: { tipo: 'ajustar_limite', categoria: emergencia.id, novo_valor_centavos: limiteDe(emergencia.id) + v } }
          : { rotulo: 'Criar "Emergência"', acao: { tipo: 'criar_categoria', nome: 'Emergência', valor_centavos: v } },
      ],
    });
  }

  if (o.nao_atribuido_centavos < 0) {
    s.push({
      id: 'atribuido-demais',
      nivel: 'perigo',
      titulo: 'Limites maiores que a renda',
      texto: `A soma dos limites passa a renda do ciclo em ${formatarReais(-o.nao_atribuido_centavos)}. Reduza algum limite para o orçamento fechar.`,
      acoes: [],
    });
  }

  for (const i of o.itens.filter((x) => x.estado === 'ultrapassado').slice(0, 3)) {
    const uso = i.gasto_centavos + i.a_vencer_centavos;
    s.push({
      id: `estouro-${i.categoria}`,
      nivel: 'perigo',
      titulo: tituloEstouro(i),
      texto: `${descreverUso(i)} para um limite de ${formatarReais(i.limite_centavos)} (${formatarReais(-i.saldo_centavos)} acima).`,
      acoes: [
        {
          rotulo: `Ajustar para ${formatarReais(uso)}`,
          acao: { tipo: 'ajustar_limite', categoria: i.categoria, novo_valor_centavos: uso },
        },
      ],
    });
  }
  return s;
}

/** "Gasto de R$ 100,00" ou "Gasto de R$ 100,00 + R$ 53,90 a vencer". */
export function descreverUso(i: ItemOrcamento): string {
  const gasto = `Gasto de ${formatarReais(i.gasto_centavos)}`;
  return i.a_vencer_centavos > 0 ? `${gasto} + ${formatarReais(i.a_vencer_centavos)} a vencer` : gasto;
}

/** Já passou do limite com o que foi gasto, ou vai passar quando as contas a vencer forem pagas. */
export function tituloEstouro(i: ItemOrcamento): string {
  const nome = categoria(i.categoria).nome;
  return i.gasto_centavos > i.limite_centavos ? `${nome}: limite ultrapassado` : `${nome}: contas a vencer passam do limite`;
}

/** Texto da notificação da véspera do pagamento (resposta "1 dia antes"). */
export function resumoVespera(o: Orcamento): { titulo: string; corpo: string } {
  const comLimite = o.itens.filter((i) => i.limite_centavos > 0 || i.gasto_centavos > 0 || i.a_vencer_centavos > 0);
  const estourados = comLimite.filter((i) => i.estado === 'ultrapassado');
  const partes = [
    `${comLimite.length - estourados.length} de ${comLimite.length} limites respeitados.`,
    estourados.length
      ? `Ultrapassados: ${estourados.map((i) => `${categoria(i.categoria).nome} (+${formatarReais(-i.saldo_centavos)})`).join(', ')}.`
      : '',
    o.sobra_centavos > 0 ? `Sobra: ${formatarReais(o.sobra_centavos)}.` : '',
    o.nao_atribuido_centavos > 0 ? `Não atribuído: ${formatarReais(o.nao_atribuido_centavos)}.` : '',
    o.sobra_centavos > 0 || o.nao_atribuido_centavos > 0 ? 'Toque para ver sugestões.' : '',
  ].filter(Boolean);
  return { titulo: `Seu salário cai amanhã — resumo do ciclo`, corpo: partes.join(' ') };
}

