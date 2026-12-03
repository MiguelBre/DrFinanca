import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Aviso, Botao, Campo, Cartao, Corpo, Folha, IconeCategoria, Segmentos, Subtitulo, Tela, Titulo, Transicao, Valor, Vazio } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { formatarData, hojeISO, lerDataBR, mascaraData, periodo } from '@/lib/datas';
import { desfazerPagamento, excluirFinanciamento, listarContas, listarFinanciamentos, pagarConta } from '@/lib/db';
import { formatarReais, mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { sincronizarContas } from '@/lib/sincronizar';
import { traduzirErro } from '@/lib/supabase';
import type { Conta } from '@/lib/types';
import { useDados } from '@/lib/useDados';

type Aba = 'pendentes' | 'pagas' | 'financiamentos';

async function carregar() {
  const [contas, financiamentos] = await Promise.all([listarContas(), listarFinanciamentos()]);
  return { contas, financiamentos };
}

export default function Contas() {
  const Cores = useCores();
  const [aba, setAba] = useState<Aba>('pendentes');
  const { dados, erro, atualizando, recarregar } = useDados(carregar);
  const [pagando, setPagando] = useState<Conta | null>(null);
  const hoje = hojeISO();

  const pendentes = (dados?.contas ?? []).filter((c) => c.status === 'pendente');
  const pagas = (dados?.contas ?? []).filter((c) => c.status === 'paga').reverse();
  const fimMes = periodo('mensal', new Date()).fim;
  const totalPendente30 = pendentes.filter((c) => c.vencimento <= fimMes).reduce((s, c) => s + c.valor_centavos, 0);

  function acoesPaga(c: Conta) {
    Alert.alert(c.descricao, `Paga em ${c.pago_em ? formatarData(c.pago_em) : '-'}`, [
      { text: 'Fechar', style: 'cancel' },
      {
        text: 'Desfazer pagamento',
        style: 'destructive',
        onPress: async () => {
          try {
            await desfazerPagamento(c.id);
            await sincronizarContas();
            recarregar();
          } catch (e) {
            Alert.alert('Erro', traduzirErro(e));
          }
        },
      },
    ]);
  }

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo termo="conta_pagar">Contas a pagar</Titulo>
      <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
        <Botao style={{ flex: 1 }} titulo="Conta" icone="plus" aoTocar={() => router.push('/conta')} />
        <Botao style={{ flex: 1 }} titulo="Financiamento" icone="bank-plus" variante="secundario" aoTocar={() => router.push('/financiamento')} />
      </View>
      <Botao titulo="Despesas recorrentes" icone="repeat" variante="texto" aoTocar={() => router.push('/(app)/(abas)/perfil')} />

      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Aviso tipo="info" icone="bell-ring" titulo={`Pendente até o fim do mês: ${formatarReais(totalPendente30)}`}>
        Você recebe um aviso no celular 7 dias e 1 dia antes de cada vencimento, às 9h.
      </Aviso>

      <Segmentos<Aba>
        opcoes={[
          { valor: 'pendentes', rotulo: `Pendentes (${pendentes.length})` },
          { valor: 'pagas', rotulo: 'Pagas' },
          { valor: 'financiamentos', rotulo: 'Financ.' },
        ]}
        valor={aba}
        aoMudar={setAba}
      />

      <Transicao chave={aba} style={{ gap: Espaco.md }}>
      {aba === 'pendentes' && (
        <Cartao>
          {pendentes.length === 0 ? (
            <Vazio icone="check-circle-outline" texto="Nenhuma conta pendente." />
          ) : (
            pendentes.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
                <IconeCategoria id={c.categoria} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', color: Cores.texto }} numberOfLines={1} onPress={() => router.push({ pathname: '/conta', params: { id: c.id } })}>
                    {c.descricao}
                  </Text>
                  <Text style={{ fontSize: 12, color: c.vencimento < hoje ? Cores.perigo : Cores.textoSecundario }}>
                    {c.vencimento < hoje ? 'VENCIDA em ' : 'Vence em '}
                    {formatarData(c.vencimento)}
                    {c.recorrencia_id ? ' · recorrente' : ''}
                  </Text>
                  <Valor centavos={c.valor_centavos} tamanho={14} colorir={false} />
                </View>
                <Botao titulo="Pagar" aoTocar={() => setPagando(c)} style={{ minHeight: 38, paddingHorizontal: 14 }} />
              </View>
            ))
          )}
        </Cartao>
      )}

      {aba === 'pagas' && (
        <Cartao>
          {pagas.length === 0 ? (
            <Vazio texto="Nenhuma conta paga ainda." />
          ) : (
            pagas.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
                <IconeCategoria id={c.categoria} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', color: Cores.texto }} numberOfLines={1} onPress={() => acoesPaga(c)}>
                    {c.descricao}
                  </Text>
                  <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>Paga em {c.pago_em ? formatarData(c.pago_em) : '-'}</Text>
                </View>
                <Valor centavos={c.valor_centavos} tipo="despesa" tamanho={14} />
              </View>
            ))
          )}
        </Cartao>
      )}

      {aba === 'financiamentos' &&
        (dados?.financiamentos.length ? (
          dados.financiamentos.map((f) => {
            const parcelas = (dados.contas ?? []).filter((c) => c.financiamento_id === f.id);
            const pagasF = parcelas.filter((c) => c.status === 'paga');
            const restante = parcelas.filter((c) => c.status === 'pendente').reduce((s, c) => s + c.valor_centavos, 0);
            const juros = parcelas.reduce((s, c) => s + (c.juros_centavos ?? 0), 0);
            return (
              <Cartao key={f.id}>
                <Subtitulo>{f.descricao}</Subtitulo>
                <Corpo style={{ color: Cores.textoSecundario, fontSize: 13 }}>
                  {formatarReais(f.valor_financiado_centavos)} · {String(f.taxa_juros).replace('.', ',')}% {f.taxa_periodo === 'mensal' ? 'a.m.' : 'a.a.'} ·{' '}
                  {f.sistema.toUpperCase()}
                </Corpo>
                <Corpo style={{ marginTop: Espaco.sm }}>
                  Parcelas pagas: {pagasF.length}/{f.num_parcelas}
                </Corpo>
                <Corpo>Saldo a pagar: {formatarReais(restante)}</Corpo>
                <Corpo>Total de juros: {formatarReais(juros)}</Corpo>
                <Botao
                  titulo="Excluir financiamento"
                  variante="texto"
                  aoTocar={() =>
                    Alert.alert('Excluir financiamento?', 'Todas as parcelas pendentes serão removidas. Pagamentos já feitos continuam no histórico.', [
                      { text: 'Cancelar', style: 'cancel' },
                      {
                        text: 'Excluir',
                        style: 'destructive',
                        onPress: async () => {
                          await excluirFinanciamento(f.id).catch((e) => Alert.alert('Erro', traduzirErro(e)));
                          await sincronizarContas().catch(() => {});
                          recarregar();
                        },
                      },
                    ])
                  }
                />
              </Cartao>
            );
          })
        ) : (
          <Cartao>
            <Vazio icone="bank" texto="Nenhum financiamento cadastrado." />
          </Cartao>
        ))}
      </Transicao>

      <FolhaPagamento
        conta={pagando}
        aoFechar={() => setPagando(null)}
        aoPagar={() => {
          setPagando(null);
          recarregar();
        }}
      />
    </Tela>
  );
}

