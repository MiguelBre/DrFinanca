import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Aviso, Botao, Campo, Carregando, SeletorCategoria, Segmentos, Tela, Transicao } from '@/components/ui';
import { categoria, type CategoriaId } from '@/lib/categorias';
import { formatarData, hojeISO, lerDataBR, mascaraData } from '@/lib/datas';
import { atualizarTransacao, criarTransacoes, excluirTransacao, obterTransacao } from '@/lib/db';
import { mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { sincronizarOrcamento } from '@/lib/orcamentoServico';
import { traduzirErro } from '@/lib/supabase';
import type { TipoTransacao, Transacao } from '@/lib/types';

/** RF002 — inserir, atualizar e excluir transações manualmente. */
export default function FormTransacao() {
  const params = useLocalSearchParams<{ id?: string; tipo?: TipoTransacao }>();
  const [original, setOriginal] = useState<Transacao | null>(null);
  const [carregandoDados, setCarregandoDados] = useState(!!params.id);
  const [tipo, setTipo] = useState<TipoTransacao>(params.tipo === 'receita' ? 'receita' : 'despesa');
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [data, setData] = useState(formatarData(hojeISO()));
  const [cat, setCat] = useState<CategoriaId>(params.tipo === 'receita' ? 'salario' : 'outros');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    obterTransacao(params.id)
      .then((t) => {
        setOriginal(t);
        setTipo(t.tipo);
        setValor(mascaraValor(String(t.valor_centavos)));
        setDescricao(t.descricao);
        setData(formatarData(t.data));
        setCat(t.categoria);
      })
      .catch((e) => setErro(traduzirErro(e)))
      .finally(() => setCarregandoDados(false));
  }, [params.id]);

  function trocarTipo(t: TipoTransacao) {
    setTipo(t);
    const c = categoria(cat);
    if (c.tipo !== t && c.tipo !== 'ambos') setCat(t === 'receita' ? 'salario' : 'outros');
  }

  async function salvar() {
    setErro(null);
    const centavos = paraCentavos(valor);
    // RN003: valor sempre maior que zero; o tipo define se entra ou sai
    if (centavos == null || centavos <= 0) return setErro('Informe um valor maior que zero.');
    const dataISO = lerDataBR(data);
    if (!dataISO) return setErro('Data inválida. Use o formato dd/mm/aaaa.');
    setSalvando(true);
    try {
      const campos = { tipo, valor_centavos: centavos, descricao: descricao.trim(), data: dataISO, categoria: cat };
      if (original) {
        // salvar após revisar remove a marca de "sugerida automaticamente"
        await atualizarTransacao(original.id, { ...campos, categoria_auto: false });
      } else {
        await criarTransacoes([{ ...campos, origem: 'manual' }]);
      }
      sincronizarOrcamento(); // alertas de limite (80%/100%) e resumo da véspera
      router.back();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  function excluir() {
    if (!original) return;
    const msg = original.conta_id
      ? 'Esta transação é o pagamento de uma conta. Ao excluí-la, a conta volta a ficar pendente.'
      : 'Esta ação não pode ser desfeita.';
    Alert.alert('Excluir transação?', msg, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await excluirTransacao(original.id);
            sincronizarOrcamento();
            router.back();
          } catch (e) {
            setErro(traduzirErro(e));
          }
        },
      },
    ]);
  }

  if (carregandoDados) return <Carregando />;

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      {original?.categoria_auto && (
        <Aviso tipo="alerta" titulo="Categoria sugerida automaticamente">
          A categoria foi escolhida pelo sistema com base na descrição. Confira e altere se necessário.
        </Aviso>
      )}
      {original?.conta_id && <Aviso tipo="info">Transação gerada pelo pagamento de uma conta.</Aviso>}

      <Segmentos<TipoTransacao>
        opcoes={[
          { valor: 'despesa', rotulo: 'Despesa' },
          { valor: 'receita', rotulo: 'Receita' },
        ]}
        valor={tipo}
        aoMudar={trocarTipo}
      />
      <Campo rotulo="Valor (R$)" value={valor} onChangeText={(t) => setValor(mascaraValor(t))} keyboardType="number-pad" placeholder="0,00" />
      <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: Mercado, Salário…" />
      <Campo rotulo="Data" value={data} onChangeText={(t) => setData(mascaraData(t))} keyboardType="number-pad" placeholder="dd/mm/aaaa" />
      <Transicao chave={tipo}>
        <SeletorCategoria tipo={tipo} valor={cat} aoMudar={setCat} />
      </Transicao>

      <Botao titulo="Salvar" aoTocar={salvar} carregando={salvando} />
      {original && <Botao titulo="Excluir transação" variante="texto" aoTocar={excluir} />}
    </Tela>
  );
}
