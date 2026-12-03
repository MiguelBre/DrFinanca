import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Aviso, Botao, Campo, Carregando, LinhaSwitch, SeletorCategoria, Tela } from '@/components/ui';
import type { CategoriaId } from '@/lib/categorias';
import { formatarData, hojeISO, lerDataBR, mascaraData } from '@/lib/datas';
import { excluirRecorrencia, listarRecorrencias, salvarRecorrencia } from '@/lib/db';
import { mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { sincronizarContas } from '@/lib/sincronizar';
import { traduzirErro } from '@/lib/supabase';

/** Despesa recorrente definida pelo usuário (resposta 18). Gera a conta de cada mês. */
export default function FormRecorrencia() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [carregando, setCarregando] = useState(!!id);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [dia, setDia] = useState('10');
  const [cat, setCat] = useState<CategoriaId>('contas_consumo');
  const [inicio, setInicio] = useState(formatarData(hojeISO()));
  const [fim, setFim] = useState('');
  const [ativa, setAtiva] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!id) return;
    listarRecorrencias()
      .then((rs) => {
        const r = rs.find((x) => x.id === id);
        if (!r) return;
        setDescricao(r.descricao);
        setValor(mascaraValor(String(r.valor_centavos)));
        setDia(String(r.dia_vencimento));
        setCat(r.categoria);
        setInicio(formatarData(r.inicio));
        setFim(r.fim ? formatarData(r.fim) : '');
        setAtiva(r.ativa);
      })
      .catch((e) => setErro(traduzirErro(e)))
      .finally(() => setCarregando(false));
  }, [id]);

  async function salvar() {
    setErro(null);
    if (!descricao.trim()) return setErro('Informe a descrição.');
    const centavos = paraCentavos(valor);
    if (!centavos || centavos <= 0) return setErro('Informe um valor maior que zero.');
    const d = parseInt(dia, 10);
    if (!d || d < 1 || d > 31) return setErro('Dia de vencimento entre 1 e 31.');
    const ini = lerDataBR(inicio);
    if (!ini) return setErro('Data de início inválida.');
    const f = fim.trim() ? lerDataBR(fim) : null;
    if (fim.trim() && !f) return setErro('Data de término inválida.');
    if (f && f < ini) return setErro('O término não pode ser antes do início.');
    setSalvando(true);
    try {
      await salvarRecorrencia({ id, descricao: descricao.trim(), valor_centavos: centavos, dia_vencimento: d, categoria: cat, inicio: ini, fim: f, ativa });
      await sincronizarContas();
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
      <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: Conta de luz, Aluguel, Netflix" />
      <Campo
        rotulo="Valor (R$)"
        value={valor}
        onChangeText={(t) => setValor(mascaraValor(t))}
        keyboardType="number-pad"
        ajuda="Para contas que variam (luz, água), use um valor estimado; ao pagar você informa o valor real."
      />
      <Campo rotulo="Dia do vencimento" termo="vencimento" value={dia} onChangeText={(t) => setDia(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" />
      <Campo rotulo="Início" value={inicio} onChangeText={(t) => setInicio(mascaraData(t))} keyboardType="number-pad" />
      <Campo rotulo="Término (opcional)" value={fim} onChangeText={(t) => setFim(mascaraData(t))} keyboardType="number-pad" placeholder="dd/mm/aaaa" />
      <SeletorCategoria tipo="despesa" valor={cat} aoMudar={setCat} />
      <LinhaSwitch rotulo="Ativa" valor={ativa} aoMudar={setAtiva} />
      <Botao titulo="Salvar" aoTocar={salvar} carregando={salvando} />
      {id && (
        <Botao
          titulo="Excluir despesa recorrente"
          variante="texto"
          aoTocar={() =>
            Alert.alert('Excluir recorrência?', 'As contas pendentes geradas por ela serão removidas. As já pagas continuam no histórico.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir',
                style: 'destructive',
                onPress: () =>
                  excluirRecorrencia(id)
                    .then(() => sincronizarContas())
                    .then(() => router.back())
                    .catch((e) => setErro(traduzirErro(e))),
              },
            ])
          }
        />
      )}
    </Tela>
  );
}
