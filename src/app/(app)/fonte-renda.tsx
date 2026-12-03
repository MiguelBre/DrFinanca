import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Aviso, Botao, Campo, Carregando, LinhaSwitch, Tela } from '@/components/ui';
import { definirRendaPrincipal, excluirFonte, listarFontes, salvarFonte } from '@/lib/db';
import { mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { sincronizarOrcamento } from '@/lib/orcamentoServico';
import { traduzirErro } from '@/lib/supabase';

/** Fonte de renda (RN001) — cadastro à parte, valor LÍQUIDO mensal. */
export default function FormFonteRenda() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [carregando, setCarregando] = useState(!!id);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [dia, setDia] = useState('5');
  const [ativa, setAtiva] = useState(true);
  const [eraPrincipal, setEraPrincipal] = useState(false);
  const [principal, setPrincipal] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!id) return;
    listarFontes()
      .then((fs) => {
        const f = fs.find((x) => x.id === id);
        if (!f) return;
        setDescricao(f.descricao);
        setValor(mascaraValor(String(f.valor_centavos)));
        setDia(String(f.dia_recebimento));
        setAtiva(f.ativa);
        setEraPrincipal(f.principal);
        setPrincipal(f.principal);
      })
      .catch((e) => setErro(traduzirErro(e)))
      .finally(() => setCarregando(false));
  }, [id]);

  async function salvar() {
    setErro(null);
    if (!descricao.trim()) return setErro('Informe a descrição.');
    const centavos = paraCentavos(valor);
    if (!centavos || centavos <= 0) return setErro('A renda deve ser maior que zero.');
    const d = parseInt(dia, 10);
    if (!d || d < 1 || d > 31) return setErro('Dia de recebimento entre 1 e 31.');
    if (eraPrincipal && !ativa) return setErro('A renda principal não pode ficar inativa. Escolha outra como principal antes.');
    setSalvando(true);
    try {
      const salvaId = await salvarFonte({ id, descricao: descricao.trim(), valor_centavos: centavos, dia_recebimento: d, ativa });
      if (principal && !eraPrincipal) await definirRendaPrincipal(salvaId);
      sincronizarOrcamento(); // o ciclo e a renda do orçamento podem ter mudado
      router.back();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <Carregando />;

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: Salário, Estágio, Freela fixo" />
      <Campo rotulo="Valor líquido mensal (R$)" termo="valor_liquido" value={valor} onChangeText={(t) => setValor(mascaraValor(t))} keyboardType="number-pad" ajuda="Informe o valor que cai na conta (já descontados impostos)." />
      <Campo rotulo="Dia do recebimento" value={dia} onChangeText={(t) => setDia(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" />
      <LinhaSwitch rotulo="Ativa" ajuda="Fontes inativas não entram nas projeções." valor={ativa} aoMudar={setAtiva} />
      {eraPrincipal ? (
        <Aviso tipo="info" icone="star" titulo="Esta é a sua renda principal" termo="renda_principal">
          O dia de recebimento dela define o ciclo do orçamento.
        </Aviso>
      ) : (
        <LinhaSwitch
          rotulo="Renda principal"
          termo="renda_principal"
          ajuda="Define o ciclo do orçamento (do dia do recebimento até a véspera do próximo). Só pode haver uma."
          valor={principal}
          aoMudar={setPrincipal}
        />
      )}
      <Botao titulo="Salvar" aoTocar={salvar} carregando={salvando} />
      {id && (
        <Botao
          titulo="Excluir fonte de renda"
          variante="texto"
          aoTocar={() =>
            Alert.alert('Excluir fonte de renda?', 'Os recebimentos já registrados continuam no histórico.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Excluir', style: 'destructive', onPress: () => excluirFonte(id).then(() => router.back()).catch((e) => setErro(traduzirErro(e))) },
            ])
          }
        />
      )}
    </Tela>
  );
}
