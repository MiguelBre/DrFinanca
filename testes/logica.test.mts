import assert from 'node:assert/strict';

const base = new URL('../src/lib/', import.meta.url).href;
const { paraCentavos, formatarReais, mascaraValor } = await import(base + 'dinheiro.ts');
const { calcularParcelas, taxaMensal } = await import(base + 'financiamento.ts');
const { lerOFX, lerCSVBruto, detectarMapeamento, aplicarMapeamentoCSV, marcarDuplicatas } = await import(base + 'importacao.ts');
const { calcularProjecao, calcularSaldoAtual } = await import(base + 'projecao.ts');
const { periodo, lerDataExtrato } = await import(base + 'datas.ts');
const { sugerirCategoria } = await import(base + 'categorias.ts');
const { decodificar } = await import(base + 'decodificar.ts');
const { cicloDe, calcularOrcamento, distribuirNaoAtribuido, sugerirAjustes, resumoVespera, estadoDoLimite, resolverLimite, percentualDaRenda, transicoesDeAlerta } = await import(base + 'orcamento.ts');
const { registrarCategoriasProprias, categoria, categoriasComLimite, ehPadrao } = await import(base + 'categorias.ts');

let n = 0;
const t = (nome: string, f: () => void) => { f(); n++; console.log('ok -', nome); };

t('paraCentavos', () => {
  assert.equal(paraCentavos('1.234,56'), 123456);
  assert.equal(paraCentavos('R$ 1.234,56'), 123456);
  assert.equal(paraCentavos('-50,10'), -5010);
  assert.equal(paraCentavos('-1234.5'), -123450);
  assert.equal(paraCentavos('1.234'), 123400);
  assert.equal(paraCentavos('12.50'), 1250);
  assert.equal(paraCentavos('(30,00)'), -3000);
  assert.equal(paraCentavos('abc'), null);
  assert.equal(paraCentavos('0,1'), 10);
});
t('formatar/mascara', () => {
  assert.equal(formatarReais(123456), 'R$ 1.234,56');
  assert.equal(mascaraValor('123456'), '1.234,56');
  assert.equal(mascaraValor('5'), '0,05');
});
t('Price 10.000 a 1% a.m. em 12x', () => {
  const p = calcularParcelas({ valor_financiado_centavos: 1000000, taxa_juros: 1, taxa_periodo: 'mensal', num_parcelas: 12, sistema: 'price', primeiro_vencimento: '2026-12-10' });
  assert.equal(p[0].valor_centavos, 88849);
  assert.equal(p.at(-1)!.saldo_devedor_centavos, 0);
  assert.ok(Math.abs(p.at(-1)!.valor_centavos - 88849) <= 2);
  assert.equal(p[1].vencimento, '2027-01-10');
});
t('SAC decrescente', () => {
  const p = calcularParcelas({ valor_financiado_centavos: 120000, taxa_juros: 2, taxa_periodo: 'mensal', num_parcelas: 12, sistema: 'sac', primeiro_vencimento: '2026-01-31' });
  assert.equal(p[0].valor_centavos, 10000 + 2400);
  assert.ok(p[0].valor_centavos > p[11].valor_centavos);
  assert.equal(p[1].vencimento, '2026-02-28');
  assert.equal(p.at(-1)!.saldo_devedor_centavos, 0);
});
t('taxa anual -> mensal', () => assert.ok(Math.abs(taxaMensal(12.6825, 'anual') - 1) < 0.001));

