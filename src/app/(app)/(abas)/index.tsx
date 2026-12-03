import { addDays } from 'date-fns';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { ItemTransacao } from '@/components/ItemTransacao';
import { Ajuda, Aviso, Botao, Cartao, Corpo, IconeCategoria, Rotulo, Subtitulo, Tela, Titulo, Valor } from '@/components/ui';
import type { TermoId } from '@/lib/glossario';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { formatarData, formatarMesAno, formatarMesCurto, hojeISO, paraISO, periodo } from '@/lib/datas';
import { listarContas, listarFontes, listarRecorrencias, listarTransacoes, obterPerfil } from '@/lib/db';
import { gerarDicas } from '@/lib/dicas';
import { formatarReais } from '@/lib/dinheiro';
import { avisarRiscoFinanceiro } from '@/lib/notificacoes';
import { calcularProjecao, calcularSaldoAtual } from '@/lib/projecao';
import { useDados } from '@/lib/useDados';

/** Termo do glossário explicado no "?" de cada dica (ids em src/lib/dicas.ts). */
const TERMO_DA_DICA: Partial<Record<string, TermoId>> = {
  risco: 'endividamento',
  saldo: 'saldo_inicial',
  renda: 'fonte_renda',
  sobra: 'resultado',
};

async function carregar() {
  const [perfil, fontes, pendentes, recorrencias, transacoes] = await Promise.all([
    obterPerfil(),
    listarFontes(),
    listarContas({ status: 'pendente' }),
    listarRecorrencias(),
    listarTransacoes(),
  ]);
  const hoje = new Date();
  const saldo = calcularSaldoAtual(perfil?.saldo_inicial_centavos ?? 0, perfil?.saldo_inicial_data ?? null, transacoes);
  // RN001: projeção só com pelo menos uma fonte de renda
  const temFonte = fontes.length > 0;
  const projecao = temFonte
    ? calcularProjecao({ hoje, fontes, contasPendentes: pendentes, recorrencias, transacoes, saldoAtual_centavos: saldo })
    : null;
  const mes = periodo('mensal', hoje);
  const doMes = transacoes.filter((t) => t.data >= mes.inicio && t.data <= mes.fim);
  const receitasMes = doMes.filter((t) => t.tipo === 'receita').reduce((s, t) => s + t.valor_centavos, 0);
  const despesasMes = doMes.filter((t) => t.tipo === 'despesa').reduce((s, t) => s + t.valor_centavos, 0);
  const limite = paraISO(addDays(hoje, 7));
  const proximas = pendentes.filter((c) => c.vencimento <= limite).slice(0, 5);
  const dicas = gerarDicas({ hoje, perfil, transacoes, contasPendentes: pendentes, projecao, temFonteRenda: temFonte });
  return { perfil, saldo, projecao, receitasMes, despesasMes, proximas, ultimas: transacoes.slice(0, 5), dicas };
}

