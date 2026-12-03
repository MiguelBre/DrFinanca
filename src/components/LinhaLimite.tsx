import { Pressable, Text, View } from 'react-native';

import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria } from '@/lib/categorias';
import { formatarReais } from '@/lib/dinheiro';
import type { ItemOrcamento } from '@/lib/orcamento';

import { IconeCategoria } from './ui';

/** Linha de uma categoria no orçamento: gasto / limite, barra de progresso e sobra ou excesso. */
export function LinhaLimite({ item, semLimite, aoTocar }: { item: ItemOrcamento; semLimite: boolean; aoTocar: () => void }) {
  const Cores = useCores();
  const cor = item.estado === 'ultrapassado' ? Cores.despesa : item.estado === 'perto' ? Cores.alerta : Cores.receita;
  const largura = item.limite_centavos > 0 ? Math.min(1, item.gasto_centavos / item.limite_centavos) : item.gasto_centavos > 0 ? 1 : 0;
  return (
    <Pressable onPress={aoTocar} style={({ pressed }) => ({ paddingVertical: Espaco.sm, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md }}>
        <IconeCategoria id={item.categoria} tamanho={32} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: Cores.texto, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
              {categoria(item.categoria).nome}
            </Text>
            <Text style={{ color: Cores.textoSecundario, fontSize: 12 }}>
              {formatarReais(item.gasto_centavos)} / {semLimite ? 'sem limite' : formatarReais(item.limite_centavos)}
              {item.percentual_renda != null ? ` (${Number(item.percentual_renda.toFixed(2)).toLocaleString('pt-BR')}%)` : ''}
            </Text>
          </View>
          <View style={{ height: 8, backgroundColor: Cores.fundo, borderRadius: 4, overflow: 'hidden', marginTop: 4 }}>
            <View style={{ width: `${largura * 100}%`, height: '100%', backgroundColor: cor, borderRadius: 4 }} />
          </View>
          <Text style={{ fontSize: 12, color: cor, marginTop: 2 }}>
            {semLimite
              ? 'Defina um limite para esta categoria'
              : item.saldo_centavos === 0 && item.gasto_centavos > 0
                ? 'Limite atingido'
                : item.saldo_centavos >= 0
                ? `Sobra ${formatarReais(item.saldo_centavos)}${item.estado === 'perto' ? ' · perto do limite' : ''}`
                : `Ultrapassou ${formatarReais(-item.saldo_centavos)}`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
