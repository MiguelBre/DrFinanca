import { addMonths } from 'date-fns';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { Ajuda, Aviso, Botao, Campo, Cartao, Corpo, Segmentos, Subtitulo, Tela, Transicao } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { formatarData, lerDataBR, mascaraData, paraISO } from '@/lib/datas';
import { criarFinanciamento } from '@/lib/db';
import { formatarReais, mascaraValor, paraCentavos } from '@/lib/dinheiro';
import { calcularParcelas, taxaMensal } from '@/lib/financiamento';
import { sincronizarContas } from '@/lib/sincronizar';
import { traduzirErro } from '@/lib/supabase';

/**
 * Financiamento (resposta 16 + 1): o usuário informa valor financiado, taxa e nº de
 * parcelas; o SISTEMA calcula as parcelas (Price por padrão; SAC opcional).
 */
export default function FormFinanciamento() {
  const Cores = useCores();
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [taxa, setTaxa] = useState('');
  const [periodoTaxa, setPeriodoTaxa] = useState<'mensal' | 'anual'>('mensal');
  const [parcelas, setParcelas] = useState('');
  const [sistema, setSistema] = useState<'price' | 'sac'>('price');
  const [primeiro, setPrimeiro] = useState(formatarData(paraISO(addMonths(new Date(), 1))));
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const entrada = useMemo(() => {
    const pv = paraCentavos(valor);
    const t = Number(taxa.replace(',', '.'));
    const n = parseInt(parcelas, 10);
    const venc = lerDataBR(primeiro);
    if (!pv || pv <= 0 || !Number.isFinite(t) || t < 0 || !n || n < 1 || n > 600 || !venc) return null;
    return { valor_financiado_centavos: pv, taxa_juros: t, taxa_periodo: periodoTaxa, num_parcelas: n, sistema, primeiro_vencimento: venc };
  }, [valor, taxa, parcelas, primeiro, periodoTaxa, sistema]);

  const simulacao = useMemo(() => (entrada ? calcularParcelas(entrada) : null), [entrada]);

  async function salvar() {
    setErro(null);
    if (!descricao.trim()) return setErro('Informe a descrição.');
    if (!entrada) return setErro('Preencha valor, taxa, número de parcelas (1 a 600) e o primeiro vencimento.');
    setSalvando(true);
    try {
      await criarFinanciamento({ descricao: descricao.trim(), ...entrada });
      await sincronizarContas();
      router.back();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setSalvando(false);
    }
  }

  const totalPago = simulacao?.reduce((s, p) => s + p.valor_centavos, 0) ?? 0;
  const totalJuros = simulacao?.reduce((s, p) => s + p.juros_centavos, 0) ?? 0;

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: Financiamento do carro" />
      <Campo rotulo="Valor financiado (R$)" termo="valor_financiado" value={valor} onChangeText={(t) => setValor(mascaraValor(t))} keyboardType="number-pad" placeholder="0,00" />
      <Campo rotulo="Taxa de juros (%)" termo="taxa_juros" value={taxa} onChangeText={setTaxa} keyboardType="decimal-pad" placeholder="Ex.: 1,99" />
      <Segmentos
        opcoes={[
          { valor: 'mensal', rotulo: 'ao mês' },
          { valor: 'anual', rotulo: 'ao ano' },
        ]}
        valor={periodoTaxa}
        aoMudar={setPeriodoTaxa}
      />
      <Campo rotulo="Número de parcelas" termo="parcela" value={parcelas} onChangeText={(t) => setParcelas(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="Ex.: 48" />
      <Campo rotulo="Vencimento da 1ª parcela" termo="vencimento" value={primeiro} onChangeText={(t) => setPrimeiro(mascaraData(t))} keyboardType="number-pad" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: Cores.textoSecundario }}>Sistema de amortização</Text>
        <Ajuda termo="amortizacao" />
        <Text style={{ fontSize: 12, color: Cores.textoSecundario, marginLeft: Espaco.sm }}>Price</Text>
        <Ajuda termo="price" tamanho={13} />
        <Text style={{ fontSize: 12, color: Cores.textoSecundario, marginLeft: Espaco.xs }}>SAC</Text>
        <Ajuda termo="sac" tamanho={13} />
      </View>
      <Segmentos
        opcoes={[
          { valor: 'price', rotulo: 'Price (parcelas fixas)' },
          { valor: 'sac', rotulo: 'SAC (decrescentes)' },
        ]}
        valor={sistema}
        aoMudar={setSistema}
      />

      {simulacao && entrada && (
        <Transicao chave={`${sistema}|${periodoTaxa}`}>
        <Cartao>
          <Subtitulo>Simulação</Subtitulo>
          {periodoTaxa === 'anual' && (
            <Corpo style={{ fontSize: 12, color: Cores.textoSecundario }}>
              Taxa mensal equivalente: {taxaMensal(entrada.taxa_juros, 'anual').toFixed(4).replace('.', ',')}% a.m.
            </Corpo>
          )}
          <Corpo style={{ marginTop: Espaco.sm }}>
            {sistema === 'price'
              ? `${simulacao.length}x de ${formatarReais(simulacao[0].valor_centavos)}`
              : `1ª parcela ${formatarReais(simulacao[0].valor_centavos)} → última ${formatarReais(simulacao[simulacao.length - 1].valor_centavos)}`}
          </Corpo>
          <Corpo>Total pago: {formatarReais(totalPago)}</Corpo>
          <Corpo>Total de juros: {formatarReais(totalJuros)}</Corpo>
          <View style={{ marginTop: Espaco.sm }}>
            {simulacao.slice(0, 3).map((p) => (
              <Text key={p.numero} style={{ fontSize: 12, color: Cores.textoSecundario }}>
                {p.numero}ª {formatarData(p.vencimento)}: {formatarReais(p.valor_centavos)} (juros {formatarReais(p.juros_centavos)})
              </Text>
            ))}
            {simulacao.length > 3 && <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>…</Text>}
          </View>
        </Cartao>
        </Transicao>
      )}

      <Botao titulo="Salvar e gerar parcelas" aoTocar={salvar} carregando={salvando} />
    </Tela>
  );
}
