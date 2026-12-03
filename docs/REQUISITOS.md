# Doutor Finança — Requisitos (versão consolidada)

Base: documento do TG (TG1_1S26 — Miguel Antonio Medeiros Bressan e Raul Ribeiro dos Reis) +
decisões tomadas com a equipe em 16/11/2026 e 30/11/2026. Escopo: **MVP 1** (app de celular via Expo Go).

> **Objetivo (atualizado em 30/11/2026):** o app deixa de ser apenas de controle financeiro e passa a ter como
> objetivo a **orientação orçamentária**: o usuário define um **limite para cada categoria de gasto** dentro do
> seu **ciclo de pagamento**, é avisado quando se aproxima ou ultrapassa cada limite e recebe, na véspera do
> pagamento, um resumo com sugestões para que **todo o dinheiro que entra tenha uma finalidade**.
> As funcionalidades anteriores foram mantidas (resposta 1 da sessão 2).

## 1. Requisitos Funcionais

| Nº | Nome | Descrição (consolidada) | Onde no código |
|---|---|---|---|
| RF001 | Cadastro/login de usuário | Criar, atualizar e excluir cadastro; login com e-mail e senha; **confirmação de e-mail e recuperação de senha por código de verificação (6 a 10 dígitos, conforme o Supabase) digitado no app** (e-mail enviado pelo remetente "Doutor Finança", sem link nem página externa). Exclusão definitiva com confirmação em 3 passos (LGPD). Sem login com Google. | `src/app/(auth)/*`, `src/app/(app)/excluir-conta.tsx` |
| RF002 | Upload de dados financeiros | Inserir, atualizar **e excluir** dados manualmente **e** importar extrato bancário **somente CSV ou OFX**. | `src/app/(app)/transacao.tsx`, `src/app/(app)/importar.tsx`, `src/lib/importacao.ts` |
| RF003 | Notificação de prazos | Notificação no celular para **toda** conta com vencimento (contas, dívidas, financiamentos, ex.: conta de luz): **7 dias antes e 1 dia antes**, às 9h (prazo fixo). | `src/lib/notificacoes.ts` |
| RF004 | Armazenamento de dados | O sistema deve armazenar dados de operações financeiras. ⚠️ **Aviso:** este item descreve uma característica implícita de qualquer sistema (persistência), e não uma funcionalidade percebida pelo usuário. A banca pode questioná-lo como requisito funcional; considerar movê-lo para RNF ou reescrevê-lo (ex.: "manter o histórico de transações por tempo indeterminado"). | `supabase/schema.sql` |
| RF005 | Exibição das transações | Histórico de transações navegável por mês, com filtro receita/despesa. Contas só entram no histórico quando pagas. | `src/app/(app)/(abas)/transacoes.tsx` |
| RF006 | Projeções futuras | Projeção de receitas, despesas, resultado e saldo para os próximos 6 meses (ver RN004). | `src/lib/projecao.ts`, tela Início |
| RF007 | Emissão de relatórios | Relatório exibido em tela e salvo na conta do usuário. Gerado manualmente (semanal/mensal/anual). O relatório **agendado** passou a ser o **relatório do ciclo** (RF012), que substituiu o mensal do dia 1º. | `src/app/(app)/(abas)/relatorios.tsx`, `src/lib/relatorios.ts` |
| RF008 | Geração de gráficos | Gráfico de **pizza por categoria** para o período escolhido (semana, mês ou ano). | `src/components/GraficoPizza.tsx` |
| RF009 | Categorias personalizadas | Além das categorias padrão (fixas), o usuário cria categorias próprias de receita ou despesa (nome, cor, ícone). Só as próprias podem ser renomeadas/excluídas; ao excluir, as transações vão para "Outros", com aviso antes. | `src/app/(app)/categorias.tsx`, `src/app/(app)/categoria.tsx` |
| RF010 | Limites por categoria | O usuário define um limite por ciclo para **cada** categoria de despesa (inclusive Investimento). O limite pode ser definido **em reais ou em porcentagem da renda principal** (ex.: R$ 400 ou 10%), ao criar a categoria e ao alterar o limite. Em %, o limite **acompanha a renda principal** se ela mudar. Pode ser alterado a qualquer momento, com **um passo extra de confirmação**; a mudança vale já para o ciclo atual. | `src/app/(app)/(abas)/orcamento.tsx` |
| RF011 | Alertas de limite | Notificação no celular quando o gasto de uma categoria chega a **80%** do limite e quando **ultrapassa** o limite. Não repete enquanto o gasto continua acima; se uma correção (ex.: despesa na categoria errada) baixar o gasto, o aviso volta a disparar quando o limite for cruzado de novo. A volta para dentro do limite não gera aviso. Vale também para Investimento. | `src/lib/orcamentoServico.ts` |
| RF012 | Resumo da véspera do pagamento | **Um dia antes** do recebimento da renda principal, às 9h, notificação com os limites respeitados e ultrapassados, a **sobra**, o excesso e o **não atribuído**; o relatório completo do ciclo fica salvo na conta. | `src/lib/orcamento.ts` (`resumoVespera`), `src/lib/orcamentoServico.ts` |
| RF013 | Sugestões de ajuste | Quando há dinheiro não atribuído, limite ultrapassado ou categoria sem limite, o app sugere ações com **botão que já aplica ou abre a tela** para aplicar (ex.: somar ao Investimento, criar a categoria "Emergência", ajustar o limite, distribuir o não atribuído). | `src/lib/orcamento.ts` (`sugerirAjustes`) |

