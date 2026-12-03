import Papa from 'papaparse';

import { sugerirCategoria, type CategoriaId } from './categorias';
import { lerDataExtrato } from './datas';
import { paraCentavos } from './dinheiro';
import type { DataISO, TipoTransacao, Transacao } from './types';

/** Linha pronta para revisão antes de importar. */
export interface LinhaImportada {
  chave: string;
  data: DataISO;
  descricao: string;
  tipo: TipoTransacao;
  valor_centavos: number; // sempre > 0
  categoria: CategoriaId;
  categoria_auto: boolean; // true = sugerida por palavra-chave (exibir aviso)
  fitid: string | null;
  duplicada: boolean;
  selecionada: boolean;
}

export interface ResultadoArquivo {
  formato: 'csv' | 'ofx';
  linhas: LinhaImportada[];
  /** OFX traz saldo do extrato (LEDGERBAL) — pode virar saldo inicial. */
  saldo?: { valor_centavos: number; data: DataISO } | null;
  /** Para CSV: cabeçalho e linhas cruas, usados na tela de mapeamento de colunas. */
  csv?: { cabecalho: string[]; linhas: string[][] };
}

// ---------------------------------------------------------------------
// OFX (SGML 1.x ou XML 2.x)
// ---------------------------------------------------------------------
function tag(bloco: string, nome: string): string | null {
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'));
  return m ? m[1].trim() : null;
}

export function lerOFX(texto: string): ResultadoArquivo {
  const linhas: LinhaImportada[] = [];
  const blocos = texto.split(/<STMTTRN>/i).slice(1);
  blocos.forEach((b, idx) => {
    const bloco = b.split(/<\/STMTTRN>/i)[0];
    const valor = paraCentavos(tag(bloco, 'TRNAMT') ?? '');
    const data = lerDataExtrato((tag(bloco, 'DTPOSTED') ?? '').slice(0, 8));
    if (valor == null || valor === 0 || !data) return;
    const descricao = [tag(bloco, 'NAME'), tag(bloco, 'MEMO')].filter(Boolean).join(' — ') || 'Sem descrição';
    const tipo: TipoTransacao = valor < 0 ? 'despesa' : 'receita';
    linhas.push(montarLinha(`ofx-${idx}`, data, descricao, tipo, Math.abs(valor), tag(bloco, 'FITID')));
  });

  let saldo: ResultadoArquivo['saldo'] = null;
  const ledger = texto.split(/<LEDGERBAL>/i)[1];
  if (ledger) {
    const v = paraCentavos(tag(ledger, 'BALAMT') ?? '');
    const d = lerDataExtrato((tag(ledger, 'DTASOF') ?? '').slice(0, 8));
    if (v != null && d) saldo = { valor_centavos: v, data: d };
  }
  return { formato: 'ofx', linhas, saldo };
}

// ---------------------------------------------------------------------
// CSV — detecção automática de colunas + mapeamento manual (resposta 3)
// ---------------------------------------------------------------------
export interface MapeamentoCSV {
  colData: number;
  colDescricao: number;
  colValor: number;
  /** true quando o arquivo traz despesas como valores POSITIVOS (ex.: fatura de cartão). */
  inverterSinal: boolean;
}

const PISTAS = {
  data: ['data', 'date', 'dt'],
  descricao: ['descri', 'histor', 'title', 'titulo', 'lancamento', 'estabelecimento', 'memo'],
  valor: ['valor', 'amount', 'quantia', 'montante', 'value'],
};