t('OFX', () => {
  const ofx = `OFXHEADER:100\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261105120000[-3:BRT]<TRNAMT>-45.90<FITID>abc1<MEMO>IFOOD *RESTAURANTE
</STMTTRN><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261105<TRNAMT>3500.00<FITID>abc2<MEMO>SALARIO EMPRESA X
</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>1200.50<DTASOF>20261110</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
  const r = lerOFX(ofx);
  assert.equal(r.linhas.length, 2);
  assert.deepEqual([r.linhas[0].tipo, r.linhas[0].valor_centavos, r.linhas[0].data, r.linhas[0].categoria], ['despesa', 4590, '2026-11-05', 'alimentacao']);
  assert.deepEqual([r.linhas[1].tipo, r.linhas[1].categoria], ['receita', 'salario']);
  assert.deepEqual(r.saldo, { valor_centavos: 120050, data: '2026-11-10' });
  const d = marcarDuplicatas(r.linhas, [{ id: 'x', tipo: 'despesa', valor_centavos: 1, categoria: 'outros', descricao: '', data: '2026-01-01', origem: 'ofx', conta_id: null, fitid: 'abc1', categoria_auto: false }]);
  assert.equal(d[0].duplicada, true);
  assert.equal(d[0].selecionada, false);
  assert.equal(d[1].duplicada, false);
});

t('CSV Nubank conta', () => {
  const b = lerCSVBruto('Data,Valor,Identificador,Descrição\n05/11/2026,-120.00,id1,Compra no débito - Posto Shell\n06/11/2026,2500.00,id2,Transferência recebida pelo Pix\n');
  const m = detectarMapeamento(b.cabecalho, b.linhas)!;
  assert.deepEqual(m, { colData: 0, colDescricao: 3, colValor: 1, inverterSinal: false });
  const r = aplicarMapeamentoCSV(b.linhas, m);
  assert.equal(r.linhas[0].tipo, 'despesa');
  assert.equal(r.linhas[0].categoria, 'transporte');
  assert.equal(r.linhas[1].tipo, 'receita');
});
t('CSV Nubank cartão (positivos = despesas)', () => {
  const b = lerCSVBruto('date,title,amount\n2026-11-03,Netflix.com,55.90\n2026-11-04,Pagamento recebido,-300.00\n');
  const m = detectarMapeamento(b.cabecalho, b.linhas)!;
  assert.equal(m.inverterSinal, true);
  const r = aplicarMapeamentoCSV(b.linhas, m);
  assert.equal(r.linhas[0].tipo, 'despesa');
  assert.equal(r.linhas[0].categoria, 'assinaturas');
});
t('CSV com ; e vírgula decimal', () => {
  const b = lerCSVBruto('Data;Histórico;Valor\n01/11/2026;ENEL ENERGIA;-210,35\n');
  const m = detectarMapeamento(b.cabecalho, b.linhas)!;
  const r = aplicarMapeamentoCSV(b.linhas, m);
  assert.equal(r.linhas[0].valor_centavos, 21035);
  assert.equal(r.linhas[0].categoria, 'contas_consumo');
});
t('datas', () => {
  assert.equal(lerDataExtrato('16/11/26'), '2026-11-16');
  assert.equal(lerDataExtrato('16/11/2026'), '2026-11-16');
  assert.equal(lerDataExtrato('2026-11-16T10:00:00'), '2026-11-16');
  const s = periodo('semanal', new Date(2026, 10, 18)); // quarta
  assert.equal(s.inicio, '2026-11-15'); // domingo
  assert.equal(s.fim, '2026-11-21');
});
t('decodificar latin1', () => {
  assert.equal(decodificar(new Uint8Array([0x41, 0xe7, 0xe3, 0x6f])), 'Ação');
  assert.equal(decodificar(new TextEncoder().encode('Ação')), 'Ação');
});
t('sugerirCategoria', () => {
  assert.equal(sugerirCategoria('UBER *TRIP', 'despesa'), 'transporte');
  assert.equal(sugerirCategoria('xyz qualquer', 'despesa'), null);
});
t('projeção e risco', () => {
  const hoje = new Date(2026, 10, 16);
  const tr = (data: string, tipo: 'receita' | 'despesa', v: number, conta: string | null = null) =>
    ({ id: data + v, tipo, valor_centavos: v, categoria: 'outros', descricao: '', data, origem: 'manual', conta_id: conta, fitid: null, categoria_auto: false }) as const;
  const transacoes = [
    tr('2026-08-10', 'despesa', 100000), tr('2026-09-10', 'despesa', 200000), tr('2026-10-10', 'despesa', 300000),
    tr('2026-11-05', 'receita', 300000), tr('2026-11-06', 'despesa', 50000),
  ];
  const fontes = [{ id: 'f', descricao: 'Salário', valor_centavos: 300000, dia_recebimento: 5, ativa: true }];
  const contas = [{ id: 'c', descricao: 'Aluguel', valor_centavos: 150000, categoria: 'moradia', vencimento: '2026-12-10', status: 'pendente', pago_em: null, recorrencia_id: null, financiamento_id: null, parcela_numero: null, juros_centavos: null, amortizacao_centavos: null }] as const;
  const saldo = calcularSaldoAtual(100000, '2026-10-31', transacoes as any);
  assert.equal(saldo, 100000 + 300000 - 50000);
  const p = calcularProjecao({ hoje, fontes, contasPendentes: contas as any, recorrencias: [], transacoes: transacoes as any, saldoAtual_centavos: saldo });
  assert.equal(p.media_variavel_centavos, 200000);
  assert.equal(p.meses.length, 6);
  // nov: receita 3000, variável max(2000, 500)=2000 -> sem risco
  assert.equal(p.meses[0].despesas_centavos, 200000);
  assert.equal(p.meses[0].risco, false);
  // saldo nov = 3500 + (3000-3000) - 0 - (2000-500) = 2000
  assert.equal(p.meses[0].saldo_acumulado_centavos, 200000);
  // dez: 3000 receita vs 1500 aluguel + 2000 variável -> risco
  assert.equal(p.meses[1].despesas_centavos, 350000);
  assert.equal(p.meses[1].risco, true);
  assert.equal(p.meses[1].saldo_acumulado_centavos, 200000 - 50000);
});
// ------------------------------------------------------------ Orçamento (sessão 2)
t('ciclo de pagamento', () => {
  // recebe dia 7: em 30/11 o ciclo é 07/11 a 06/12
  assert.deepEqual(cicloDe(new Date(2026, 10, 30), 7), { inicio: '2026-11-07', fim: '2026-12-06', proximoPagamento: '2026-12-07' });
  // no próprio dia do pagamento começa um ciclo novo
  assert.equal(cicloDe(new Date(2026, 11, 7), 7).inicio, '2026-12-07');
  // na véspera ainda é o ciclo anterior (dia do relatório)
  assert.equal(cicloDe(new Date(2026, 11, 6), 7).fim, '2026-12-06');
  // dia 31 em fevereiro vira o último dia do mês
  assert.deepEqual(cicloDe(new Date(2027, 1, 15), 31), { inicio: '2027-01-31', fim: '2027-02-27', proximoPagamento: '2027-02-28' });
  // ciclo anterior
  assert.equal(cicloDe(new Date(2026, 10, 30), 7, -1).inicio, '2026-10-07');
});

const trx = (data: string, tipo: 'receita' | 'despesa', v: number, cat: string) =>
  ({ id: data + cat + v, tipo, valor_centavos: v, categoria: cat, descricao: '', data, origem: 'manual', conta_id: null, fitid: null, categoria_auto: false });

t('exemplo da equipe: R$ 4.000, limites somam R$ 3.850 → R$ 150 não atribuído', () => {
  const ciclo = cicloDe(new Date(2026, 10, 30), 7);
  const limites = { alimentacao: 30000, lazer: 50000, moradia: 150000, investimento: 100000, transporte: 55000 };
  const o = calcularOrcamento({
    ciclo,
    rendaPrincipal_centavos: 400000,
    transacoes: [
      trx('2026-11-07', 'receita', 400000, 'salario'), // o salário não soma de novo
      trx('2026-11-10', 'despesa', 25000, 'alimentacao'),
      trx('2026-11-12', 'despesa', 58000, 'lazer'),
      trx('2026-11-15', 'despesa', 45000, 'transporte'),
      trx('2026-11-01', 'despesa', 99999, 'lazer'), // fora do ciclo
    ],
    limites,
    categoriasDespesa: Object.keys(limites),
  });
  assert.equal(o.renda_centavos, 400000);
  assert.equal(o.atribuido_centavos, 385000);
  assert.equal(o.nao_atribuido_centavos, 15000);
  assert.equal(o.gasto_centavos, 128000);
  const lazer = o.itens.find((i: any) => i.categoria === 'lazer')!;
  assert.equal(lazer.estado, 'ultrapassado');
  assert.equal(lazer.saldo_centavos, -8000);
  assert.equal(o.itens[0].categoria, 'lazer'); // estourados primeiro
  assert.equal(o.itens.find((i: any) => i.categoria === 'transporte')!.estado, 'perto'); // 450/550 = 82%
  assert.equal(o.itens.find((i: any) => i.categoria === 'alimentacao')!.estado, 'perto'); // 250/300 = 83%
  assert.equal(o.excesso_centavos, 8000);
  // sobra = não gasto dos limites: 50 + 1500 + 1000 + 100
  assert.equal(o.sobra_centavos, 5000 + 150000 + 100000 + 10000);
  const sug = sugerirAjustes(o, []);
  const na = sug.find((x: any) => x.id === 'nao-atribuido')!;
  assert.deepEqual(na.acoes[0].acao, { tipo: 'ajustar_limite', categoria: 'investimento', novo_valor_centavos: 115000 });
  assert.deepEqual(na.acoes[1].acao, { tipo: 'criar_categoria', nome: 'Emergência', valor_centavos: 15000 });
  assert.ok(sug.some((x: any) => x.id === 'estouro-lazer'));
  const r = resumoVespera(o);
  assert.match(r.corpo, /4 de 5 limites/);
  assert.match(r.corpo, /Lazer \(\+R\$ 80,00\)/);
  assert.match(r.corpo, /Não atribuído: R\$ 150,00/);
});

t('contas a vencer ficam reservadas no limite e entram nos alertas (03/12)', () => {
  const ciclo = cicloDe(new Date(2026, 11, 3), 7); // 07/11 a 06/12
  const base = {
    ciclo,
    rendaPrincipal_centavos: 400000,
    transacoes: [trx('2026-11-20', 'despesa', 40000, 'lazer')],
    limites: { lazer: 50000 },
    categoriasDespesa: ['lazer'],
  };
  // YouTube Premium R$ 53,90 a vencer em Lazer
  const o = calcularOrcamento({ ...base, contasAVencer: [{ categoria: 'lazer', valor_centavos: 5390 }] });
  const lazer = o.itens[0];
  assert.equal(lazer.gasto_centavos, 40000);
  assert.equal(lazer.a_vencer_centavos, 5390);
  assert.equal(lazer.saldo_centavos, 50000 - 40000 - 5390);
  assert.equal(lazer.estado, 'perto'); // 453,90 / 500 = 91%; sem a reserva seria 80% exato
  assert.equal(o.a_vencer_centavos, 5390);
  assert.equal(o.sobra_centavos, 4610);
  // sem contas a vencer, comportamento antigo
  assert.equal(calcularOrcamento(base).itens[0].a_vencer_centavos, 0);
  // a reserva pode estourar o limite antes de pagar: título diferente e ajuste sugerido = gasto + a vencer
  const est = calcularOrcamento({ ...base, contasAVencer: [{ categoria: 'lazer', valor_centavos: 15000 }] });
  assert.equal(est.itens[0].estado, 'ultrapassado');
  const s = sugerirAjustes(est, []).find((x: any) => x.id === 'estouro-lazer')!;
  assert.equal(s.titulo, 'Lazer: contas a vencer passam do limite');
  assert.ok(s.texto.startsWith('Gasto de R$ 400,00 + R$ 150,00 a vencer para um limite de R$ 500,00'));
  assert.equal(s.acoes[0].acao.novo_valor_centavos, 55000);
  // categoria sem limite e sem gasto, mas com conta a vencer, aparece na lista
  const sem = calcularOrcamento({ ...base, limites: {}, transacoes: [], contasAVencer: [{ categoria: 'lazer', valor_centavos: 5390 }] });
  assert.equal(sem.itens.length, 1);
  assert.deepEqual(sem.sem_limite, ['lazer']);
});

t('receita extra aumenta a renda do ciclo', () => {
  const o = calcularOrcamento({
    ciclo: cicloDe(new Date(2026, 10, 30), 7),
    rendaPrincipal_centavos: 400000,
    transacoes: [trx('2026-11-20', 'receita', 50000, 'renda_extra')],
    limites: { lazer: 400000 },
    categoriasDespesa: ['lazer'],
  });
  assert.equal(o.renda_centavos, 450000);
  assert.equal(o.nao_atribuido_centavos, 50000);
});

t('limite zero e categorias sem limite', () => {
  assert.equal(estadoDoLimite(0, 0), 'ok');
  assert.equal(estadoDoLimite(0, 1), 'ultrapassado');
  assert.equal(estadoDoLimite(10000, 7999), 'ok');
  assert.equal(estadoDoLimite(10000, 8000), 'perto');
  assert.equal(estadoDoLimite(10000, 10000), 'perto');
  assert.equal(estadoDoLimite(10000, 10001), 'ultrapassado');
  const o = calcularOrcamento({
    ciclo: cicloDe(new Date(2026, 10, 30), 7),
    rendaPrincipal_centavos: 100000,
    transacoes: [],
    limites: { lazer: 85000 },
    categoriasDespesa: ['lazer', 'saude', 'educacao'],
  });
  assert.deepEqual([...o.sem_limite].sort(), ['educacao', 'saude']);
  assert.equal(sugerirAjustes(o, [])[0].id, 'sem-limite');
});

t('limite em porcentagem da renda principal (acompanha a renda)', () => {
  assert.equal(resolverLimite({ percentual: 10 }, 400000), 40000); // 10% de R$ 4.000 = R$ 400
  assert.equal(resolverLimite(40000, 999999), 40000); // valor fixo não depende da renda
  assert.equal(resolverLimite({ percentual: 12.5 }, 333333), 41667); // arredonda para o centavo
  assert.equal(percentualDaRenda(40000, 400000), 10);
  assert.equal(percentualDaRenda(40000, 0), 0);
  const base = {
    ciclo: cicloDe(new Date(2026, 10, 30), 7),
    transacoes: [trx('2026-11-10', 'despesa', 45000, 'alimentacao')],
    limites: { alimentacao: { percentual: 10 }, lazer: 50000 },
    categoriasDespesa: ['alimentacao', 'lazer'],
  };
  const com4000 = calcularOrcamento({ ...base, rendaPrincipal_centavos: 400000 });
  const alim = com4000.itens.find((i: any) => i.categoria === 'alimentacao')!;
  assert.equal(alim.limite_centavos, 40000);
  assert.equal(alim.percentual_renda, 10);
  assert.equal(alim.estado, 'ultrapassado'); // 450 > 400
  assert.equal(com4000.itens.find((i: any) => i.categoria === 'lazer')!.percentual_renda, null);
  assert.equal(com4000.atribuido_centavos, 90000);
  // aumento para R$ 5.000: o limite em % sobe para R$ 500 sozinho
  const com5000 = calcularOrcamento({ ...base, rendaPrincipal_centavos: 500000 });
  const alim5 = com5000.itens.find((i: any) => i.categoria === 'alimentacao')!;
  assert.equal(alim5.limite_centavos, 50000);
  assert.equal(alim5.estado, 'perto'); // 450 / 500 = 90%
  assert.equal(com5000.itens.find((i: any) => i.categoria === 'lazer')!.limite_centavos, 50000);
});

t('alertas rearmam quando uma correção baixa o gasto', () => {
  const ciclo = cicloDe(new Date(2026, 10, 30), 7);
  const orc = (gasto: number) =>
    calcularOrcamento({
      ciclo,
      rendaPrincipal_centavos: 400000,
      transacoes: gasto ? [trx('2026-11-10', 'despesa', gasto, 'lazer')] : [],
      limites: { lazer: 10000 },
      categoriasDespesa: ['lazer'],
    }).itens;
  const passo = (ant: Record<string, string>, gasto: number) => transicoesDeAlerta(ant, orc(gasto));

  // 1) R$ 85 de R$ 100 → avisa "perto"
  let r = passo({}, 8500);
  assert.deepEqual(r.alertas.map((i: any) => i.estado), ['perto']);
  // 2) continua perto (R$ 90) → não repete
  r = passo(r.estados, 9000);
  assert.equal(r.alertas.length, 0);
  // 3) passa do limite → avisa "ultrapassado"
  r = passo(r.estados, 12000);
  assert.deepEqual(r.alertas.map((i: any) => i.estado), ['ultrapassado']);
  // 4) continua acima → não repete
  r = passo(r.estados, 15000);
  assert.equal(r.alertas.length, 0);
  // 5) usuário corrige a categoria da despesa: gasto volta a R$ 0 → sem aviso (volta é silenciosa)
  r = passo(r.estados, 0);
  assert.equal(r.alertas.length, 0);
  assert.equal(r.estados.lazer, 'ok');
  // 6) gasta de novo e passa direto do limite → avisa outra vez (rearmado)
  r = passo(r.estados, 11000);
  assert.deepEqual(r.alertas.map((i: any) => i.estado), ['ultrapassado']);
  // 7) correção parcial para "perto" → silêncio; depois passa de novo → avisa
  r = passo(r.estados, 9000);
  assert.equal(r.alertas.length, 0);
  r = passo(r.estados, 10500);
  assert.deepEqual(r.alertas.map((i: any) => i.estado), ['ultrapassado']);
});

t('distribuir não atribuído em partes iguais', () => {
  assert.deepEqual(distribuirNaoAtribuido(15000, ['a', 'b', 'c']), { a: 5000, b: 5000, c: 5000 });
  assert.deepEqual(distribuirNaoAtribuido(10001, ['a', 'b', 'c']), { a: 3334, b: 3334, c: 3333 });
  assert.deepEqual(distribuirNaoAtribuido(-500, ['a', 'b']), { a: 0, b: 0 });
  assert.deepEqual(distribuirNaoAtribuido(100, []), {});
});

t('categorias próprias', () => {
  registrarCategoriasProprias([{ id: 'uuid-1', nome: 'Pets', tipo: 'despesa', cor: '#000', icone: 'paw' }]);
  assert.equal(categoria('uuid-1').nome, 'Pets');
  assert.equal(categoria('uuid-1').propria, true);
  assert.equal(categoria('nao-existe').id, 'outros');
  assert.ok(categoriasComLimite().some((c: any) => c.id === 'uuid-1'));
  assert.ok(categoriasComLimite().some((c: any) => c.id === 'investimento'));
  assert.ok(!categoriasComLimite().some((c: any) => c.id === 'salario'));
  assert.equal(ehPadrao('uuid-1'), false);
  registrarCategoriasProprias([]);
});

console.log(`\n${n} grupos de teste passaram.`);


