import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Aviso, Botao, Campo, Carregando, LinhaSwitch, SeletorCategoria, Tela } from '@/components/ui';
import type { CategoriaId } from '@/lib/categorias';
import { formatarData, lerDataBR, mascaraData } from '@/lib/datas';
import { excluirConta, obterConta, salvarConta, salvarRecorrencia } from '@/lib/db';
import { mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { avisarSeUrgente } from '@/lib/notificacoes';
import { sincronizarContas } from '@/lib/sincronizar';
import { traduzirErro } from '@/lib/supabase';
import type { Conta } from '@/lib/types';

/**
 * Conta a pagar (RN002: vencimento obrigatório). Ao cadastrar, "Conta recorrente" cria uma despesa
 * recorrente (todo mês no dia do vencimento, sem fim ou até "Repetir até") em vez de uma conta avulsa;
 * as contas de cada mês são geradas por sincronizarContas (pedido da equipe, 03/12/2026).
 */
export default function FormConta() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [original, setOriginal] = useState<Conta | null>(null);
  const [carregando, setCarregando] = useState(!!id);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [vencimento, setVencimento] = useState('');
  const [cat, setCat] = useState<CategoriaId>('contas_consumo');
  const [recorrente, setRecorrente] = useState(false);
  const [ate, setAte] = useState('');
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
    const fim = recorrente && ate.trim() ? lerDataBR(ate) : null;
    if (recorrente && ate.trim() && !fim) return setErro('Data de "Repetir até" inválida (dd/mm/aaaa).');
    if (fim && fim < venc) return setErro('"Repetir até" não pode ser antes do primeiro vencimento.');
    setSalvando(true);
    try {
      if (!original && recorrente) {
        await salvarRecorrencia({
          descricao: descricao.trim(),
          valor_centavos: centavos,
          categoria: cat,
          dia_vencimento: Number(venc.slice(8, 10)),
          inicio: venc,
          fim,
          ativa: true,
        });
        await sincronizarContas(); // gera a conta deste mês e do próximo, agenda avisos e atualiza o orçamento
        router.back();
        return;
      }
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
        termo="vencimento"
        value={vencimento}
        onChangeText={(t) => setVencimento(mascaraData(t))}
        keyboardType="number-pad"
        placeholder="dd/mm/aaaa"
        ajuda={recorrente ? 'Primeiro vencimento. Depois, repete todo mês neste mesmo dia.' : 'Você será avisado 7 dias e 1 dia antes, às 9h.'}
      />
      {!original && (
        <LinhaSwitch
          rotulo="Conta recorrente"
          termo="recorrente"
          ajuda="Repete todo mês (ex.: assinatura, aluguel, internet)."
          valor={recorrente}
          aoMudar={setRecorrente}
        />
      )}
      {!original && recorrente && (
        <Campo
          rotulo="Repetir até (opcional)"
          value={ate}
          onChangeText={(t) => setAte(mascaraData(t))}
          keyboardType="number-pad"
          placeholder="dd/mm/aaaa"
          ajuda="Deixe em branco para repetir sem data de fim."
        />
      )}
      <SeletorCategoria tipo="despesa" valor={cat} aoMudar={setCat} />
      <Botao titulo="Salvar" aoTocar={salvar} carregando={salvando} />
      {original && <Botao titulo="Excluir conta" variante="texto" aoTocar={excluir} />}
    </Tela>
  );
}
