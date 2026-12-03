import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  getDaysInMonth,
  isValid,
  parse,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

import type { DataISO, TipoPeriodo } from './types';

/** A semana começa no DOMINGO (resposta 7). */
export const INICIO_SEMANA = 0 as const;

export function hojeISO(): DataISO {
  return format(new Date(), 'yyyy-MM-dd');
}

export function paraISO(d: Date): DataISO {
  return format(d, 'yyyy-MM-dd');
}

export function deISO(iso: DataISO): Date {
  return parseISO(iso);
}

/** "2026-11-16" -> "16/11/2026" */
export function formatarData(iso: DataISO): string {
  return format(parseISO(iso), 'dd/MM/yyyy');
}

export function formatarMesAno(d: Date): string {
  const s = format(d, "MMMM 'de' yyyy", { locale: ptBR });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatarMesCurto(d: Date): string {
  const s = format(d, 'MMM/yy', { locale: ptBR });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Aceita "dd/MM/yyyy" digitado pelo usuário. */
export function lerDataBR(texto: string): DataISO | null {
  const d = parse(texto.trim(), 'dd/MM/yyyy', new Date());
  if (!isValid(d) || d.getFullYear() < 1900 || d.getFullYear() > 2200) return null;
  return paraISO(d);
}

/** Máscara de digitação 'dd/MM/aaaa'. */
export function mascaraData(digitado: string): string {
  const d = digitado.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** Lê datas de extratos: dd/MM/yyyy, dd/MM/yy, yyyy-MM-dd, dd-MM-yyyy, yyyyMMdd. */
export function lerDataExtrato(texto: string): DataISO | null {
  const s = texto.trim();
  const formatos = ['dd/MM/yyyy', 'dd/MM/yy', 'yyyy-MM-dd', 'dd-MM-yyyy', 'yyyyMMdd', 'yyyy/MM/dd'];
  for (const f of formatos) {
    const d = parse(s.slice(0, f.length), f, new Date());
    if (isValid(d) && d.getFullYear() > 1900 && d.getFullYear() < 2200) return paraISO(d);
  }
  // ISO com hora: 2026-11-16T10:00:00
  const iso = parseISO(s);
  if (isValid(iso)) return paraISO(iso);
  return null;
}

/** Data em um mês respeitando o último dia (dia 31 em fevereiro -> 28/29). */
export function dataNoMes(ano: number, mes0: number, dia: number): Date {
  const ultimo = getDaysInMonth(new Date(ano, mes0, 1));
  return new Date(ano, mes0, Math.min(dia, ultimo));
}

export interface Periodo {
  inicio: DataISO;
  fim: DataISO;
  rotulo: string;
}

/** Período que contém `ref`, deslocado `deslocamento` unidades (−1 = anterior). */
export function periodo(tipo: Exclude<TipoPeriodo, 'ciclo'>, ref: Date, deslocamento = 0): Periodo {
  if (tipo === 'semanal') {
    const base = addWeeks(ref, deslocamento);
    const i = startOfWeek(base, { weekStartsOn: INICIO_SEMANA });
    const f = endOfWeek(base, { weekStartsOn: INICIO_SEMANA });
    return { inicio: paraISO(i), fim: paraISO(f), rotulo: `${format(i, 'dd/MM')} a ${format(f, 'dd/MM/yyyy')}` };
  }
  if (tipo === 'mensal') {
    const base = addMonths(ref, deslocamento);
    return {
      inicio: paraISO(startOfMonth(base)),
      fim: paraISO(endOfMonth(base)),
      rotulo: formatarMesAno(base),
    };
  }
  const base = addYears(ref, deslocamento);
  return { inicio: paraISO(startOfYear(base)), fim: paraISO(endOfYear(base)), rotulo: format(base, 'yyyy') };
}

export function rotuloPeriodo(tipo: TipoPeriodo, inicio: DataISO, fim?: DataISO): string {
  if (tipo === 'ciclo') return `${format(parseISO(inicio), 'dd/MM')} a ${fim ? formatarData(fim) : ''}`;
  return periodo(tipo, parseISO(inicio)).rotulo;
}

export { addDays, addMonths };
