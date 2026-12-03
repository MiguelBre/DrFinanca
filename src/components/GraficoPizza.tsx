import { Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria } from '@/lib/categorias';
import { formatarReais } from '@/lib/dinheiro';
import type { TotalCategoria } from '@/lib/types';

/** Gráfico de pizza (rosca) por categoria — RF008 / resposta 26. */
export function GraficoPizza({ dados, tamanho = 220 }: { dados: TotalCategoria[]; tamanho?: number }) {
  const Cores = useCores();
  const itens = dados.filter((d) => d.total_centavos > 0);
  const total = itens.reduce((s, d) => s + d.total_centavos, 0);
  if (!total) {
    return <Text style={{ color: Cores.textoSecundario, textAlign: 'center', padding: Espaco.lg }}>Sem dados para o gráfico.</Text>;
  }
  const r = tamanho / 2;
  const raioInterno = r * 0.58;
  const fracoes = itens.map((d) => d.total_centavos / total);
  const fatias = itens.map((d, i) => {
    const antes = fracoes.slice(0, i).reduce((s, f) => s + f, 0);
    const inicio = -Math.PI / 2 + antes * Math.PI * 2;
    const fim = inicio + fracoes[i] * Math.PI * 2;
    return { d, frac: fracoes[i], caminho: arco(r, r, r, raioInterno, inicio, fim) };
  });

  return (
    <View style={{ alignItems: 'center', gap: Espaco.md }}>
      <View>
        <Svg width={tamanho} height={tamanho}>
          <G>
            {fatias.length === 1 ? (
              <>
                <Circle cx={r} cy={r} r={r} fill={categoria(fatias[0].d.categoria).cor} />
                <Circle cx={r} cy={r} r={raioInterno} fill={Cores.superficie} />
              </>
            ) : (
              fatias.map((f) => (
                <Path key={`${f.d.tipo}-${f.d.categoria}`} d={f.caminho} fill={categoria(f.d.categoria).cor} stroke={Cores.superficie} strokeWidth={2} />
              ))
            )}
          </G>
        </Svg>
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
          <Text style={{ color: Cores.textoSecundario, fontSize: 12 }}>Total</Text>
          <Text style={{ fontWeight: '800', fontSize: 16, color: Cores.texto }}>{formatarReais(total)}</Text>
        </View>
      </View>
      <View style={{ alignSelf: 'stretch', gap: 6 }}>
        {fatias.map((f) => {
          const c = categoria(f.d.categoria);
          return (
            <View key={`l-${f.d.tipo}-${f.d.categoria}`} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.sm }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c.cor }} />
              <Text style={{ flex: 1, color: Cores.texto }}>{c.nome}</Text>
              <Text style={{ color: Cores.textoSecundario, width: 48, textAlign: 'right' }}>{(f.frac * 100).toFixed(1)}%</Text>
              <Text style={{ fontWeight: '600', color: Cores.texto, minWidth: 96, textAlign: 'right' }}>{formatarReais(f.d.total_centavos)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function ponto(cx: number, cy: number, r: number, a: number) {
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arco(cx: number, cy: number, r: number, ri: number, a0: number, a1: number) {
  const grande = a1 - a0 > Math.PI ? 1 : 0;
  const p0 = ponto(cx, cy, r, a0);
  const p1 = ponto(cx, cy, r, a1);
  const q1 = ponto(cx, cy, ri, a1);
  const q0 = ponto(cx, cy, ri, a0);
  return [
    `M ${p0.x} ${p0.y}`,
    `A ${r} ${r} 0 ${grande} 1 ${p1.x} ${p1.y}`,
    `L ${q1.x} ${q1.y}`,
    `A ${ri} ${ri} 0 ${grande} 0 ${q0.x} ${q0.y}`,
    'Z',
  ].join(' ');
}