/** Ao pagar, a conta vira transação (resposta 10). O valor pode ser ajustado (ex.: conta de luz). */
function FolhaPagamento({ conta, aoFechar, aoPagar }: { conta: Conta | null; aoFechar: () => void; aoPagar: () => void }) {
  const Cores = useCores();
  const [valor, setValor] = useState('');
  const [data, setData] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [contaAtual, setContaAtual] = useState<string | null>(null);

  if (conta && contaAtual !== conta.id) {
    setContaAtual(conta.id);
    setValor(mascaraValor(String(conta.valor_centavos)));
    setData(formatarData(hojeISO()));
    setErro(null);
  }

  async function confirmar() {
    if (!conta) return;
    const centavos = paraCentavos(valor);
    if (!centavos || centavos <= 0) return setErro('Valor inválido.');
    const d = lerDataBR(data);
    if (!d) return setErro('Data inválida.');
    setSalvando(true);
    try {
      await pagarConta(conta.id, centavos, d);
      await sincronizarContas();
      setContaAtual(null);
      aoPagar();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Folha
      visivel={!!conta}
      aoFechar={() => {
        setContaAtual(null);
        aoFechar();
      }}
      titulo={`Pagar: ${conta?.descricao ?? ''}`}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Campo rotulo="Valor pago (R$)" value={valor} onChangeText={(t) => setValor(mascaraValor(t))} keyboardType="number-pad" />
      <Campo rotulo="Data do pagamento" value={data} onChangeText={(t) => setData(mascaraData(t))} keyboardType="number-pad" />
      <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginBottom: Espaco.md }}>
        A conta entra no histórico de transações no mês do pagamento.
      </Corpo>
      <Botao titulo="Confirmar pagamento" aoTocar={confirmar} carregando={salvando} />
    </Folha>
  );
}
