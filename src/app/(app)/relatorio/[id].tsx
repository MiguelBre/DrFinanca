import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { GraficoPizza } from '@/components/GraficoPizza';
import { Aviso, Botao, Cartao, Carregando, Corpo, Segmentos, Subtitulo, Tela, Transicao } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria } from '@/lib/categorias';
import { formatarData, rotuloPeriodo } from '@/lib/datas';
import { excluirRelatorio, obterRelatorio } from '@/lib/db';
import { formatarReais } from '@/lib/dinheiro';
import { useDados } from '@/lib/useDados';

export default function VerRelatorio() {
  const Cores = useCores();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados: r, erro } = useDados(() => obterRelatorio(id), id);
  const [lado, setLado] = useState<'despesa' | 'receita'>('despesa');

  if (erro) return <Tela><Aviso tipo="perigo">{erro}</Aviso></Tela>;
  if (!r) return <Carregando />;

  const lista = r.por_categoria.filter((c) => c.tipo === lado);

  return (
    <Tela bordas={['bottom']}>
      <Cartao>
        <Subtitulo>
          {r.tipo_periodo === 'ciclo' ? 'Relatório do ciclo' : `Relatório ${r.tipo_periodo}`} · {rotuloPeriodo(r.tipo_periodo, r.inicio, r.fim)}
        </Subtitulo>
        <Corpo style={{ fontSize: 12, color: Cores.textoSecundario }}>
          {formatarData(r.inicio)} a {formatarData(r.fim)} · {r.qtd_transacoes} transações{r.agendado ? ' · gerado automaticamente' : ''}
        </Corpo>
        <View style={{ marginTop: Espaco.md, gap: 4 }}>
          <Linha rotulo="Receitas" valor={formatarReais(r.total_receitas_centavos)} cor={Cores.receita} />
          <Linha rotulo="Despesas" valor={formatarReais(r.total_despesas_centavos)} cor={Cores.despesa} />
          <Linha
            rotulo={r.resultado_centavos >= 0 ? 'Lucro do período' : 'Prejuízo do período'}
            valor={formatarReais(r.resultado_centavos)}
            cor={r.resultado_centavos >= 0 ? Cores.receita : Cores.despesa}
            forte
          />
        </View>
      </Cartao>

      {/* Relatório do ciclo: limites atingidos / não atingidos, sobra e excesso por categoria */}
      {r.limites && r.limites.length > 0 && (
        <Cartao>
          <Subtitulo termo="ciclo">Limites do ciclo</Subtitulo>
          {r.renda_centavos != null && (
            <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginBottom: Espaco.sm }}>
              Renda do ciclo {formatarReais(r.renda_centavos)} · não atribuído{' '}
              {formatarReais(r.renda_centavos - r.limites.reduce((s, l) => s + l.limite_centavos, 0))}
            </Corpo>
          )}
          {r.limites.map((l) => {
            const saldo = l.limite_centavos - l.gasto_centavos;
            return (
              <View key={l.categoria} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text style={{ color: Cores.texto, flex: 1 }} numberOfLines={1}>
                  {saldo >= 0 ? '✓ ' : '✗ '}
                  {categoria(l.categoria).nome}
                </Text>
                <Text style={{ color: Cores.textoSecundario, fontSize: 12, marginRight: Espaco.sm }}>
                  {formatarReais(l.gasto_centavos)} / {formatarReais(l.limite_centavos)}
                </Text>
                <Text style={{ color: saldo >= 0 ? Cores.receita : Cores.despesa, fontWeight: '700', fontSize: 12, minWidth: 90, textAlign: 'right' }}>
                  {saldo >= 0 ? `sobra ${formatarReais(saldo)}` : `+${formatarReais(-saldo)}`}
                </Text>
              </View>
            );
          })}
        </Cartao>
      )}

      <Cartao>
        <Segmentos
          opcoes={[
            { valor: 'despesa', rotulo: 'Despesas por categoria' },
            { valor: 'receita', rotulo: 'Receitas' },
          ]}
          valor={lado}
          aoMudar={setLado}
        />
        <Transicao chave={lado}>
          <GraficoPizza dados={lista} />
        </Transicao>
        {lista.length > 0 && (
          <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginTop: Espaco.md }}>
            Maior {lado === 'despesa' ? 'gasto' : 'receita'}: {categoria(lista[0].categoria).nome}
          </Corpo>
        )}
      </Cartao>

      <Botao
        titulo="Excluir relatório"
        variante="texto"
        aoTocar={() =>
          Alert.alert('Excluir relatório?', '', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Excluir', style: 'destructive', onPress: () => excluirRelatorio(r.id).then(() => router.back()) },
          ])
        }
      />
    </Tela>
  );
}

function Linha({ rotulo, valor, cor, forte }: { rotulo: string; valor: string; cor: string; forte?: boolean }) {
  const Cores = useCores();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={{ color: Cores.texto, fontWeight: forte ? '700' : '400' }}>{rotulo}</Text>
      <Text style={{ color: cor, fontWeight: '700' }}>{valor}</Text>
    </View>
  );
}
