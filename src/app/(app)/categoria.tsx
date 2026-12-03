import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { CampoLimite, definicaoDeEntrada, descreverDefinicao, entradaDeDefinicao, type EntradaLimite } from '@/components/CampoLimite';
import { Aviso, Botao, Campo, Carregando, Corpo, Icone, Rotulo, Segmentos, Tela, type NomeIcone } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { categoria } from '@/lib/categorias';
import { useCategorias } from '@/lib/categoriasContexto';
import { atualizarCategoria, contarUsoCategoria, criarCategoria, excluirCategoria, salvarLimites } from '@/lib/db';
import { formatarReais } from '@/lib/dinheiro';
import type { DefinicaoLimite } from '@/lib/orcamento';
import { carregarOrcamento, sincronizarOrcamento } from '@/lib/orcamentoServico';
import { traduzirErro } from '@/lib/supabase';
import type { TipoTransacao } from '@/lib/types';

const CORES = ['#0E7C66', '#5B6CF0', '#E4572E', '#F2A93B', '#17A2B8', '#D63384', '#6F42C1', '#FD7E14', '#20C997', '#A0522D', '#6C757D', '#B02A37'];
const ICONES: NomeIcone[] = [
  'tag', 'shield-check', 'piggy-bank', 'paw', 'gift', 'baby-carriage', 'dumbbell', 'airplane',
  'gamepad-variant', 'tshirt-crew', 'tools', 'heart', 'book-open-variant', 'cellphone', 'cash', 'star',
];

/**
 * Criar / editar categoria própria (respostas 3 e 4).
 * Despesa exige limite (resposta 15; R$ 0 permitido). Parâmetros opcionais vêm das sugestões:
 * ?nome=Emergência&limite=15000
 */
