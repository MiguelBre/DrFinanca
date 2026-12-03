import { Pressable, Text, View } from 'react-native';

import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria } from '@/lib/categorias';
import { formatarReais } from '@/lib/dinheiro';
import type { ItemOrcamento } from '@/lib/orcamento';

import { Ajuda, IconeCategoria } from './ui';

/** Linha de uma categoria no orçamento: gasto / limite, barra de progresso e sobra ou excesso. */
export function LinhaLimite({ item, semLimite, aoTocar }: { item: ItemOrcamento; semLimite: boolean; aoTocar: () => void }) {
  const Cores = useCores();
  const cor = item.estado === 'ultrapassado' ? Cores.despesa : item.estado === 'perto' ? Cores.alerta : Cores.receita;
  // categorias que são termos financeiros ganham o "?" do glossário
  const nome = categoria(item.categoria).nome.trim().toLowerCase();
  const termo = item.categoria === 'investimento' ? 'investimento' : nome === 'emergência' || nome === 'emergencia' ? 'reserva_emergencia' : undefined;
  // barra: gasto em cor cheia + contas a vencer (reservadas) em tom claro, sem passar de 100%
  const uso = item.gasto_centavos + item.a_vencer_centavos;
  const base = item.limite_centavos > 0 ? item.limite_centavos : Math.max(uso, 1);
  const largGasto = Math.min(1, item.gasto_centavos / base);
  const largAVencer = Math.min(1 - largGasto, item.a_vencer_centavos / base);
  const aVencer = item.a_vencer_centavos > 0 ? ` · ${formatarReais(item.a_vencer_centavos)} a vencer` : '';
  return (
    <Pressable onPress={aoTocar} style={({ pressed }) => ({ paddingVertical: Espaco.sm, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md }}>
        <IconeCategoria id={item.categoria} tamanho={32} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: Espaco.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
              <Text style={{ color: Cores.texto, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
                {categoria(item.categoria).nome}
              </Text>
              {termo && <Ajuda termo={termo} tamanho={13} />}
            </View>
            <Text style={{ color: Cores.textoSecundario, fontSize: 12 }}>
              {formatarReais(item.gasto_centavos)} / {semLimite ? 'sem limite' : formatarReais(item.limite_centavos)}
              {item.percentual_renda != null ? ` (${Number(item.percentual_renda.toFixed(2)).toLocaleString('pt-BR')}%)` : ''}
            </Text>
          </View>
          <View style={{ height: 8, backgroundColor: Cores.fundo, borderRadius: 4, overflow: 'hidden', marginTop: 4, flexDirection: 'row' }}>
            <View style={{ width: `${largGasto * 100}%`, height: '100%', backgroundColor: cor }} />
            <View style={{ width: `${largAVencer * 100}%`, height: '100%', backgroundColor: cor, opacity: 0.35 }} />
          </View>
          <Text style={{ fontSize: 12, color: cor, marginTop: 2 }}>
            {semLimite
              ? 'Defina um limite para esta categoria'
              : item.saldo_centavos === 0 && uso > 0
                ? `Limite atingido${aVencer}`
                : item.saldo_centavos >= 0
                ? `Sobra ${formatarReais(item.saldo_centavos)}${aVencer}${item.estado === 'perto' ? ' · perto do limite' : ''}`
                : item.gasto_centavos > item.limite_centavos
                ? `Ultrapassou ${formatarReais(-item.saldo_centavos)}${aVencer}`
                : `Vai ultrapassar ${formatarReais(-item.saldo_centavos)}${aVencer}`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