export default function Inicio() {
  const Cores = useCores();
  const { dados, erro, atualizando, recarregar } = useDados(carregar);

  // RN005: notificação no celular quando houver mês em risco
  useEffect(() => {
    const emRisco = dados?.projecao?.meses.filter((m) => m.risco) ?? [];
    avisarRiscoFinanceiro(emRisco.map((m) => ({ mes: m.mes, deficit_centavos: m.despesas_centavos - m.receitas_centavos }))).catch(() => {});
  }, [dados?.projecao]);

  const hoje = hojeISO();
  const nome = dados?.perfil?.nome?.split(' ')[0];

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo>{nome ? `Olá, ${nome}` : 'Olá!'}</Titulo>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}

      {/* Resumo do mês */}
      <Cartao style={{ backgroundColor: Cores.primaria, borderColor: Cores.primaria }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: '#ffffffcc' }}>Saldo atual estimado</Text>
          <Ajuda termo="saldo_atual" cor="#fff" tamanho={13} />
        </View>
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800' }}>{formatarReais(dados?.saldo ?? 0)}</Text>
        <View style={{ flexDirection: 'row', marginTop: Espaco.md, gap: Espaco.lg }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: '#ffffffcc', fontSize: 12 }}>Receitas do mês</Text>
          <Ajuda termo="receita" cor="#fff" tamanho={13} />
        </View>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{formatarReais(dados?.receitasMes ?? 0)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: '#ffffffcc', fontSize: 12 }}>Despesas do mês</Text>
          <Ajuda termo="despesa" cor="#fff" tamanho={13} />
        </View>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{formatarReais(dados?.despesasMes ?? 0)}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: Espaco.md }}>
          <Text style={{ color: '#ffffffcc', fontSize: 12 }}>
            {formatarMesAno(new Date())} · Resultado: {formatarReais((dados?.receitasMes ?? 0) - (dados?.despesasMes ?? 0))}
          </Text>
          <Ajuda termo="resultado" cor="#fff" tamanho={13} />
        </View>
      </Cartao>

      <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
        <Botao style={{ flex: 1 }} titulo="Receita" icone="plus" variante="secundario" aoTocar={() => router.push({ pathname: '/transacao', params: { tipo: 'receita' } })} />
        <Botao style={{ flex: 1 }} titulo="Despesa" icone="minus" variante="secundario" aoTocar={() => router.push({ pathname: '/transacao', params: { tipo: 'despesa' } })} />
      </View>

      {/* Dicas e alertas */}
      {dados?.dicas.map((d) => (
        <Aviso key={d.id} tipo={d.nivel} titulo={d.titulo} termo={TERMO_DA_DICA[d.id]}>
          {d.texto}
        </Aviso>
      ))}

      {/* Projeção */}
      <Cartao>
        <Subtitulo termo="projecao">Projeção dos próximos meses</Subtitulo>
        {!dados?.projecao ? (
          <Corpo style={{ marginTop: Espaco.sm, color: Cores.textoSecundario }}>
            Cadastre ao menos uma fonte de renda em Perfil para ver as projeções.
          </Corpo>
        ) : (
          <>
            <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, marginTop: 2 }}>
              Receitas: fontes de renda · Despesas: contas, parcelas e recorrências + média de gastos variáveis (
              {formatarReais(dados.projecao.media_variavel_centavos)}/mês, {dados.projecao.meses_com_historico} mês(es) de histórico)
            </Corpo>
            <GraficoBarrasProjecao meses={dados.projecao.meses} />
          </>
        )}
      </Cartao>

      {/* Próximos vencimentos */}
      <Cartao>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Subtitulo>Vencem em até 7 dias</Subtitulo>
          <Botao titulo="Ver todas" variante="texto" aoTocar={() => router.navigate('/contas')} style={{ minHeight: 0 }} />
        </View>
        {!dados?.proximas.length ? (
          <Corpo style={{ color: Cores.textoSecundario }}>Nenhuma conta vencendo nos próximos dias.</Corpo>
        ) : (
          dados.proximas.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.md, paddingVertical: 6 }}>
              <IconeCategoria id={c.categoria} />
              <View style={{ flex: 1 }}>
                <Corpo numberOfLines={1}>{c.descricao}</Corpo>
                <Text style={{ fontSize: 12, color: c.vencimento < hoje ? Cores.perigo : Cores.textoSecundario }}>
                  {c.vencimento < hoje ? 'Vencida em ' : 'Vence em '}
                  {formatarData(c.vencimento)}
                </Text>
              </View>
              <Valor centavos={c.valor_centavos} tipo="despesa" tamanho={14} />
            </View>
          ))
        )}
      </Cartao>

      {/* Últimas transações */}
      <Cartao>
        <Subtitulo>Últimas transações</Subtitulo>
        {!dados?.ultimas.length ? (
          <Corpo style={{ color: Cores.textoSecundario }}>Nenhuma transação ainda.</Corpo>
        ) : (
          dados.ultimas.map((t) => (
            <ItemTransacao key={t.id} t={t} aoTocar={() => router.push({ pathname: '/transacao', params: { id: t.id } })} />
          ))
        )}
      </Cartao>
    </Tela>
  );
}

function GraficoBarrasProjecao({
  meses,
}: {
  meses: { mes: Date; receitas_centavos: number; despesas_centavos: number; saldo_acumulado_centavos: number; risco: boolean }[];
}) {
  const Cores = useCores();
  const max = Math.max(1, ...meses.flatMap((m) => [m.receitas_centavos, m.despesas_centavos]));
  return (
    <View style={{ marginTop: Espaco.md, gap: Espaco.md }}>
      {meses.map((m, i) => (
        <View key={m.mes.toISOString()}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Rotulo style={{ color: m.risco ? Cores.perigo : Cores.texto }}>
              {formatarMesCurto(m.mes)} {m.risco ? '⚠ risco' : ''}
            </Rotulo>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>Saldo previsto: {formatarReais(m.saldo_acumulado_centavos)}</Text>
              {i === 0 && <Ajuda termo="saldo_previsto" tamanho={13} />}
            </View>
          </View>
          <Barra valor={m.receitas_centavos} max={max} cor={Cores.receita} />
          <Barra valor={m.despesas_centavos} max={max} cor={Cores.despesa} />
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: Espaco.lg }}>
        <Legenda cor={Cores.receita} texto="Receitas previstas" />
        <Legenda cor={Cores.despesa} texto="Despesas previstas" />
      </View>
    </View>
  );
}

function Barra({ valor, max, cor }: { valor: number; max: number; cor: string }) {
  const Cores = useCores();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Espaco.sm, marginTop: 3 }}>
      <View style={{ flex: 1, height: 10, backgroundColor: Cores.fundo, borderRadius: 5, overflow: 'hidden' }}>
        <View style={{ width: `${(valor / max) * 100}%`, height: '100%', backgroundColor: cor, borderRadius: 5 }} />
      </View>
      <Text style={{ fontSize: 11, color: Cores.textoSecundario, width: 92, textAlign: 'right' }}>{formatarReais(valor)}</Text>
    </View>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  const Cores = useCores();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: cor }} />
      <Text style={{ fontSize: 12, color: Cores.textoSecundario }}>{texto}</Text>
    </View>
  );
}
