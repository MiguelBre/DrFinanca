import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Aviso, Botao, Campo, Cartao, Corpo, Icone, IconeCategoria, Segmentos, Subtitulo, Tela, Titulo, Vazio } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores, useTema, type PreferenciaTema } from '@/lib/tema';
import { useAuth } from '@/lib/auth';
import { formatarData, hojeISO, lerDataBR, mascaraData } from '@/lib/datas';
import { atualizarPerfil, criarTransacoes, listarFontes, listarRecorrencias, obterPerfil } from '@/lib/db';
import { formatarReais, mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { cancelarTodas } from '@/lib/notificacoes';
import { sincronizarOrcamento } from '@/lib/orcamentoServico';
import { supabase, traduzirErro } from '@/lib/supabase';
import { useDados } from '@/lib/useDados';

async function carregar() {
  const [perfil, fontes, recorrencias] = await Promise.all([obterPerfil(), listarFontes(), listarRecorrencias()]);
  return { perfil, fontes, recorrencias };
}

export default function Perfil() {
  const Cores = useCores();
  const { sessao } = useAuth();
  const tema = useTema();
  const { dados, erro, atualizando, recarregar } = useDados(carregar);
  const [editandoSaldo, setEditandoSaldo] = useState(false);
  const [saldo, setSaldo] = useState('');
  const [negativo, setNegativo] = useState(false);
  const [dataSaldo, setDataSaldo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  function abrirSaldo() {
    const p = dados?.perfil;
    setSaldo(mascaraValor(String(Math.abs(p?.saldo_inicial_centavos ?? 0))));
    setNegativo((p?.saldo_inicial_centavos ?? 0) < 0);
    setDataSaldo(formatarData(p?.saldo_inicial_data ?? hojeISO()));
    setEditandoSaldo(true);
  }

  async function salvarSaldo() {
    const v = paraCentavos(saldo || '0') ?? 0;
    const d = lerDataBR(dataSaldo);
    if (!d) return Alert.alert('Data inválida', 'Use o formato dd/mm/aaaa.');
    try {
      await atualizarPerfil({ saldo_inicial_centavos: negativo ? -v : v, saldo_inicial_data: d });
      setEditandoSaldo(false);
      recarregar();
    } catch (e) {
      Alert.alert('Erro', traduzirErro(e));
    }
  }

  async function registrarRecebimento(descricao: string, valor: number, principal: boolean) {
    try {
      // a renda principal já conta no orçamento pelo cadastro; outras rendas entram como extra (resposta 10)
      const cat = principal ? 'salario' : 'renda_extra';
      await criarTransacoes([{ tipo: 'receita', valor_centavos: valor, descricao, categoria: cat, data: hojeISO(), origem: 'renda' }]);
      sincronizarOrcamento();
      setMsg(`Recebimento de ${formatarReais(valor)} registrado em ${formatarData(hojeISO())}.`);
    } catch (e) {
      Alert.alert('Erro', traduzirErro(e));
    }
  }

  function sair() {
    Alert.alert('Sair da conta?', '', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        onPress: async () => {
          await cancelarTodas().catch(() => {});
          await supabase.auth.signOut();
        },
      },
    ]);
  }

  const p = dados?.perfil;

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo>Perfil</Titulo>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      {msg && <Aviso tipo="info">{msg}</Aviso>}

      <Cartao>
        <Subtitulo>{p?.nome || 'Sem nome'}</Subtitulo>
        <Corpo style={{ color: Cores.textoSecundario }}>{sessao?.user.email}</Corpo>
      </Cartao>

      {/* Aparência (sessão 4): automático segue o tema do celular; a escolha fica salva neste aparelho */}
      <Cartao>
        <Subtitulo>Aparência</Subtitulo>
        <View style={{ height: Espaco.sm }} />
        <Segmentos<PreferenciaTema>
          opcoes={[
            { valor: 'automatico', rotulo: 'Automático' },
            { valor: 'claro', rotulo: 'Claro' },
            { valor: 'escuro', rotulo: 'Escuro' },
          ]}
          valor={tema.preferencia}
          aoMudar={tema.definirPreferencia}
        />
        <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginTop: -Espaco.xs }}>
          {tema.preferencia === 'automatico'
            ? `Segue o tema do celular (agora: ${tema.esquema === 'escuro' ? 'escuro' : 'claro'}).`
            : 'Fixo neste aparelho, independente do tema do celular.'}
        </Corpo>
      </Cartao>

      {/* Saldo inicial — resposta 22 */}
      <Cartao>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Subtitulo termo="saldo_inicial">Saldo inicial</Subtitulo>
          {!editandoSaldo && <Botao titulo="Editar" variante="texto" aoTocar={abrirSaldo} style={{ minHeight: 0 }} />}
        </View>
        {editandoSaldo ? (
          <>
            <Campo rotulo="Saldo em conta (R$)" termo="saldo" value={saldo} onChangeText={(t) => setSaldo(mascaraValor(t))} keyboardType="number-pad" />
            <Botao
              titulo={negativo ? '☑  Saldo negativo (cheque especial)' : '☐  Saldo negativo (cheque especial)'}
              variante="texto"
              aoTocar={() => setNegativo(!negativo)}
            />
            <Campo rotulo="Data do saldo" value={dataSaldo} onChangeText={(t) => setDataSaldo(mascaraData(t))} keyboardType="number-pad" ajuda="Transações após esta data atualizam o saldo." />
            <Botao titulo="Salvar saldo" aoTocar={salvarSaldo} />
          </>
        ) : p?.saldo_inicial_data ? (
          <Corpo>
            {formatarReais(p.saldo_inicial_centavos)} em {formatarData(p.saldo_inicial_data)}
          </Corpo>
        ) : (
          <Corpo style={{ color: Cores.textoSecundario }}>Não informado. Informe manualmente ou importe um extrato OFX.</Corpo>
        )}
      </Cartao>

      {/* Fontes de renda — RN001 */}
      <Cartao>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Subtitulo termo="fonte_renda">Fontes de renda</Subtitulo>
          <Botao titulo="Adicionar" variante="texto" aoTocar={() => router.push('/fonte-renda')} style={{ minHeight: 0 }} />
        </View>
        {!dados?.fontes.length ? (
          <Aviso tipo="alerta">Cadastre ao menos uma fonte de renda para gerar projeções e relatórios.</Aviso>
        ) : (
          dados.fontes.map((f) => (
            <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
              <IconeCategoria id="salario" />
              <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/fonte-renda', params: { id: f.id } })}>
                <Corpo style={{ opacity: f.ativa ? 1 : 0.5 }}>
                  {f.descricao}
                  {f.principal ? ' ★' : ''}
                </Corpo>
                <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>
                  {formatarReais(f.valor_centavos)} líquido · todo dia {f.dia_recebimento}
                  {f.principal ? ' · principal (define o ciclo)' : ''}
                  {f.ativa ? '' : ' · inativa'}
                </Text>
              </Pressable>
              {f.ativa && (
                <Botao
                  titulo="Recebi"
                  variante="secundario"
                  style={{ minHeight: 34, paddingHorizontal: 10 }}
                  aoTocar={() =>
                    Alert.alert('Registrar recebimento?', `${f.descricao}: ${formatarReais(f.valor_centavos)} hoje`, [
                      { text: 'Cancelar', style: 'cancel' },
                      { text: 'Registrar', onPress: () => registrarRecebimento(f.descricao, f.valor_centavos, f.principal) },
                    ])
                  }
                />
              )}
            </View>
          ))
        )}
      </Cartao>

      <Botao titulo="Categorias" icone="shape" variante="secundario" aoTocar={() => router.push('/categorias')} />

      {/* Despesas recorrentes — resposta 18 */}
      <Cartao>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Subtitulo termo="recorrente">Despesas recorrentes</Subtitulo>
          <Botao titulo="Adicionar" variante="texto" aoTocar={() => router.push('/recorrencia')} style={{ minHeight: 0 }} />
        </View>
        {!dados?.recorrencias.length ? (
          <Vazio icone="repeat" texto="Aluguel, luz, internet, assinaturas… cadastre aqui e o app cria a conta de cada mês." />
        ) : (
          dados.recorrencias.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => router.push({ pathname: '/recorrencia', params: { id: r.id } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: Espaco.sm }}>
              <IconeCategoria id={r.categoria} />
              <View style={{ flex: 1 }}>
                <Corpo style={{ opacity: r.ativa ? 1 : 0.5 }}>{r.descricao}</Corpo>
                <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>
                  {formatarReais(r.valor_centavos)} · vence todo dia {r.dia_vencimento}
                  {r.ativa ? '' : ' · inativa'}
                </Text>
              </View>
              <Icone nome="chevron-right" cor={Cores.textoSecundario} />
            </Pressable>
          ))
        )}
      </Cartao>

      <Botao titulo="Sair" icone="logout" variante="secundario" aoTocar={sair} />
      <Botao titulo="Excluir minha conta" variante="texto" aoTocar={() => router.push('/excluir-conta')} />
    </Tela>
  );
}