## 2. Regras de Negócio (com interpretação adotada)

| Nº | Regra | Interpretação adotada |
|---|---|---|
| RN001 | Cadastro obrigatório de renda | "Fonte de renda" é um cadastro à parte (descrição, valor **líquido** mensal, dia de recebimento). Sem ao menos uma fonte, **projeções e relatórios** ficam bloqueados com mensagem explicativa. Um desempregado pode cadastrar uma renda prevista (ex.: freela). |
| RN002 | Controle de vencimentos | Toda conta, parcela de financiamento e despesa recorrente tem vencimento obrigatório (validado no app e `NOT NULL` no banco). |
| RN003 | Sem valores negativos em receitas | O valor é **sempre positivo** (> 0) e o **tipo** define o sinal: despesa aparece como negativa, receita como positiva. "Perdas financeiras" é uma categoria de despesa. |
| RN004 | Geração de projeções | Opção (b): receitas = fontes de renda ativas; despesas = contas pendentes + parcelas + recorrências + **média dos gastos variáveis dos últimos 3 meses fechados**. Gasto variável = despesa que não veio de uma conta paga. Investimentos ficam para o MVP 2. |
| RN005 | Alertas de risco financeiro | Comparação **mensal** entre despesas previstas e receitas previstas, **ignorando o saldo em conta**. Se despesas > receitas: alerta na tela inicial **e notificação no celular** (uma vez por mês em risco). |
| RN006 | Relatórios baseados em dados registrados | Relatório só é gerado se o período tiver **ao menos 1 entrada ou saída**. Projeções não geram relatórios. Vale também para o relatório do ciclo. |
| RN007 | Ciclo de pagamento | O orçamento é calculado por **ciclo**: do dia de recebimento da **renda principal** até a véspera do próximo (ex.: recebe dia 7 → ciclo de 07 a 06). O usuário escolhe qual renda é a principal; há no máximo uma. Dia 31 em mês curto → último dia do mês. |
| RN008 | Renda do ciclo | Renda do ciclo = valor cadastrado da renda principal **+** receitas registradas no ciclo que não sejam da categoria Salário (ex.: freela). Receitas extras **aumentam** o valor disponível. |
| RN009 | Toda categoria tem limite | Toda categoria de despesa precisa de um limite. **R$ 0 é permitido** ("não pretendo gastar com isso" — qualquer gasto gera alerta). Categorias sem limite recebem, por sugestão do app, o dinheiro não atribuído dividido em **partes iguais**. |
| RN010 | Não atribuído (orçamento base zero) | Não atribuído = renda do ciclo − soma dos limites. Se positivo, o app sugere dar uma finalidade a ele; se negativo, avisa que os limites passam da renda. |
| RN011 | Sobra | Sobra = dinheiro **não gasto** de um limite (limite − gasto, quando positivo). Os limites **não acumulam**: ficam fixos até o usuário alterar; o app notifica a sobra e o não atribuído na véspera do pagamento. |
| RN012 | Investimento como limite | Investimento é uma categoria padrão de despesa com limite como as outras: aplicar dinheiro **consome** o limite, e ultrapassá-lo também gera alerta. (Substitui, para o orçamento, a resposta 13 da sessão 1.) |

## 3. Requisitos Não Funcionais (sugeridos e adotados)

