/**
 * Dinheiro sempre em CENTAVOS inteiros (RNF005). Nunca usar float para somar.
 */

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 123456 -> "R$ 1.234,56" */
export function formatarReais(centavos: number): string {
  return formatador.format(centavos / 100).replace(/ /g, ' ');
}

/** Formata com sinal conforme o tipo: receita "+", despesa "−". */
export function formatarComSinal(centavos: number, tipo: 'receita' | 'despesa'): string {
  return `${tipo === 'despesa' ? '−' : '+'} ${formatarReais(Math.abs(centavos))}`;
}

/**
 * Converte texto digitado ou importado para centavos.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 1.234,56", "-50", "(50,00)".
 * Retorna null se não for um número válido. Mantém o sinal.
 */
export function paraCentavos(texto: string): number | null {
  if (texto == null) return null;
  let s = String(texto).trim();
  if (!s) return null;
  let negativo = false;
  if (/^\(.*\)$/.test(s)) {
    negativo = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/R\$|\s| /gi, '');
  if (s.startsWith('-') || s.startsWith('−')) {
    negativo = !negativo;
    s = s.slice(1);
  } else if (s.endsWith('-')) {
    negativo = !negativo;
    s = s.slice(0, -1);
  }
  if (s.startsWith('+')) s = s.slice(1);

  const ultimaVirgula = s.lastIndexOf(',');
  const ultimoPonto = s.lastIndexOf('.');
  if (ultimaVirgula > ultimoPonto) {
    // vírgula é o separador decimal (padrão BR)
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (ultimoPonto > ultimaVirgula) {
    // ponto é decimal (padrão US) — mas "1.234" sem vírgula é milhar BR
    const casas = s.length - ultimoPonto - 1;
    if (ultimaVirgula === -1 && casas === 3 && (s.match(/\./g)?.length ?? 0) >= 1) {
      s = s.replace(/\./g, '');
    } else {
      s = s.replace(/,/g, '');
    }
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [inteiro, dec = ''] = s.split('.');
  const centavos = Number(inteiro) * 100 + Number((dec + '00').slice(0, 2));
  // arredondamento da terceira casa, se houver
  const terceira = dec.length > 2 ? Number(dec[2]) : 0;
  const total = centavos + (terceira >= 5 ? 1 : 0);
  if (!Number.isFinite(total)) return null;
  return negativo ? -total : total;
}

/** Máscara para campo de valor: digita só números e vai preenchendo os centavos. */
export function mascaraValor(digitado: string): string {
  const digitos = digitado.replace(/\D/g, '').replace(/^0+/, '');
  if (!digitos) return '';
  const centavos = Number(digitos.slice(0, 13));
  return formatarReais(centavos).replace('R$ ', '');
}
