import { Text, View } from 'react-native';

import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { formatarReais, mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { percentualDaRenda, resolverLimite, type DefinicaoLimite } from '@/lib/orcamento';

import { Campo, Segmentos } from './ui';

/**
 * Campo de limite com a escolha "R$" ou "% da renda principal" (pedido da equipe, 30/11).
 * Em %, o limite acompanha a renda principal: se ela mudar, o valor em reais muda junto.
 */
export type ModoLimite = 'valor' | 'percentual';
export interface EntradaLimite {
  modo: ModoLimite;
  texto: string;
}

export function formatarPercentual(p: number): string {
  return `${Number(p.toFixed(2)).toLocaleString('pt-BR')}%`;
}

export function entradaDeDefinicao(def: DefinicaoLimite | null | undefined): EntradaLimite {
  if (def != null && typeof def === 'object') {
    return { modo: 'percentual', texto: String(Number(def.percentual.toFixed(2))).replace('.', ',') };
  }
  return { modo: 'valor', texto: mascaraValor(String(def ?? 0)) || '0,00' };
}

/** Lê o percentual digitado: "10", "12,5", "7.25" → número (0 a 100, até 2 casas). */
function lerPercentual(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n >= 0 && n <= 100 ? n : null;
}

/** Converte o que foi digitado em definição de limite; null se inválido. */
export function definicaoDeEntrada(e: EntradaLimite): DefinicaoLimite | null {
  if (e.modo === 'percentual') {
    const p = lerPercentual(e.texto);
    return p == null ? null : { percentual: p };
  }
  const c = paraCentavos(e.texto || '0');
  return c == null || c < 0 ? null : c;
}

export function descreverDefinicao(def: DefinicaoLimite, rendaPrincipal_centavos: number): string {
  if (typeof def === 'object') {
    return `${formatarPercentual(def.percentual)} da renda (${formatarReais(resolverLimite(def, rendaPrincipal_centavos))})`;
  }
  return formatarReais(def);
}

export function CampoLimite({
  valor,
  aoMudar,
  rendaPrincipal_centavos,
  rotulo = 'Limite por ciclo',
}: {
  valor: EntradaLimite;
  aoMudar: (v: EntradaLimite) => void;
  rendaPrincipal_centavos: number;
  rotulo?: string;
}) {
  const Cores = useCores();
  const def = definicaoDeEntrada(valor);
  const temRenda = rendaPrincipal_centavos > 0;

  // ao trocar o modo, converte o número atual para a unidade equivalente
  function trocarModo(modo: ModoLimite) {
    if (modo === valor.modo) return;
    const centavos = def == null ? 0 : resolverLimite(def, rendaPrincipal_centavos);
    if (modo === 'percentual') {
      const p = Math.min(100, Math.round(percentualDaRenda(centavos, rendaPrincipal_centavos) * 100) / 100);
      aoMudar({ modo, texto: String(p).replace('.', ',') });
    } else {
      aoMudar({ modo, texto: mascaraValor(String(centavos)) || '0,00' });
    }
  }

  let equivalencia: string;
  if (def == null) {
    equivalencia = valor.modo === 'percentual' ? 'Use de 0 a 100, com até 2 casas decimais (ex.: 12,5).' : 'Valor inválido.';
  } else if (!temRenda) {
    equivalencia = 'Cadastre a renda principal para ver a equivalência.';
  } else if (valor.modo === 'percentual') {
    equivalencia = `= ${formatarReais(resolverLimite(def, rendaPrincipal_centavos))} com a renda principal atual (${formatarReais(
      rendaPrincipal_centavos,
    )}). Se a renda mudar, o limite acompanha.`;
  } else {
    equivalencia = `≈ ${formatarPercentual(percentualDaRenda(def as number, rendaPrincipal_centavos))} da renda principal (${formatarReais(
      rendaPrincipal_centavos,
    )}). R$ 0 = não pretendo gastar com esta categoria.`;
  }

  return (
    <View style={{ marginBottom: Espaco.sm }}>
      <Segmentos<ModoLimite>
        opcoes={[
          { valor: 'valor', rotulo: 'Em reais (R$)' },
          { valor: 'percentual', rotulo: '% da renda' },
        ]}
        valor={valor.modo}
        aoMudar={trocarModo}
      />
      <Campo
        termo="limite"
        rotulo={valor.modo === 'valor' ? `${rotulo} (R$)` : `${rotulo} (% da renda principal)`}
        value={valor.texto}
        onChangeText={(t) =>
          aoMudar({ modo: valor.modo, texto: valor.modo === 'valor' ? mascaraValor(t) : t.replace(/[^\d.,]/g, '').slice(0, 6) })
        }
        keyboardType={valor.modo === 'valor' ? 'number-pad' : 'decimal-pad'}
        placeholder={valor.modo === 'valor' ? '0,00' : 'Ex.: 10'}
        erro={def == null ? equivalencia : null}
      />
      {def != null && <Text style={{ fontSize: 12, color: Cores.textoSecundario, marginTop: -Espaco.sm }}>{equivalencia}</Text>}
    </View>
  );
}