| Nº | Nome | Descrição |
|---|---|---|
| RNF001 | Plataforma | Android e iOS, distribuído via Expo Go (Expo SDK 58). |
| RNF002 | Segurança | Senhas com hash (bcrypt, via Supabase Auth), mínimo de 8 caracteres; toda comunicação por HTTPS/TLS. |
| RNF003 | Isolamento de dados | Cada usuário só acessa os próprios dados, garantido no banco por Row Level Security. |
| RNF004 | LGPD | Consentimento no cadastro; exclusão definitiva de todos os dados com dupla confirmação (palavra "EXCLUIR" + senha + alerta final); nenhum dado é compartilhado com terceiros. |
| RNF005 | Precisão monetária | Valores em centavos inteiros (`bigint`), moeda única Real (BRL), exibição no padrão `R$ 1.234,56`. |
| RNF006 | Desempenho | Telas principais carregam em até 2 s com até 5.000 transações; importação de 1.000 linhas em até 10 s. |
| RNF007 | Notificações offline | Avisos de vencimento disparam com o app fechado e sem internet (notificações locais agendadas). |
| RNF008 | Usabilidade | Interface em português; lançar uma transação em até 3 toques a partir da tela inicial. |
| RNF009 | Compatibilidade de importação | CSV (UTF-8 ou Latin-1, separador `;` ou `,`, colunas detectadas automaticamente com ajuste manual) e OFX 1.x/2.x. |
| RNF010 | Manutenibilidade | Código em TypeScript, versionado em Git, com testes automatizados da lógica de cálculo (`npm test`). |
| RNF011 | Tema claro e escuro | O app acompanha o tema do celular (automático) e permite fixar claro ou escuro no Perfil; a escolha fica salva no aparelho. |
| RNF012 | Avisos recolhíveis | Avisos e alertas com título aparecem só com o título e expandem ao toque (texto + botões); erros de formulário e instruções essenciais (confirmar e-mail, excluir conta) ficam sempre abertos. |
| RNF013 | Glossário educativo | Todo termo financeiro exibido como título, rótulo ou número de destaque tem um "?" quase transparente; ao tocar, um cartão pequeno explica o termo (textos em src/lib/glossario.ts). |

## 4. Decisões de escopo (perguntas respondidas pela equipe)

| # | Tema | Decisão |
|---|---|---|
| 1 | Plataforma | App de celular |
| 2 | Prazo | Protótipo em 16/11/2026; sistema instalável via Expo Go até o fim da semana |
| 4 | Nome | **Doutor Finança** (oficial) |
| 5 | Importação | Manual + arquivo, apenas CSV/OFX |
| 6 | Exclusão de lançamento | Permitida |
| 7 | Exclusão de conta | Definitiva (LGPD), usuário ciente; recuperação de senha obrigatória; sem Google |
| 8 | Avisos | Toda conta gera aviso; "datas importantes" = só vencimentos |
| 9 | Canal/antecedência | Push no celular, 7 dias e 1 dia antes, fixo |
| 10 | Status de conta | Pendente/paga; só vira transação ao pagar |
| 11 | Sinal | Definido pelo tipo |
| 12 | Perdas financeiras | Despesa comum |
| 13–15 | Investimentos | Patrimônio (não despesa), com rendimento no lucro — **adiado para o MVP 2**. No orçamento (sessão 2), Investimento é categoria com limite e consome o limite (RN012). |
| 16 + 1 | Financiamento | Usuário informa valor financiado, taxa e nº de parcelas; **o sistema calcula as parcelas** |
| 17 | Cartão de crédito | Conta no mês em que o pagamento foi feito (regime de caixa) |
| 18 | Recorrência | Definida pelo usuário; salário sempre líquido |
| 19 | Fonte de renda | Cadastro à parte |
| 20 | Relatórios | Projeções não geram relatório; precisa de ≥ 1 movimentação |
| 21 | Risco | Comparação mensal, saldo desprezado |
| 22 | Saldo inicial | Manual ou via extrato importado (OFX traz o saldo) |
| 23 | Projeção | Opção (b) — média histórica |
| 24 | Sugestões | Regras fixas |
| 25 | Relatório | Em tela, salvo na conta; manual + agendamento mensal (~~mensal~~ → substituído pelo relatório do ciclo, sessão 2) |
| 26 | Gráfico | Pizza por categoria; períodos semanal/mensal/anual |
| 27 | Categorias | ~~Fixas~~ → padrão fixas **+ próprias do usuário** (sessão 2); o usuário pode trocar a categoria de uma transação |
| 30 | Moeda / compartilhamento | Só Real; sem contas compartilhadas |
| N2 | MVP 1 | Apenas receitas e despesas |
| N3 | CSV | Detecção automática de colunas + ajuste manual |
| N4 | Duplicatas | Avisa (e desmarca) |
| N5 | Categoria na importação | Sugere por palavra-chave, avisa e permite alterar |
| N6 | Horário do aviso | 9h; < 7 dias: só aviso de 1 dia; vence hoje/amanhã: aviso imediato |
| N7 | Semana | Começa no domingo |
| N8 | Relatório agendado | Dia 1º, referente ao mês anterior |
| N9 | Alerta de risco | Notificação no celular |

