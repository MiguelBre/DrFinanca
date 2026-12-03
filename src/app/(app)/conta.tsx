import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Aviso, Botao, Campo, Carregando, SeletorCategoria, Tela } from '@/components/ui';
import type { CategoriaId } from '@/lib/categorias';
import { formatarData, lerDataBR, mascaraData } from '@/lib/datas';
import { excluirConta, obterConta, salvarConta } from '@/lib/db';
import { mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { avisarSeUrgente } from '@/lib/notificacoes';
import { sincronizarContas } from '@/lib/sincronizar';
import { traduzirErro } from '@/lib/supabase';
import type { Conta } from '@/lib/types';

/** Conta a pagar avulsa (RN002: vencimento obrigatório). */
export default function FormConta() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [original, setOriginal] = useState<Conta | null>(null);
  const [carregando, setCarregando] = useState(!!id);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [vencimento, setVencimento] = useState('');
  const [cat, setCat] = useState<CategoriaId>('contas_consumo');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!id) return;
    obterConta(id)
      .then((c) => {
        setOriginal(c);
        setDescricao(c.descricao);
        setValor(mascaraValor(String(c.valor_centavos)));
        setVencimento(formatarData(c.vencimento));
        setCat(c.categoria);
      })
      .catch((e) => setErro(traduzirErro(e)))
      .finally(() => setCarregando(false));
  }, [id]);

  async function salvar() {
    setErro(null);
    if (!descricao.trim()) return setErro('Informe a descrição.');
    const centavos = paraCentavos(valor);
    if (!centavos || centavos <= 0) return setErro('Informe um valor maior que zero.');
    const venc = lerDataBR(vencimento);
    if (!venc) return setErro('A data de vencimento é obrigatória (dd/mm/aaaa).');
    setSalvando(true);
    try {
      const dados = { id: original?.id, descricao: descricao.trim(), valor_centavos: centavos, vencimento: venc, categoria: cat };
      await salvarConta(dados);
      await sincronizarContas();
      if (!original) await avisarSeUrgente({ ...dados, id: '' });
      router.back();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  function excluir() {
    if (!original) return;
    Alert.alert('Excluir conta?', 'Os avisos desta conta também serão cancelados.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await excluirConta(original.id);
            await sincronizarContas();
            router.back();
          } catch (e) {
            setErro(traduzirErro(e));
          }
        },
      },
    ]);
  }

  if (carregando) return <Carregando />;

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      {original?.recorrencia_id && (
        <Aviso tipo="info">Esta conta foi gerada por uma despesa recorrente. Alterações valem só para este mês.</Aviso>
      )}
      {original?.financiamento_id && <Aviso tipo="info">Parcela de financiamento.</Aviso>}
      <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: Conta de luz" />
      <Campo rotulo="Valor (R$)" value={valor} onChangeText={(t) => setValor(mascaraValor(t))} keyboardType="number-pad" placeholder="0,00" />
      <Campo
        rotulo="Vencimento"
        value={vencimento}
        onChangeText={(t) => setVencimento(mascaraData(t))}
        keyboardType="number-pad"
        placeholder="dd/mm/aaaa"
        ajuda="Você será avisado 7 dias e 1 dia antes, às 9h."
      />
      <SeletorCategoria tipo="despesa" valor={cat} aoMudar={setCat} />
      <Botao titulo="Salvar" aoTocar={salvar} carregando={salvando} />
      {original && <Botao titulo="Excluir conta" variante="texto" aoTocar={excluir} />}
    </Tela>
  );
}
