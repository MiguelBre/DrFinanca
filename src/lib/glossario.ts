/**
 * Glossário educativo (decisão da equipe, 02/12/2026): todo termo financeiro exibido como título, rótulo
 * ou número de destaque ganha um "?" discreto que abre esta descrição (componente `Ajuda`).
 * Textos escritos para leigos; a equipe pode revisar aqui, num lugar só.
 */
export interface EntradaGlossario {
  termo: string;
  descricao: string;
  exemplo?: string;
}

export const GLOSSARIO = {
  receita: {
    termo: 'Receita',
    descricao: 'Todo dinheiro que entra para você: salário, freelas, vendas, rendimentos, presentes.',
    exemplo: 'Os R$ 4.000 de salário que caem na conta são uma receita.',
  },
  despesa: {
    termo: 'Despesa',
    descricao: 'Todo dinheiro que sai: compras, contas, assinaturas, parcelas, tarifas.',
    exemplo: 'Pagar R$ 120 de conta de luz é uma despesa.',
  },
  saldo: {
    termo: 'Saldo',
    descricao: 'Quanto dinheiro você tem na conta em um determinado momento: tudo o que entrou menos tudo o que saiu.',
  },
  saldo_inicial: {
    termo: 'Saldo inicial',
    descricao:
      'O valor que havia na sua conta no dia em que você começou a usar o app. É o ponto de partida para calcular o saldo atual e as projeções.',
  },
  saldo_atual: {
    termo: 'Saldo atual estimado',
    descricao:
      'Saldo inicial + receitas − despesas registradas desde a data do saldo inicial. É uma estimativa: só fica exato se todas as movimentações estiverem no app.',
  },
  saldo_previsto: {
    termo: 'Saldo previsto',
    descricao:
      'Quanto o app calcula que você terá no fim de um mês futuro, somando as rendas e descontando as contas e despesas já previstas.',
  },
  resultado: {
    termo: 'Resultado do mês',
    descricao:
      'Receitas do mês menos despesas do mês. Positivo: sobrou dinheiro (mês no azul). Negativo: você gastou mais do que ganhou (mês no vermelho).',
    exemplo: 'Ganhou R$ 4.000 e gastou R$ 3.600: resultado de R$ 400.',
  },
  fonte_renda: {
    termo: 'Fonte de renda',
    descricao: 'De onde vem o dinheiro que você recebe todo mês, como salário, estágio, aposentadoria ou um freela fixo.',
  },
  renda_principal: {
    termo: 'Renda principal',
    descricao:
      'Sua fonte de renda mais importante, normalmente o salário. O dia em que ela cai define o ciclo do orçamento, e os limites em % são calculados sobre ela.',
  },
  renda_extra: {
    termo: 'Renda extra',
    descricao:
      'Dinheiro que entra fora da renda principal, como um bico, uma venda ou o 13º salário. No orçamento, ela aumenta a renda do ciclo em que entrou.',
  },
  valor_liquido: {
    termo: 'Valor líquido',
    descricao:
      'O que de fato cai na sua conta, depois dos descontos (INSS, imposto de renda, vale-transporte etc.). O valor bruto é o de antes dos descontos.',
    exemplo: 'Salário bruto de R$ 4.800 com R$ 800 de descontos = R$ 4.000 líquidos.',
  },
  orcamento: {
    termo: 'Orçamento',
    descricao:
      'Um plano de quanto você pode gastar em cada categoria até o próximo pagamento. A ideia é dar uma finalidade a cada real antes de gastá-lo.',
  },
  ciclo: {
    termo: 'Ciclo de pagamento',
    descricao: 'O período entre um pagamento e o próximo: do dia em que a renda principal cai até a véspera do pagamento seguinte.',
    exemplo: 'Recebe todo dia 7: o ciclo vai de 7/03 a 6/04.',
  },
  renda_ciclo: {
    termo: 'Renda do ciclo',
    descricao: 'Renda principal + receitas extras recebidas dentro do ciclo. É o total que você pode distribuir entre os limites.',
  },
  limite: {
    termo: 'Limite',
    descricao:
      'O máximo que você planeja gastar em uma categoria durante o ciclo. Pode ser um valor fixo (R$) ou uma porcentagem da renda principal. As contas a vencer no ciclo já ficam reservadas nele. O app avisa ao chegar a 80% e ao passar do limite.',
    exemplo: 'Limite de R$ 300 em Alimentação: o aviso chega quando os gastos somam R$ 240.',
  },
  a_vencer: {
    termo: 'A vencer',
    descricao:
      'Contas a pagar (inclusive as recorrentes) que vencem até o fim do ciclo e ainda não foram pagas. Elas já ficam reservadas no limite da categoria, para você saber quanto realmente sobra. Quando você paga, viram gasto.',
    exemplo: 'Limite de R$ 500 em Lazer com YouTube Premium de R$ 53,90 a vencer: sobram R$ 446,10 para gastar.',
  },
  nao_atribuido: {
    termo: 'Não atribuído',
    descricao:
      'A parte da renda do ciclo que ainda não está em nenhum limite. O ideal é zero: todo dinheiro com uma finalidade (gastar, guardar ou investir). Negativo significa que os limites somam mais do que você ganha.',
    exemplo: 'Renda de R$ 4.000 e limites somando R$ 3.850: R$ 150 não atribuídos.',
  },
  sobra: {
    termo: 'Sobra dos limites',
    descricao: 'Quanto dos limites ainda não foi gasto. No fim do ciclo, é o dinheiro que você conseguiu economizar.',
  },
  recorrente: {
    termo: 'Despesa recorrente',
    descricao:
      'Despesa que se repete todo mês, como aluguel, internet, academia ou assinaturas. O app cria a conta de cada mês sozinho.',
  },
  vencimento: {
    termo: 'Vencimento',
    descricao: 'A data limite para pagar uma conta sem multa nem juros por atraso.',
  },
  conta_pagar: {
    termo: 'Conta a pagar',
    descricao:
      'Um compromisso com data para pagar, como boleto, fatura ou parcela. Fica pendente até você marcar como paga; aí vira uma despesa.',
  },
  financiamento: {
    termo: 'Financiamento',
    descricao:
      'Empréstimo para comprar um bem (carro, imóvel, celular) que você paga em parcelas mensais. Por causa dos juros, o total pago fica maior que o valor do bem.',
  },
  valor_financiado: {
    termo: 'Valor financiado',
    descricao: 'Quanto foi emprestado: o preço do bem menos a entrada. Os juros são calculados sobre esse valor.',
    exemplo: 'Carro de R$ 50.000 com R$ 10.000 de entrada: R$ 40.000 financiados.',
  },
  taxa_juros: {
    termo: 'Taxa de juros',
    descricao: 'O "preço" do dinheiro emprestado, em porcentagem por mês (ou por ano). Quanto maior a taxa, mais caro fica o financiamento.',
    exemplo: '2% ao mês sobre R$ 1.000 são R$ 20 de juros no primeiro mês.',
  },
  parcela: {
    termo: 'Parcela',
    descricao: 'Cada pagamento mensal de um financiamento ou compra parcelada. Inclui uma parte da dívida (amortização) e os juros do mês.',
  },
  amortizacao: {
    termo: 'Sistema de amortização',
    descricao:
      'A regra que define como a dívida é paga ao longo das parcelas. Amortizar é diminuir a dívida. Os mais usados no Brasil são o SAC e a Tabela Price.',
  },
  sac: {
    termo: 'SAC',
    descricao:
      'Sistema de Amortização Constante: a dívida diminui o mesmo valor todo mês. As parcelas começam mais altas e vão caindo. No total, paga-se menos juros que na Tabela Price.',
  },
  price: {
    termo: 'Tabela Price',
    descricao:
      'Todas as parcelas têm o mesmo valor. No começo, a maior parte da parcela é juros; no fim, quase tudo é dívida. No total, paga-se mais juros que no SAC.',
  },
  projecao: {
    termo: 'Projeção',
    descricao:
      'Estimativa de como ficará seu dinheiro nos próximos meses, com base nas rendas, contas e despesas recorrentes cadastradas. Não é garantia: muda se os seus gastos mudarem.',
  },
  investimento: {
    termo: 'Investimento',
    descricao:
      'Dinheiro aplicado (poupança, Tesouro Direto, CDB…) para render e crescer com o tempo. No orçamento, é uma categoria com limite, para você reservar parte da renda todo ciclo.',
  },
  reserva_emergencia: {
    termo: 'Reserva de emergência',
    descricao:
      'Dinheiro guardado para imprevistos, como perda do emprego, conserto ou saúde. A recomendação comum é juntar de 3 a 6 meses do seu custo de vida, em um lugar seguro e fácil de sacar.',
  },
  extrato: {
    termo: 'Extrato',
    descricao:
      'A lista de todas as entradas e saídas da sua conta bancária em um período. O banco permite exportar o extrato em arquivo (OFX ou CSV) para importar aqui.',
  },
  endividamento: {
    termo: 'Risco de endividamento',
    descricao:
      'Quando as despesas previstas passam da renda, a diferença costuma ser coberta com cartão, cheque especial ou empréstimo, dívidas de juros altos. O app avisa antes para você ajustar os gastos.',
  },
} satisfies Record<string, EntradaGlossario>;

export type TermoId = keyof typeof GLOSSARIO;