export default function FormCategoria() {
  const Cores = useCores();
  const p = useLocalSearchParams<{ id?: string; tipo?: TipoTransacao; nome?: string; limite?: string }>();
  const { recarregar } = useCategorias();
  const editando = !!p.id;
  const [carregando, setCarregando] = useState(true);
  const [nome, setNome] = useState(p.nome ?? '');
  const [tipo, setTipo] = useState<TipoTransacao>(p.tipo === 'receita' ? 'receita' : 'despesa');
  const [cor, setCor] = useState(CORES[0]);
  const [icone, setIcone] = useState<NomeIcone>(p.nome?.toLowerCase().startsWith('emerg') ? 'shield-check' : 'tag');
  const [limite, setLimite] = useState<EntradaLimite>({ modo: 'valor', texto: '0,00' });
  const [limiteAtual, setLimiteAtual] = useState<DefinicaoLimite | null>(null);
  const [rendaPrincipal, setRendaPrincipal] = useState(0);
  const [naoAtribuido, setNaoAtribuido] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (editando) {
          const c = categoria(p.id!);
          setNome(c.nome);
          setTipo(c.tipo === 'receita' ? 'receita' : 'despesa');
          setCor(c.cor);
          setIcone(c.icone as NomeIcone);
          const { limites, principal } = await carregarOrcamento();
          setLimiteAtual(limites[p.id!] ?? null);
          setRendaPrincipal(principal?.valor_centavos ?? 0);
        } else {
          // sugestão (resposta 15): a nova categoria recebe o dinheiro ainda não atribuído
          const { orcamento, principal } = await carregarOrcamento();
          setRendaPrincipal(principal?.valor_centavos ?? 0);
          const livre = orcamento ? Math.max(0, orcamento.nao_atribuido_centavos) : 0;
          setNaoAtribuido(orcamento ? orcamento.nao_atribuido_centavos : null);
          const inicial = p.limite != null ? Number(p.limite) : livre;
          setLimite(entradaDeDefinicao(inicial));
        }
      } catch (e) {
        setErro(traduzirErro(e));
      } finally {
        setCarregando(false);
      }
    })();
  }, [editando, p.id, p.limite]);

  async function salvar() {
    setErro(null);
    if (!nome.trim()) return setErro('Informe o nome da categoria.');
    if (nome.trim().length > 40) return setErro('Use no máximo 40 caracteres.');
    const def = tipo === 'despesa' && !editando ? definicaoDeEntrada(limite) : 0;
    if (def == null) {
      return setErro(limite.modo === 'valor' ? 'Informe um limite válido (R$ 0 é permitido).' : 'Informe uma porcentagem de 0 a 100.');
    }
    setSalvando(true);
    try {
      if (editando) {
        await atualizarCategoria(p.id!, { nome, cor, icone });
      } else {
        const id = await criarCategoria({ nome, tipo, cor, icone });
        if (tipo === 'despesa') await salvarLimites({ [id]: def }, rendaPrincipal);
      }
      await recarregar();
      sincronizarOrcamento();
      router.back();
    } catch (e) {
      const msg = traduzirErro(e);
      setErro(/duplicate|categorias_user_nome_uq/i.test(msg) ? 'Você já tem uma categoria com esse nome.' : msg);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    try {
      const uso = await contarUsoCategoria(p.id!);
      Alert.alert(
        `Excluir "${nome}"?`,
        (uso
          ? `${uso} transação(ões) desta categoria passarão para "Outros". `
          : 'Nenhuma transação usa esta categoria. ') +
          (tipo === 'despesa' ? 'O limite dela também será removido. ' : '') +
          'Esta ação não pode ser desfeita.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Excluir',
            style: 'destructive',
            onPress: async () => {
              try {
                await excluirCategoria(p.id!);
                await recarregar();
                sincronizarOrcamento();
                router.back();
              } catch (e) {
                setErro(traduzirErro(e));
              }
            },
          },
        ],
      );
    } catch (e) {
      setErro(traduzirErro(e));
    }
  }

  if (carregando) return <Carregando />;

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      {!editando && (
        <Segmentos<TipoTransacao>
          opcoes={[
            { valor: 'despesa', rotulo: 'Despesa' },
            { valor: 'receita', rotulo: 'Receita' },
          ]}
          valor={tipo}
          aoMudar={setTipo}
        />
      )}
      <Campo rotulo="Nome" value={nome} onChangeText={setNome} maxLength={40} placeholder="Ex.: Emergência, Pets, Academia" />

      {tipo === 'despesa' &&
        (editando ? (
          <Aviso tipo="info">
            {`Limite atual: ${limiteAtual != null ? descreverDefinicao(limiteAtual, rendaPrincipal) : 'não definido'}. Para alterar, use a aba Orçamento.`}
          </Aviso>
        ) : (
          <>
            <CampoLimite valor={limite} aoMudar={setLimite} rendaPrincipal_centavos={rendaPrincipal} />
            <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginBottom: Espaco.md }}>
              {naoAtribuido != null
                ? `Toda categoria de despesa precisa de limite. Dinheiro não atribuído agora: ${formatarReais(naoAtribuido)}.`
                : 'Toda categoria de despesa precisa de limite.'}
            </Corpo>
          </>
        ))}

      <Rotulo>Cor</Rotulo>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm, marginBottom: Espaco.md }}>
        {CORES.map((c) => (
          <Pressable
            key={c}
            accessibilityLabel={`Cor ${c}`}
            onPress={() => setCor(c)}
            style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: 3, borderColor: cor === c ? Cores.texto : 'transparent' }}
          />
        ))}
      </View>

      <Rotulo>Ícone</Rotulo>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm, marginBottom: Espaco.md }}>
        {ICONES.map((i) => (
          <Pressable
            key={i}
            accessibilityLabel={`Ícone ${i}`}
            onPress={() => setIcone(i)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: icone === i ? cor : cor + '22',
            }}>
            <Icone nome={i} cor={icone === i ? '#fff' : cor} />
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.sm, marginBottom: Espaco.md }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: cor + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome={icone} cor={cor} tamanho={20} />
        </View>
        <Text style={{ color: Cores.texto, fontWeight: '600' }}>{nome || 'Prévia'}</Text>
      </View>

      <Botao titulo={editando ? 'Salvar' : 'Criar categoria'} aoTocar={salvar} carregando={salvando} />
      {editando && <Botao titulo="Excluir categoria" variante="texto" aoTocar={excluir} />}
      {editando && (
        <Corpo style={{ fontSize: 12, color: Cores.textoSecundario }}>
          O tipo (receita/despesa) não pode ser alterado depois de criado.
        </Corpo>
      )}
    </Tela>
  );
}
