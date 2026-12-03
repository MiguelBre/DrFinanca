import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Botao, Cartao, Icone, IconeCategoria, Subtitulo, Tela, type NomeIcone } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoriasDoTipo, type Categoria } from '@/lib/categorias';
import { useCategorias } from '@/lib/categoriasContexto';

/** Lista de categorias: padrão (fixas) e próprias (editáveis — resposta 3). */
export default function Categorias() {
  useCategorias(); // re-renderiza quando a lista muda
  return (
    <Tela bordas={['bottom']}>
      <Botao titulo="Nova categoria" icone="plus" aoTocar={() => router.push('/categoria')} />
      <Grupo titulo="Despesas" lista={categoriasDoTipo('despesa')} />
      <Grupo titulo="Receitas" lista={categoriasDoTipo('receita').filter((c) => c.id !== 'outros')} />
    </Tela>
  );
}

function Grupo({ titulo, lista }: { titulo: string; lista: Categoria[] }) {
  const Cores = useCores();
  const proprias = lista.filter((c) => c.propria);
  const padrao = lista.filter((c) => !c.propria);
  return (
    <Cartao>
      <Subtitulo>{titulo}</Subtitulo>
      {proprias.map((c) => (
        <Pressable
          key={c.id}
          onPress={() => router.push({ pathname: '/categoria', params: { id: c.id } })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
          <IconeCategoria id={c.id} />
          <Text style={{ flex: 1, color: Cores.texto, fontWeight: '600' }}>{c.nome}</Text>
          <Icone nome="pencil" cor={Cores.textoSecundario} tamanho={18} />
        </Pressable>
      ))}
      {padrao.map((c) => (
        <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
          <IconeCategoria id={c.id} />
          <Text style={{ flex: 1, color: Cores.texto }}>{c.nome}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Icone nome={'lock' as NomeIcone} cor={Cores.textoSecundario} tamanho={14} />
            <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>padrão</Text>
          </View>
        </View>
      ))}
    </Cartao>
  );
}
