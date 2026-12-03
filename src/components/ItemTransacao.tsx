import { Pressable, Text, View } from 'react-native';

import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria } from '@/lib/categorias';
import { formatarData } from '@/lib/datas';
import type { Transacao } from '@/lib/types';

import { Icone, IconeCategoria, Valor } from './ui';

export function ItemTransacao({ t, aoTocar }: { t: Transacao; aoTocar?: () => void }) {
  const Cores = useCores();
  return (
    <Pressable
      onPress={aoTocar}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: Espaco.md,
        paddingVertical: Espaco.sm,
        opacity: pressed ? 0.6 : 1,
      })}>
      <IconeCategoria id={t.categoria} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, color: Cores.texto, fontWeight: '600' }} numberOfLines={1}>
          {t.descricao || categoria(t.categoria).nome}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>
            {formatarData(t.data)} · {categoria(t.categoria).nome}
          </Text>
          {t.categoria_auto && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Icone nome="robot-outline" tamanho={12} cor={Cores.alerta} />
              <Text style={{ fontSize: 11, color: Cores.alerta }}>auto</Text>
            </View>
          )}
        </View>
      </View>
      <Valor centavos={t.valor_centavos} tipo={t.tipo} tamanho={15} />
    </Pressable>
  );
}
