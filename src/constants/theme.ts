/**
 * Paletas do Doutor Finança (claro e escuro). As telas NÃO importam a paleta direto:
 * usam o hook useCores() de src/lib/tema.tsx, que devolve a paleta do tema ativo.
 */
export const CoresClaro = {
  primaria: '#0E7C66',
  primariaEscura: '#0A5C4C',
  primariaClara: '#E3F4EF',
  fundo: '#F5F7F6',
  superficie: '#FFFFFF',
  borda: '#E2E8E5',
  texto: '#14201C',
  textoSecundario: '#5E6B66',
  receita: '#1B8A5A',
  despesa: '#C93C3C',
  alerta: '#B7791F',
  alertaFundo: '#FFF6E5',
  perigo: '#C93C3C',
  perigoFundo: '#FDECEC',
  info: '#2563EB',
  infoFundo: '#EAF1FF',
};

export type Paleta = typeof CoresClaro;

export const CoresEscuro: Paleta = {
  primaria: '#17977C',
  primariaEscura: '#0E7C66',
  primariaClara: '#143A32',
  fundo: '#0F1513',
  superficie: '#18211E',
  borda: '#2A3632',
  texto: '#E8EFEC',
  textoSecundario: '#9AA8A2',
  receita: '#4CC38A',
  despesa: '#F0716B',
  alerta: '#E5A93A',
  alertaFundo: '#2E2412',
  perigo: '#F0716B',
  perigoFundo: '#3A1C1C',
  info: '#7AAEFF',
  infoFundo: '#16233A',
};

export const Espaco = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Raio = {
  sm: 8,
  md: 12,
  lg: 16,
} as const;
