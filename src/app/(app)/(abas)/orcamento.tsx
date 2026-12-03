import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { CampoLimite, definicaoDeEntrada, descreverDefinicao, entradaDeDefinicao, type EntradaLimite } from '@/components/CampoLimite';
import { LinhaLimite } from '@/components/LinhaLimite';
import {
  Ajuda,
  Aviso,
  Botao,
  Cartao,
  Corpo,
  Folha,
  Icone,
  IconeCategoria,
  Subtitulo,
  Tela,
  Titulo,
  Transicao,
  Vazio,
} from '@/components/ui';
import { Espaco } from '@/constants/theme';
import type { TermoId } from '@/lib/glossario';
import { useCores } from '@/lib/tema';
import { categoria, todasCategorias } from '@/lib/categorias';
import { useCategorias } from '@/lib/categoriasContexto';
import { formatarData } from '@/lib/datas';
import { salvarLimites } from '@/lib/db';
import { formatarReais } from '@/lib/dinheiro';
import {
  distribuirNaoAtribuido,
  rotuloCiclo,
  sugerirAjustes,
  type AcaoSugestao,
  type DefinicaoLimite,
  type Orcamento,
} from '@/lib/orcamento';
import { carregarOrcamento, sincronizarOrcamento } from '@/lib/orcamentoServico';
import { traduzirErro } from '@/lib/supabase';
import { useDados } from '@/lib/useDados';

interface AlvoLimite {
  categoria: string;
  /** definição atual (centavos ou { percentual }); null = ainda sem limite */
  atual: DefinicaoLimite | null;
  /** valor sugerido em centavos (vem das sugestões) */
  sugerido?: number;
}

/**
 * ORIENTAÇÃO ORÇAMENTÁRIA — limites por categoria no ciclo de pagamento.
 * Ver regras em src/lib/orcamento.ts e docs/REQUISITOS.md (seção 5).
 */
