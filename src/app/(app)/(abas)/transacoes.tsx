import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ItemTransacao } from '@/components/ItemTransacao';
import { Ajuda, Aviso, Botao, Cartao, Icone, Segmentos, Tela, Titulo, Transicao, Vazio } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import type { TermoId } from '@/lib/glossario';
import { useCores } from '@/lib/tema';
import { periodo } from '@/lib/datas';
import { listarTransacoes } from '@/lib/db';
import { formatarReais } from '@/lib/dinheiro';
import { useDados } from '@/lib/useDados';

type Filtro = 'todas' | 'receita' | 'despesa';

/** RF005 — histórico de transações, navegando mês a mês. */
export default function Transacoes() {
  const Cores = useCores();
  const [deslocamento, setDeslocamento] = useState(0);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const p = periodo('mensal', new Date(), deslocamento);
  const { dados, erro, atualizando, recarregar } = useDados(() => listarTransacoes(p.inicio, p.fim), p.inicio);

  const lista = (dados ?? []).filter((t) => filtro === 'todas' || t.tipo === filtro);
  const receitas = (dados ?? []).filter((t) => t.tipo === 'receita').reduce((s, t) => s + t.valor_centavos, 0);
  const despesas = (dados ?? []).filter((t) => t.tipo === 'despesa').reduce((s, t) => s + t.valor_centavos, 0);
  const autos = (dados ?? []).filter((t) => t.categoria_auto).length;

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo>Transações</Titulo>
      <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
        <Botao style={{ flex: 1 }} titulo="Nova" icone="plus" aoTocar={() => router.push('/transacao')} />
        <Botao style={{ flex: 1 }} titulo="Importar" icone="file-upload" variante="secundario" aoTocar={() => router.push('/importar')} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable hitSlop={12} onPress={() => setDeslocamento(deslocamento - 1)}>
          <Icone nome="chevron-left" tamanho={28} cor={Cores.primaria} />
        </Pressable>
        <Text style={{ fontSize: 17, fontWeight: '700', color: Cores.texto }}>{p.rotulo}</Text>
        <Pressable hitSlop={12} onPress={() => setDeslocamento(deslocamento + 1)}>
          <Icone nome="chevron-right" tamanho={28} cor={Cores.primaria} />
        </Pressable>
      </View>

      <Cartao style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Resumo rotulo="Receitas" termo="receita" valor={formatarReais(receitas)} cor={Cores.receita} />
        <Resumo rotulo="Despesas" termo="despesa" valor={formatarReais(despesas)} cor={Cores.despesa} />
        <Resumo rotulo="Resultado" termo="resultado" valor={formatarReais(receitas - despesas)} cor={receitas - despesas < 0 ? Cores.despesa : Cores.receita} />
      </Cartao>

      <Segmentos<Filtro>
        opcoes={[
          { valor: 'todas', rotulo: 'Todas' },
          { valor: 'receita', rotulo: 'Receitas' },
          { valor: 'despesa', rotulo: 'Despesas' },
        ]}
        valor={filtro}
        aoMudar={setFiltro}
      />

      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      {autos > 0 && (
        <Aviso tipo="alerta" titulo="Categorias sugeridas automaticamente">
          {`${autos} transação(ões) marcadas com "auto" tiveram a categoria sugerida pelo sistema. Toque nelas para revisar.`}
        </Aviso>
      )}

      <Transicao chave={`${filtro}|${p.inicio}`}>
      <Cartao>
        {lista.length === 0 ? (
          <Vazio texto="Nenhuma transação neste mês." />
        ) : (
          lista.map((t) => <ItemTransacao key={t.id} t={t} aoTocar={() => router.push({ pathname: '/transacao', params: { id: t.id } })} />)
        )}
      </Cartao>
      </Transicao>
    </Tela>
  );
}

function Resumo({ rotulo, valor, cor, termo }: { rotulo: string; valor: string; cor: string; termo?: TermoId }) {
  const Cores = useCores();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>{rotulo}</Text>
        {termo && <Ajuda termo={termo} tamanho={13} />}
      </View>
      <Text style={{ fontSize: 14, fontWeight: '700', color: cor }}>{valor}</Text>
    </View>
  );
}