function normal(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

export function lerCSVBruto(texto: string): { cabecalho: string[]; linhas: string[][] } {
  const r = Papa.parse<string[]>(texto.trim(), { skipEmptyLines: true });
  const todas = r.data.filter((l) => l.some((c) => c.trim() !== ''));
  const [cabecalho = [], ...linhas] = todas;
  return { cabecalho: cabecalho.map((c) => c.trim()), linhas };
}

/** Tenta adivinhar as colunas pelo cabeçalho; se não achar, pelo conteúdo. */
export function detectarMapeamento(cabecalho: string[], linhas: string[][]): MapeamentoCSV | null {
  // as pistas são testadas em ordem de prioridade (a primeira que casar vence)
  const acha = (pistas: string[], excluir: number[] = []) => {
    for (const p of pistas) {
      const i = cabecalho.findIndex((c, k) => !excluir.includes(k) && normal(c).includes(normal(p)));
      if (i >= 0) return i;
    }
    return -1;
  };
  let colData = acha(PISTAS.data);
  let colValor = acha(PISTAS.valor, [colData]);
  let colDescricao = acha(PISTAS.descricao, [colData, colValor]);

  const amostra = linhas.slice(0, 10);
  if (colData < 0) colData = cabecalho.findIndex((_, i) => amostra.every((l) => lerDataExtrato(l[i] ?? '')));
  if (colValor < 0)
    colValor = cabecalho.findIndex((_, i) => i !== colData && amostra.every((l) => paraCentavos(l[i] ?? '') != null));
  if (colDescricao < 0) colDescricao = cabecalho.findIndex((_, i) => i !== colData && i !== colValor);
  if (colData < 0 || colValor < 0 || colDescricao < 0) return null;

  // Fatura de cartão (ex.: Nubank "date,title,amount") costuma ter todas as compras positivas.
  const cab = cabecalho.map(normal).join(',');
  const inverterSinal = cab.includes('title') && cab.includes('amount');
  return { colData, colDescricao, colValor, inverterSinal };
}

export function aplicarMapeamentoCSV(linhasCSV: string[][], m: MapeamentoCSV): { linhas: LinhaImportada[]; ignoradas: number } {
  const linhas: LinhaImportada[] = [];
  let ignoradas = 0;
  linhasCSV.forEach((l, idx) => {
    const data = lerDataExtrato(l[m.colData] ?? '');
    let valor = paraCentavos(l[m.colValor] ?? '');
    if (!data || valor == null || valor === 0) {
      ignoradas++;
      return;
    }
    if (m.inverterSinal) valor = -valor;
    const tipo: TipoTransacao = valor < 0 ? 'despesa' : 'receita';
    const descricao = (l[m.colDescricao] ?? '').trim() || 'Sem descrição';
    linhas.push(montarLinha(`csv-${idx}`, data, descricao, tipo, Math.abs(valor), null));
  });
  return { linhas, ignoradas };
}

// ---------------------------------------------------------------------
function montarLinha(
  chave: string,
  data: DataISO,
  descricao: string,
  tipo: TipoTransacao,
  valor_centavos: number,
  fitid: string | null,
): LinhaImportada {
  const sugerida = sugerirCategoria(descricao, tipo);
  return {
    chave,
    data,
    descricao,
    tipo,
    valor_centavos,
    categoria: sugerida ?? (tipo === 'receita' ? 'outras_receitas' : 'outros'),
    categoria_auto: true,
    fitid,
    duplicada: false,
    selecionada: true,
  };
}

/**
 * Marca possíveis duplicatas (resposta 4: AVISAR e deixar desmarcada).
 * OFX: mesmo FITID. CSV/OFX: mesma data + valor + tipo + descrição parecida.
 */
export function marcarDuplicatas(linhas: LinhaImportada[], existentes: Transacao[]): LinhaImportada[] {
  const fitids = new Set(existentes.map((t) => t.fitid).filter(Boolean));
  const assinatura = (d: string, v: number, t: string, desc: string) => `${d}|${v}|${t}|${normal(desc).slice(0, 12)}`;
  const assinaturas = new Set(existentes.map((t) => assinatura(t.data, t.valor_centavos, t.tipo, t.descricao)));
  const semDesc = new Set(existentes.map((t) => `${t.data}|${t.valor_centavos}|${t.tipo}`));
  return linhas.map((l) => {
    const dup =
      (l.fitid != null && fitids.has(l.fitid)) ||
      assinaturas.has(assinatura(l.data, l.valor_centavos, l.tipo, l.descricao)) ||
      semDesc.has(`${l.data}|${l.valor_centavos}|${l.tipo}`);
    return { ...l, duplicada: dup, selecionada: !dup };
  });
}