export default function OrcamentoTela() {
  const Cores = useCores();
  const { versao } = useCategorias();
  const { dados, erro, atualizando, recarregar } = useDados(() => carregarOrcamento(), String(versao));
  const [editando, setEditando] = useState<AlvoLimite | null>(null);

  const o = dados?.orcamento ?? null;

  async function aplicarAcao(acao: AcaoSugestao) {
    if (!o) return;
    if (acao.tipo === 'ajustar_limite') {
      setEditando({ categoria: acao.categoria, atual: dados?.limites[acao.categoria] ?? null, sugerido: acao.novo_valor_centavos });
    } else if (acao.tipo === 'criar_categoria') {
      router.push({ pathname: '/categoria', params: { nome: acao.nome, tipo: 'despesa', limite: String(acao.valor_centavos) } });
    } else {
      distribuir(o);
    }
  }

  function distribuir(orc: Orcamento) {
    const valores = distribuirNaoAtribuido(orc.nao_atribuido_centavos, orc.sem_limite);
    const linhas = Object.entries(valores)
      .map(([c, v]) => `• ${categoria(c).nome}: ${formatarReais(v)}`)
      .join('\n');
    Alert.alert(
      'Distribuir não atribuído?',
      `${formatarReais(Math.max(0, orc.nao_atribuido_centavos))} serão divididos igualmente:\n\n${linhas}\n\nVocê pode ajustar cada limite depois.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Distribuir',
          onPress: async () => {
            try {
              await salvarLimites(valores, orc.renda_principal_centavos);
              await sincronizarOrcamento();
              recarregar();
            } catch (e) {
              Alert.alert('Erro', traduzirErro(e));
            }
          },
        },
      ],
    );
  }

  if (dados && !dados.principal) {
    return (
      <Tela atualizando={atualizando} aoAtualizar={recarregar}>
        <Titulo termo="orcamento">Orçamento</Titulo>
        <Aviso tipo="alerta" titulo="Cadastre sua renda principal" termo="renda_principal">
          O orçamento funciona por ciclo de pagamento: do dia em que você recebe até a véspera do próximo. Cadastre a
          renda (ex.: salário) para começar.
        </Aviso>
        <Botao titulo="Cadastrar renda" icone="cash-plus" aoTocar={() => router.push('/fonte-renda')} />
      </Tela>
    );
  }

  const sugestoes = o ? sugerirAjustes(o, todasCategorias()) : [];

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo termo="orcamento">Orçamento</Titulo>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}

      {o && (
        <>
          <Cartao style={{ backgroundColor: Cores.primaria, borderColor: Cores.primaria }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: '#ffffffcc', fontSize: 12 }}>Ciclo {rotuloCiclo(o.ciclo)}</Text>
              <Ajuda termo="ciclo" cor="#fff" tamanho={13} />
            </View>
            <Text style={{ color: '#fff', fontSize: 13, marginTop: 2 }}>
              Próximo pagamento: {formatarData(o.ciclo.proximoPagamento)} · resumo na véspera
            </Text>
            <View style={{ flexDirection: 'row', marginTop: Espaco.md, gap: Espaco.md }}>
              <Numero rotulo="Renda do ciclo" termo="renda_ciclo" valor={o.renda_centavos} />
              <Numero rotulo="Gasto" valor={o.gasto_centavos} />
            </View>
            <View style={{ flexDirection: 'row', marginTop: Espaco.sm, gap: Espaco.md }}>
              <Numero rotulo="Não atribuído" termo="nao_atribuido" valor={o.nao_atribuido_centavos} destaque={o.nao_atribuido_centavos !== 0} />
              <Numero rotulo="Sobra dos limites" termo="sobra" valor={o.sobra_centavos} />
            </View>
            {o.a_vencer_centavos > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: Espaco.sm }}>
                <Text style={{ color: '#ffffffcc', fontSize: 11, flexShrink: 1 }}>
                  {formatarReais(o.a_vencer_centavos)} em contas a vencer no ciclo já estão reservados nos limites.
                </Text>
                <Ajuda termo="a_vencer" cor="#fff" tamanho={13} />
              </View>
            )}
            {o.extras_centavos > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: Espaco.sm }}>
                <Text style={{ color: '#ffffffcc', fontSize: 11, flexShrink: 1 }}>
                  Inclui {formatarReais(o.extras_centavos)} de receitas extras neste ciclo.
                </Text>
                <Ajuda termo="renda_extra" cor="#fff" tamanho={13} />
              </View>
            )}
          </Cartao>

          {sugestoes.map((s) => (
            <Aviso key={s.id} tipo={s.nivel} titulo={s.titulo} termo={s.id === 'sem-limite' ? 'limite' : s.id === 'nao-atribuido' || s.id === 'atribuido-demais' ? 'nao_atribuido' : undefined}>
              <Text style={{ color: Cores.texto }}>{s.texto}</Text>
              {s.acoes.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm, marginTop: Espaco.sm }}>
                  {s.acoes.map((a) => (
                    <Botao
                      key={a.rotulo}
                      titulo={a.rotulo}
                      variante="secundario"
                      style={{ minHeight: 36, paddingHorizontal: 12 }}
                      aoTocar={() => aplicarAcao(a.acao)}
                    />
                  ))}
                </View>
              )}
            </Aviso>
          ))}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Subtitulo termo="limite">Limites por categoria</Subtitulo>
            <Botao titulo="Categorias" variante="texto" icone="shape" style={{ minHeight: 0 }} aoTocar={() => router.push('/categorias')} />
          </View>

          <Transicao chave={String(versao)}>
            <Cartao>
              {o.itens.length === 0 && o.sem_limite.length === 0 ? (
                <Vazio texto="Nenhuma categoria de despesa." />
              ) : (
                <>
                  {o.itens.map((i) => (
                    <LinhaLimite
                      key={i.categoria}
                      item={i}
                      semLimite={o.sem_limite.includes(i.categoria)}
                      aoTocar={() => setEditando({ categoria: i.categoria, atual: dados?.limites[i.categoria] ?? null })}
                    />
                  ))}
                  {o.sem_limite
                    .filter((c) => !o.itens.some((i) => i.categoria === c))
                    .map((c) => (
                      <Pressable
                        key={c}
                        onPress={() => setEditando({ categoria: c, atual: null })}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
                        <IconeCategoria id={c} />
                        <Text style={{ flex: 1, color: Cores.texto }}>{categoria(c).nome}</Text>
                        <Text style={{ color: Cores.alerta, fontSize: 12, fontWeight: '600' }}>Definir limite</Text>
                      </Pressable>
                    ))}
                </>
              )}
            </Cartao>
          </Transicao>
          <Corpo style={{ fontSize: 12, color: Cores.textoSecundario }}>
            Você recebe um aviso ao usar 80% de um limite e outro ao ultrapassá-lo. Toque numa categoria para alterar o limite.
          </Corpo>
        </>
      )}

      <FolhaLimite
        alvo={editando}
        rendaPrincipal_centavos={dados?.principal?.valor_centavos ?? 0}
        aoFechar={() => setEditando(null)}
        aoSalvar={() => {
          setEditando(null);
          recarregar();
        }}
      />
    </Tela>
  );
}

function Numero({ rotulo, valor, destaque, termo }: { rotulo: string; valor: number; destaque?: boolean; termo?: TermoId }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={{ color: '#ffffffcc', fontSize: 12 }}>{rotulo}</Text>
        {termo && <Ajuda termo={termo} cor="#fff" tamanho={13} />}
      </View>
      <Text style={{ color: destaque ? (valor < 0 ? '#FFD1D1' : '#FFF3C4') : '#fff', fontWeight: '700', fontSize: 16 }}>
        {formatarReais(valor)}
      </Text>
    </View>
  );
}

/** Alterar limite com passo extra de confirmação (resposta 14: vale já para o ciclo atual).
 *  O limite pode ser em reais ou em % da renda principal (pedido da equipe, 30/11). */
function FolhaLimite({
  alvo,
  rendaPrincipal_centavos,
  aoFechar,
  aoSalvar,
}: {
  alvo: AlvoLimite | null;
  rendaPrincipal_centavos: number;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const Cores = useCores();
  const [entrada, setEntrada] = useState<EntradaLimite>({ modo: 'valor', texto: '' });
  const [chave, setChave] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const chaveAtual = alvo ? `${alvo.categoria}|${alvo.sugerido ?? ''}` : null;
  if (alvo && chave !== chaveAtual) {
    setChave(chaveAtual);
    // sugestão de ajuste vem em reais; senão abre no formato em que o limite está salvo
    setEntrada(entradaDeDefinicao(alvo.sugerido != null ? alvo.sugerido : alvo.atual));
    setErro(null);
  }

  function confirmar() {
    if (!alvo) return;
    const novo = definicaoDeEntrada(entrada);
    if (novo == null) return setErro(entrada.modo === 'valor' ? 'Informe um valor válido (R$ 0 é permitido).' : 'Informe uma porcentagem de 0 a 100.');
    if (alvo.atual != null && JSON.stringify(novo) === JSON.stringify(alvo.atual)) return aoFechar();
    const nome = categoria(alvo.categoria).nome;
    const de = alvo.atual == null ? 'sem limite' : descreverDefinicao(alvo.atual, rendaPrincipal_centavos);
    const para = descreverDefinicao(novo, rendaPrincipal_centavos);
    const aviso = typeof novo === 'object' ? '\n\nComo é uma porcentagem, o limite acompanha a renda principal se ela mudar.' : '';
    Alert.alert(
      'Confirmar alteração de limite',
      `${nome}: de ${de} para ${para}.\n\nA mudança vale já para o ciclo atual.${aviso}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            setSalvando(true);
            try {
              await salvarLimites({ [alvo.categoria]: novo }, rendaPrincipal_centavos);
              await sincronizarOrcamento();
              setChave(null);
              aoSalvar();
            } catch (e) {
              setErro(traduzirErro(e));
            } finally {
              setSalvando(false);
            }
          },
        },
      ],
    );
  }

  return (
    <Folha
      visivel={!!alvo}
      aoFechar={() => {
        setChave(null);
        aoFechar();
      }}
      titulo={`Limite: ${alvo ? categoria(alvo.categoria).nome : ''}`}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginBottom: Espaco.sm }}>
        Atual: {alvo?.atual == null ? 'sem limite' : descreverDefinicao(alvo.atual, rendaPrincipal_centavos)}
      </Corpo>
      <CampoLimite valor={entrada} aoMudar={setEntrada} rendaPrincipal_centavos={rendaPrincipal_centavos} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: Espaco.md }}>
        <Icone nome="shield-check" cor={Cores.textoSecundario} tamanho={16} />
        <Text style={{ fontSize: 12, color: Cores.textoSecundario, flex: 1 }}>Você vai confirmar a alteração no próximo passo.</Text>
      </View>
      <Botao titulo="Continuar" aoTocar={confirmar} carregando={salvando} />
    </Folha>
  );
}
