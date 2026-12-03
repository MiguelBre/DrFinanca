import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { GraficoPizza } from '@/components/GraficoPizza';
import { Ajuda, Aviso, Botao, Cartao, Corpo, Icone, Segmentos, Subtitulo, Tela, Titulo, Transicao, Vazio } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import type { TermoId } from '@/lib/glossario';
import { useCores } from '@/lib/tema';
import { formatarData, periodo, rotuloPeriodo } from '@/lib/datas';
import { excluirRelatorio, listarRelatorios, salvarRelatorio } from '@/lib/db';
import { formatarReais } from '@/lib/dinheiro';
import { gerarRelatorio, RelatorioIndisponivel, type DadosRelatorio } from '@/lib/relatorios';
import { traduzirErro } from '@/lib/supabase';
import type { TipoPeriodo } from '@/lib/types';
import { useDados } from '@/lib/useDados';

async function carregar() {
  return { relatorios: await listarRelatorios() };
}

/** RF007 (relatórios) + RF008 (gráfico de pizza por categoria, período semanal/mensal/anual). */
export default function Relatorios() {
  const Cores = useCores();
  const [tipo, setTipo] = useState<Exclude<TipoPeriodo, 'ciclo'>>('mensal');
  const [deslocamento, setDeslocamento] = useState(0);
  const [gerado, setGerado] = useState<DadosRelatorio | null>(null);
  const [lado, setLado] = useState<'despesa' | 'receita'>('despesa');
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { dados, recarregar, atualizando } = useDados(carregar);

  const p = periodo(tipo, new Date(), deslocamento);

  function mudarPeriodo(novoTipo: Exclude<TipoPeriodo, 'ciclo'>, novoDesl: number) {
    setTipo(novoTipo);
    setDeslocamento(novoDesl);
    setGerado(null);
    setErro(null);
  }

  async function gerar() {
    setErro(null);
    setGerado(null);
    setGerando(true);
    try {
      setGerado(await gerarRelatorio(tipo, p.inicio, p.fim));
    } catch (e) {
      setErro(e instanceof RelatorioIndisponivel ? e.message : traduzirErro(e));
    } finally {
      setGerando(false);
    }
  }

  async function salvar() {
    if (!gerado) return;
    setSalvando(true);
    try {
      const id = await salvarRelatorio(gerado);
      setGerado(null);
      await recarregar();
      router.push({ pathname: '/relatorio/[id]', params: { id } });
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo>Relatórios</Titulo>

      <Cartao>
        <Subtitulo>Gerar relatório</Subtitulo>
        <View style={{ height: Espaco.sm }} />
        <Segmentos<Exclude<TipoPeriodo, 'ciclo'>>
          opcoes={[
            { valor: 'semanal', rotulo: 'Semanal' },
            { valor: 'mensal', rotulo: 'Mensal' },
            { valor: 'anual', rotulo: 'Anual' },
          ]}
          valor={tipo}
          aoMudar={(t) => mudarPeriodo(t, 0)}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Espaco.md }}>
          <Pressable hitSlop={12} onPress={() => mudarPeriodo(tipo, deslocamento - 1)}>
            <Icone nome="chevron-left" tamanho={28} cor={Cores.primaria} />
          </Pressable>
          <Text style={{ fontSize: 16, fontWeight: '700', color: Cores.texto }}>{p.rotulo}</Text>
          <Pressable hitSlop={12} onPress={() => mudarPeriodo(tipo, deslocamento + 1)}>
            <Icone nome="chevron-right" tamanho={28} cor={Cores.primaria} />
          </Pressable>
        </View>
        <Botao titulo="Gerar" icone="chart-pie" aoTocar={gerar} carregando={gerando} />
      </Cartao>

      {erro && <Aviso tipo="alerta">{erro}</Aviso>}

      {gerado && (
        <Transicao chave={`${gerado.tipo_periodo}|${gerado.inicio}`}>
        <Cartao>
          <Subtitulo>{rotuloPeriodo(gerado.tipo_periodo, gerado.inicio)}</Subtitulo>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: Espaco.md }}>
            <Total rotulo="Receitas" termo="receita" valor={gerado.total_receitas_centavos} cor={Cores.receita} />
            <Total rotulo="Despesas" termo="despesa" valor={gerado.total_despesas_centavos} cor={Cores.despesa} />
            <Total rotulo={gerado.resultado_centavos >= 0 ? 'Lucro' : 'Prejuízo'} valor={gerado.resultado_centavos} cor={gerado.resultado_centavos >= 0 ? Cores.receita : Cores.despesa} />
          </View>
          <Segmentos
            opcoes={[
              { valor: 'despesa', rotulo: 'Despesas' },
              { valor: 'receita', rotulo: 'Receitas' },
            ]}
            valor={lado}
            aoMudar={setLado}
          />
          <Transicao chave={lado}>
            <GraficoPizza dados={gerado.por_categoria.filter((c) => c.tipo === lado)} />
          </Transicao>
          <View style={{ height: Espaco.md }} />
          <Botao titulo="Salvar na minha conta" icone="content-save" aoTocar={salvar} carregando={salvando} />
        </Cartao>
        </Transicao>
      )}

      <Aviso tipo="info" icone="calendar-sync" titulo="Resumo automático do ciclo">
        Na véspera do seu pagamento você recebe o resumo do ciclo no celular, e o relatório completo do ciclo fica
        salvo aqui automaticamente.
      </Aviso>

      <Subtitulo>Relatórios salvos</Subtitulo>
      <Cartao>
        {!dados?.relatorios.length ? (
          <Vazio icone="file-chart-outline" texto="Nenhum relatório salvo." />
        ) : (
          dados.relatorios.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => router.push({ pathname: '/relatorio/[id]', params: { id: r.id } })}
              onLongPress={() =>
                Alert.alert('Excluir relatório?', '', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Excluir', style: 'destructive', onPress: () => excluirRelatorio(r.id).then(recarregar) },
                ])
              }
              style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
              <Icone nome={r.agendado ? 'calendar-sync' : 'file-chart'} cor={Cores.primaria} />
              <View style={{ flex: 1 }}>
                <Corpo>
                  {(r.tipo_periodo === 'ciclo' ? 'Ciclo' : r.tipo_periodo.charAt(0).toUpperCase() + r.tipo_periodo.slice(1))} · {rotuloPeriodo(r.tipo_periodo, r.inicio, r.fim)}
                </Corpo>
                <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>
                  {r.agendado ? 'Automático · ' : ''}gerado em {formatarData(r.criado_em.slice(0, 10))}
                </Text>
              </View>
              <Text style={{ fontWeight: '700', color: r.resultado_centavos >= 0 ? Cores.receita : Cores.despesa }}>
                {formatarReais(r.resultado_centavos)}
              </Text>
            </Pressable>
          ))
        )}
      </Cartao>
      {!!dados?.relatorios.length && <Corpo style={{ fontSize: 12, color: Cores.textoSecundario }}>Pressione e segure um relatório para excluí-lo.</Corpo>}
    </Tela>
  );
}

function Total({ rotulo, valor, cor, termo }: { rotulo: string; valor: number; cor: string; termo?: TermoId }) {
  const Cores = useCores();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>{rotulo}</Text>
        {termo && <Ajuda termo={termo} tamanho={13} />}
      </View>
      <Text style={{ fontSize: 14, fontWeight: '700', color: cor }}>{formatarReais(valor)}</Text>
    </View>
  );
}
