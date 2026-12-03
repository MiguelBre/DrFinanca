import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Aviso, Botao, Cartao, Corpo, Folha, Icone, IconeCategoria, LinhaSwitch, Rotulo, SeletorCategoria, Subtitulo, Tela } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria, type CategoriaId } from '@/lib/categorias';
import { formatarData } from '@/lib/datas';
import { atualizarPerfil, criarTransacoes, listarTransacoes } from '@/lib/db';
import { formatarComSinal, formatarReais } from '@/lib/dinheiro';
import {
  aplicarMapeamentoCSV,
  detectarMapeamento,
  lerCSVBruto,
  lerOFX,
  marcarDuplicatas,
  type LinhaImportada,
  type MapeamentoCSV,
} from '@/lib/importacao';
import { lerArquivo } from '@/lib/arquivo';
import { sincronizarOrcamento } from '@/lib/orcamentoServico';
import { traduzirErro } from '@/lib/supabase';

type Etapa = 'escolher' | 'mapear' | 'revisar' | 'concluido';

/** RF002 — importação de extrato CSV ou OFX (somente esses formatos — resposta 5). */
export default function Importar() {
  const Cores = useCores();
  const [etapa, setEtapa] = useState<Etapa>('escolher');
  const [formato, setFormato] = useState<'csv' | 'ofx'>('csv');
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [csv, setCsv] = useState<{ cabecalho: string[]; linhas: string[][] } | null>(null);
  const [mapa, setMapa] = useState<MapeamentoCSV | null>(null);
  const [linhas, setLinhas] = useState<LinhaImportada[]>([]);
  const [ignoradas, setIgnoradas] = useState(0);
  const [saldoOFX, setSaldoOFX] = useState<{ valor_centavos: number; data: string } | null>(null);
  const [usarSaldo, setUsarSaldo] = useState(false);
  const [editando, setEditando] = useState<LinhaImportada | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [importadas, setImportadas] = useState(0);

  async function escolherArquivo() {
    setErro(null);
    const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false, type: '*/*' });
    if (r.canceled || !r.assets?.length) return;
    const arq = r.assets[0];
    const nome = arq.name.toLowerCase();
    if (!nome.endsWith('.csv') && !nome.endsWith('.ofx') && !nome.endsWith('.txt')) {
      return setErro('Formato não suportado. Envie um extrato .CSV ou .OFX exportado pelo seu banco.');
    }
    setOcupado(true);
    setNomeArquivo(arq.name);
    try {
      const texto = await lerArquivo(arq.uri);
      if (nome.endsWith('.ofx') || /<OFX>/i.test(texto)) {
        setFormato('ofx');
        const res = lerOFX(texto);
        if (!res.linhas.length) throw new Error('Nenhuma transação encontrada no arquivo OFX.');
        setSaldoOFX(res.saldo ?? null);
        await revisar(res.linhas);
      } else {
        setFormato('csv');
        const bruto = lerCSVBruto(texto);
        if (!bruto.linhas.length) throw new Error('O arquivo CSV está vazio.');
        setCsv(bruto);
        setMapa(detectarMapeamento(bruto.cabecalho, bruto.linhas) ?? { colData: 0, colDescricao: 1, colValor: 2, inverterSinal: false });
        setEtapa('mapear');
      }
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function revisar(lista: LinhaImportada[]) {
    if (!lista.length) throw new Error('Nenhuma linha válida encontrada. Verifique as colunas escolhidas.');
    const datas = lista.map((l) => l.data).sort();
    const existentes = await listarTransacoes(datas[0], datas[datas.length - 1]);
    setLinhas(marcarDuplicatas(lista, existentes));
    setEtapa('revisar');
  }

  async function confirmarMapeamento() {
    if (!csv || !mapa) return;
    setErro(null);
    setOcupado(true);
    try {
      const r = aplicarMapeamentoCSV(csv.linhas, mapa);
      setIgnoradas(r.ignoradas);
      await revisar(r.linhas);
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function importar() {
    const sel = linhas.filter((l) => l.selecionada);
    if (!sel.length) return setErro('Selecione ao menos uma transação.');
    setOcupado(true);
    setErro(null);
    try {
      await criarTransacoes(
        sel.map((l) => ({
          tipo: l.tipo,
          valor_centavos: l.valor_centavos,
          descricao: l.descricao,
          data: l.data,
          categoria: l.categoria,
          origem: formato,
          fitid: l.fitid,
          categoria_auto: l.categoria_auto,
        })),
      );
      if (usarSaldo && saldoOFX) {
        await atualizarPerfil({ saldo_inicial_centavos: saldoOFX.valor_centavos, saldo_inicial_data: saldoOFX.data });
      }
      sincronizarOrcamento();
      setImportadas(sel.length);
      setEtapa('concluido');
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setOcupado(false);
    }
  }

  function alternar(chave: string) {
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, selecionada: !l.selecionada } : l)));
  }

  function trocarCategoria(chave: string, cat: CategoriaId) {
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, categoria: cat, categoria_auto: false } : l)));
    setEditando(null);
  }

  // ------------------------------------------------------------------ telas
  if (etapa === 'concluido') {
    return (
      <Tela bordas={['bottom']}>
        <Aviso tipo="info" titulo="Importação concluída" icone="check-circle">
          {`${importadas} transação(ões) importadas de ${nomeArquivo}.`}
        </Aviso>
        <Botao titulo="Ver transações" aoTocar={() => router.back()} />
      </Tela>
    );
  }

  if (etapa === 'mapear' && csv && mapa) {
    const amostra = csv.linhas.slice(0, 3);
    return (
      <Tela bordas={['bottom']}>
        <Subtitulo>Confira as colunas</Subtitulo>
        <Corpo style={{ color: Cores.textoSecundario }}>
          Cada banco usa um formato de CSV. Detectamos as colunas automaticamente; ajuste se algo estiver errado.
        </Corpo>
        {erro && <Aviso tipo="perigo">{erro}</Aviso>}
        <SeletorColuna rotulo="Data" cab={csv.cabecalho} valor={mapa.colData} aoMudar={(i) => setMapa({ ...mapa, colData: i })} />
        <SeletorColuna rotulo="Descrição" cab={csv.cabecalho} valor={mapa.colDescricao} aoMudar={(i) => setMapa({ ...mapa, colDescricao: i })} />
        <SeletorColuna rotulo="Valor" cab={csv.cabecalho} valor={mapa.colValor} aoMudar={(i) => setMapa({ ...mapa, colValor: i })} />
        <LinhaSwitch
          rotulo="Despesas aparecem como valores positivos"
          ajuda="Ative para faturas de cartão, em que cada compra vem com valor positivo."
          valor={mapa.inverterSinal}
          aoMudar={(v) => setMapa({ ...mapa, inverterSinal: v })}
        />
        <Cartao>
          <Rotulo>Prévia</Rotulo>
          {amostra.map((l, i) => (
            <Text key={i} style={{ fontSize: 12, color: Cores.texto, marginBottom: 4 }} numberOfLines={1}>
              {l[mapa.colData]} · {l[mapa.colDescricao]} · {l[mapa.colValor]}
            </Text>
          ))}
        </Cartao>
        <Botao titulo="Continuar" aoTocar={confirmarMapeamento} carregando={ocupado} />
        <Botao titulo="Escolher outro arquivo" variante="texto" aoTocar={() => setEtapa('escolher')} />
      </Tela>
    );
  }

  if (etapa === 'revisar') {
    const sel = linhas.filter((l) => l.selecionada);
    const dups = linhas.filter((l) => l.duplicada).length;
    const autos = sel.filter((l) => l.categoria_auto).length;
    const rec = sel.filter((l) => l.tipo === 'receita').reduce((s, l) => s + l.valor_centavos, 0);
    const desp = sel.filter((l) => l.tipo === 'despesa').reduce((s, l) => s + l.valor_centavos, 0);
    return (
      <Tela bordas={['bottom']}>
        <Subtitulo>Revise antes de importar</Subtitulo>
        <Corpo style={{ color: Cores.textoSecundario }}>
          {nomeArquivo} · {linhas.length} linhas{ignoradas ? ` · ${ignoradas} ignoradas (sem data ou valor)` : ''}
        </Corpo>
        {erro && <Aviso tipo="perigo">{erro}</Aviso>}
        {dups > 0 && (
          <Aviso tipo="alerta" titulo={`${dups} possível(is) duplicata(s)`}>
            Encontramos transações já cadastradas com a mesma data e valor. Elas foram desmarcadas; marque se quiser importar mesmo assim.
          </Aviso>
        )}
        {autos > 0 && (
          <Aviso tipo="alerta" titulo="Categorias sugeridas automaticamente" icone="robot-outline">
            {`${autos} categoria(s) foram escolhidas pelo sistema com base na descrição. Toque na categoria para alterar.`}
          </Aviso>
        )}
        {saldoOFX && (
          <Cartao>
            <LinhaSwitch
              rotulo={`Usar saldo do extrato como saldo inicial`}
              ajuda={`${formatarReais(saldoOFX.valor_centavos)} em ${formatarData(saldoOFX.data)}`}
              valor={usarSaldo}
              aoMudar={setUsarSaldo}
            />
          </Cartao>
        )}
        <Cartao>
          {linhas.map((l) => (
            <View key={l.chave} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.sm, paddingVertical: 6, opacity: l.selecionada ? 1 : 0.5 }}>
              <Pressable onPress={() => alternar(l.chave)} hitSlop={8}>
                <Icone nome={l.selecionada ? 'checkbox-marked' : 'checkbox-blank-outline'} cor={Cores.primaria} />
              </Pressable>
              <Pressable onPress={() => setEditando(l)}>
                <IconeCategoria id={l.categoria} tamanho={32} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, color: Cores.texto }} numberOfLines={1}>
                  {l.descricao}
                </Text>
                <Text style={{ fontSize: 11, color: l.duplicada ? Cores.alerta : Cores.textoSecundario }} onPress={() => setEditando(l)}>
                  {formatarData(l.data)} · {categoria(l.categoria).nome}
                  {l.categoria_auto ? ' (auto)' : ''}
                  {l.duplicada ? ' · possível duplicata' : ''}
                </Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: l.tipo === 'despesa' ? Cores.despesa : Cores.receita }}>
                {formatarComSinal(l.valor_centavos, l.tipo)}
              </Text>
            </View>
          ))}
        </Cartao>
        <Corpo>
          {sel.length} selecionadas · receitas {formatarReais(rec)} · despesas {formatarReais(desp)}
        </Corpo>
        <Botao titulo={`Importar ${sel.length} transação(ões)`} aoTocar={importar} carregando={ocupado} />

        <Folha visivel={!!editando} aoFechar={() => setEditando(null)} titulo="Alterar categoria">
          {editando && (
            <>
              <Corpo style={{ marginBottom: Espaco.md }}>{editando.descricao}</Corpo>
              <SeletorCategoria tipo={editando.tipo} valor={editando.categoria} aoMudar={(c) => trocarCategoria(editando.chave, c)} />
            </>
          )}
        </Folha>
      </Tela>
    );
  }

  return (
    <Tela bordas={['bottom']}>
      <Aviso tipo="info" titulo="Como exportar o extrato" termo="extrato">
        No app ou site do seu banco, procure por “Extrato” e exporte em formato OFX (Money/Quicken) ou CSV (Excel).
        Depois salve o arquivo no celular e escolha abaixo.
      </Aviso>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Botao titulo="Escolher arquivo CSV ou OFX" icone="file-upload" aoTocar={escolherArquivo} carregando={ocupado} />
      <Corpo style={{ fontSize: 12, color: Cores.textoSecundario }}>
        As categorias são sugeridas automaticamente pela descrição e podem ser alteradas. Transações repetidas são sinalizadas.
      </Corpo>
    </Tela>
  );
}

function SeletorColuna({ rotulo, cab, valor, aoMudar }: { rotulo: string; cab: string[]; valor: number; aoMudar: (i: number) => void }) {
  const Cores = useCores();
  return (
    <View style={{ marginBottom: Espaco.sm }}>
      <Rotulo>{rotulo}</Rotulo>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm }}>
        {cab.map((c, i) => {
          const ativo = i === valor;
          return (
            <Pressable
              key={i}
              onPress={() => aoMudar(i)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: ativo ? Cores.primaria : Cores.borda,
                backgroundColor: ativo ? Cores.primaria : Cores.superficie,
              }}>
              <Text style={{ color: ativo ? '#fff' : Cores.texto, fontSize: 13 }}>{c || `Coluna ${i + 1}`}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