### Sessão 2 (30/11/2026) — orientação orçamentária

| # | Tema | Decisão |
|---|---|---|
| 1 | Escopo | Manter tudo o que já funciona e acrescentar o orçamento |
| 2 | Documento | Atualizar este documento com as novas funcionalidades |
| 3 | Categorias | Só as criadas pelo usuário podem ser renomeadas/excluídas |
| 4 | Excluir categoria | Transações vão para "Outros", com aviso antes da exclusão definitiva |
| 5 | "Gastos fixos" | Era só exemplo; categorias continuam separadas (moradia, impostos, contas) |
| 6 | Limite x meta | Tudo é limite; Investimento também alerta ao ultrapassar |
| 7 | Investimento | Aplicar dinheiro consome o limite de Investimento |
| 8 | Período | Ciclo de pagamento; aviso 1 dia antes do recebimento do salário |
| 9 | Várias rendas | O usuário define qual é a principal |
| 10 | Receita extra | Aumenta o disponível do ciclo |
| 11 | Sobra | "Sobra" = dinheiro não gasto; "não atribuído" = orçamento base zero |
| 12 | Acúmulo | Limite fixo até o usuário alterar; app notifica sobra e não atribuído |
| 13 | Alerta | 80% (perto) e 100% (ultrapassado) — sugestão aprovada |
| 14 | Alterar limite | Diálogo de confirmação; vale já no ciclo atual |
| 15 | Sem limite | Proibido; app distribui o não atribuído entre as categorias sem limite |
| 15a | Distribuição | Partes iguais |
| 15b | Limite zero | R$ 0 permitido |
| 10a | Renda do ciclo | Renda principal + receitas extras (não-Salário) registradas no ciclo |
| 7a | Categoria Investimento | Criada como categoria padrão de despesa |
| 16 | Relatório | O resumo da véspera substitui o relatório mensal do dia 1º |
| 17 | Sugestões | Com botão que aplica ou leva à tela; os exemplos não são as únicas opções |
| 20 | Confirmação de e-mail | Código digitado no app (não link; o app aceita de 6 a 10 dígitos); SMTP próprio com Gmail dedicado ao app |
| 19 | Repetir alerta | Avisa de novo ao cruzar o limite outra vez depois de uma correção; sem aviso ao voltar para dentro |
| 21 | Avisos na tela | Recolhidos: só o título; ao tocar expandem com texto e botão (ex.: "Moradia: limite ultrapassado" → gasto × limite + Ajustar) |
| 22 | Glossário | "?" em rótulos e títulos (1ª ocorrência por tela, não em frases nem em cada linha de lista); cartão pequeno central; 31 termos aprovados, textos a revisar pela equipe |
| 23 | Conta recorrente | Opção no cadastro de conta; repete todo mês no dia do vencimento, sem fim ("Repetir até" opcional, nunca antes do 1º vencimento) |
| 24 | Contas a vencer no limite | Contas pendentes que vencem até o fim do ciclo ficam reservadas no limite da categoria desde o início do ciclo; alertas de 80%/estouro consideram gasto + a vencer |
| 18 | Limite em % | Limite em R$ ou em % da **renda principal**; o % acompanha a renda (se ela mudar, o limite muda); disponível ao criar categoria e ao alterar limite; 0 a 100%, até 2 casas decimais |

### Pendentes (sem resposta ainda — implementado com a sugestão padrão)
- **1a. Sistema de amortização:** implementado **Price (padrão) e SAC**, o usuário escolhe no cadastro.
- **1b. Taxa de juros:** o usuário escolhe **mensal ou anual**; a anual é convertida para mensal por juros compostos.
