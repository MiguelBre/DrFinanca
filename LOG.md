# Log de ações — Doutor Finança

Registro cronológico de tudo o que foi feito pelo assistente (Claude Code) no projeto.
Formato: data · ação · motivo. Mantenha este arquivo atualizado a cada sessão.

---

## Sessão 1 — 16/11/2026

### Análise e definição (sem código)
1. Leitura do documento do TG (`TG_MiguelAntonio_RaulRibeiro-1.pdf`): descrição, RF001–RF008, RN001–RN006.
2. Levantadas 30 perguntas sobre ambiguidades/duplo sentido (plataforma, upload x digitação, sinal dos
   valores, investimento como despesa, cartão de crédito, projeção, relatórios etc.). Respostas registradas em
   [`docs/REQUISITOS.md`](docs/REQUISITOS.md#4-decisões-de-escopo-perguntas-respondidas-pela-equipe).
3. Segunda rodada de 9 perguntas + 2 sobre financiamento (Price/SAC e taxa mensal/anual).
   1a e 1b ficaram **sem resposta** → implementado o padrão sugerido (Price e SAC selecionáveis; taxa mensal ou anual).
4. Stack recomendada e aprovada: **Expo (React Native) + TypeScript + Supabase**. Motivo principal: a
   distribuição via **Expo Go** só aceita apps Expo/React Native; o Supabase fornece login, recuperação de
   senha, PostgreSQL e RLS sem servidor próprio.
5. Constatado que o **Expo Go não suporta push remoto no Android** → avisos implementados como
   **notificações locais agendadas** (mesmo efeito para o usuário, funcionam offline).

### Implementação
6. Verificado ambiente: Node 26.13.1, npm 11.20, Git 2.56; pasta vazia.
7. `npx create-expo-app@latest . --template default` → **Expo SDK 58**, React Native 0.88, React 19.3,
   Expo Router, React Compiler ligado. O template criou repositório Git (sem commits) e `AGENTS.md`.
8. Dependências instaladas com `npx expo install`: `@supabase/supabase-js`, `@react-native-async-storage/async-storage`,
   `react-native-url-polyfill`, `expo-notifications`, `expo-document-picker`, `expo-file-system`,
   `react-native-svg`, `@expo/vector-icons`, `date-fns`, `papaparse`; dev: `@types/papaparse`, `tsx`,
   `eslint` + `eslint-config-expo` (instalados pelo `expo lint`).
   Decisão: **não** usar bibliotecas de UI/gráficos de terceiros (Paper, gifted-charts) para evitar
   incompatibilidade com RN 0.88 — componentes próprios em `src/components/ui.tsx` e pizza com `react-native-svg`.
9. Removidos os arquivos de exemplo do template (`src/app/index.tsx`, `explore.tsx`, `src/components/*`,
   `src/hooks/*`, `src/global.css`, `scripts/`).
10. `app.json`: nome "Doutor Finança", slug `doutor-financa`, tema claro, `web.output = single`,
    `typedRoutes = false`, cores do splash/ícone.
11. Criado [`supabase/schema.sql`](supabase/schema.sql): tabelas `perfis`, `fontes_renda`, `recorrencias`,
    `financiamentos`, `contas`, `transacoes`, `relatorios`; domínio `categoria_t` (categorias fixas);
    RLS em todas; funções `pagar_conta` (atômica), `excluir_minha_conta` (LGPD, security definer) e gatilho que
    volta a conta para pendente quando a transação do pagamento é excluída.
12. Lógica em `src/lib/`: `dinheiro.ts` (centavos), `datas.ts` (semana começa no domingo), `categorias.ts`
    (+ palavras-chave), `financiamento.ts` (Price/SAC), `importacao.ts` (CSV/OFX, duplicatas),
    `decodificar.ts`/`arquivo.ts` (UTF-8/Latin-1), `projecao.ts` (opção b + risco), `relatorios.ts`
    (agregação + agendado), `notificacoes.ts` (7d/1d às 9h, imediato, risco), `dicas.ts` (regras fixas),
    `db.ts` (acesso ao Supabase), `sincronizar.ts`, `auth.tsx`, `useDados.ts`, `supabase.ts`.
13. Telas em `src/app/`: login, cadastro (com consentimento LGPD), recuperar senha (código); abas Início,
    Transações, Contas, Relatórios, Perfil; formulários de transação, conta, financiamento, fonte de renda,
    despesa recorrente; importação; relatório salvo; exclusão de conta.
14. Verificação:
    - `npx tsc --noEmit` → sem erros.
    - `npx expo lint` → sem erros (corrigidos 4 apontamentos do React Compiler).
    - Testes de lógica `npm test` (`testes/logica.test.mts`) → 13 grupos passando. Os testes **encontraram e
      corrigiram um bug**: no CSV da Nubank a coluna "Identificador" era confundida com "Descrição".
    - `npx expo export --platform android` → bundle gerado com sucesso (5,7 MB).
15. Documentação: `docs/REQUISITOS.md` (RF/RN/RNF + aviso no RF004 + decisões), `docs/CONFIGURACAO_SUPABASE.md`,
    `.env.example`, `CONTEXTO.md`, este `LOG.md`, `CLAUDE.md`, `README.md`.

### Configuração do Supabase via MCP (conector oficial)
16. A equipe conectou o conector MCP do Supabase. Projeto encontrado: **"MiguelBre's Project"**
    (ref `wwfazuqicaafvyvhgzca`, região us-east-2, Postgres 17), vazio — sem tabelas nem migrations.
17. Migration `schema_inicial_doutor_financa` aplicada (conteúdo de `supabase/schema.sql`). Conferido: 7 tabelas
    com RLS, 7 políticas, 3 funções, gatilho `transacao_excluida`, domínio `categoria_t`.
18. Verificador do Supabase (advisors) apontou avisos → migration `ajustes_seguranca_desempenho`:
    `search_path` fixo em `pagar_conta` e `trg_transacao_excluida`; políticas RLS com `(select auth.uid())`;
    índices nas chaves estrangeiras. `supabase/schema.sql` atualizado para ficar igual ao banco.
    Aviso restante **intencional**: `excluir_minha_conta` é SECURITY DEFINER executável por usuários logados
    (necessário para a exclusão LGPD; só apaga o próprio usuário). Avisos de "índice não usado" são esperados (banco vazio).
19. Criado `.env.local` (ignorado pelo Git) com a URL e a chave **publishable** (`sb_publishable_...`).
    Testado: `/auth/v1/health` → 200; `/rest/v1/perfis` sem login → `[]` (RLS bloqueando corretamente).

### Primeiro teste no Expo Go
20. `npx expo start` falhou no PowerShell (política de execução bloqueia `npx.ps1`). Não alteramos a política;
    usar **`npx.cmd expo start`**.
21. **Bug:** Expo Go abriu em "Unmatched route". Causa: sem login, a URL inicial `/` é a aba Início (protegida)
    e o `Stack.Protected` não tinha destino de redirecionamento. Correção em `src/app/_layout.tsx`:
    `redirectTo="/entrar"` (área logada) e `redirectTo="/"` (área de login). Também trocado
    `unstable_settings.initialRouteName` (obsoleto no SDK 58) por `anchor`. Verificado na versão web
    (localhost:8081): `/` redireciona para `/entrar`, sem erros no console.

### Transições e correções após o primeiro teste da equipe
22. **Transições suaves** (pedido da equipe): `Segmentos` ganhou uma "pílula" que desliza até a opção escolhida
    (220 ms) e novo componente `Transicao` (fade-in ao trocar o conteúdo) em `src/components/ui.tsx`, usando
    `react-native-reanimated` (já vinha instalado pelo template do Expo; nenhuma dependência nova).
    Aplicado em: transação (categorias), transações (lista), contas (abas), relatórios (pizza), financiamento
    (simulação). Verificado no navegador com uma tela temporária (removida): pílula 492 px → 0 em ~200 ms,
    opacidade 0,23 → 1,00.
23. **E-mail de confirmação veio com link em vez de código:** o template "Confirm signup" do Supabase usa
    link por padrão (só troca para código se o template tiver `{{ .Token }}`). O conector MCP não altera
    templates → ajuste manual no painel. O app agora aceita os dois: campo de código **e** botão
    "Já confirmei pelo link" + "Reenviar e-mail" (`src/app/(auth)/cadastro.tsx`).
24. **Bug (logs do servidor):** texto misto dentro de `Aviso` (ex.: "…para {email}. Digite…") era renderizado
    fora de `<Text>` — erro "A text node cannot be a child of a <View>" (no celular isso derruba a tela).
    `Aviso` agora envolve qualquer conteúdo textual em `<Text>`. Afetava cadastro e recuperar senha.
25. **Bug (logs do servidor):** "duplicate key perfis_pkey" no primeiro acesso — várias telas criavam o perfil
    ao mesmo tempo. `obterPerfil` agora usa upsert com `ignoreDuplicates`. Conferido no banco, em transação
    desfeita, com o papel `authenticated`: duas inserções seguidas não geram erro e o RLS mostra só o próprio perfil.

### Não verificado nesta sessão
- Execução no celular via Expo Go e fluxo real (cadastro, lançamentos) contra o Supabase.
- Ajustes manuais no painel ainda pendentes: desligar "Confirm email" e trocar o template "Reset Password" para `{{ .Token }}`.
- Notificações em aparelho físico.
- Nenhum commit foi feito.

---

## Sessão 2 — 30/11/2026 · Orientação orçamentária

### Definição (perguntas antes de implementar)
26. A equipe mudou o objetivo do app para **orientação orçamentária** (limites por categoria, alertas, resumo na
    véspera do pagamento, sugestões para o dinheiro não ter sobra sem destino). Foram feitas 17 perguntas sobre
    ambiguidades + 4 de seguimento; todas as respostas estão em `docs/REQUISITOS.md` ("Sessão 2").
    Pontos centrais: manter tudo e acrescentar; ciclo pelo recebimento da renda principal; "sobra" = não gasto e
    "não atribuído" = base zero; tudo é limite (inclusive Investimento); R$ 0 permitido; distribuição em partes iguais.
27. Nenhuma tecnologia nova: tudo com Supabase, expo-notifications locais e Reanimated já existentes.

### Banco (Supabase via MCP)
28. O projeto Supabase estava **pausado** (plano gratuito pausa após 7 dias sem uso) → reativado via MCP (sem custo).
29. Conferidos os dados existentes antes de migrar: 1 usuário, 3 transações, 1 fonte de renda, 60 contas.
30. Migration `orcamento_categorias_limites` (arquivo `supabase/migrations/003_orcamento.sql`, também anexada a
    `supabase/schema.sql`): coluna `categoria` vira texto validado por gatilho (padrão ou categoria própria);
    tabelas `categorias` e `limites` com RLS; `fontes_renda.principal` (uma por usuário) e funções
    `definir_renda_principal`, `excluir_categoria`; relatórios aceitam tipo `ciclo` com `limites` e `renda_centavos`.
    A fonte de renda existente virou a principal. Nenhum dado apagado.
31. Teste no banco (transação desfeita, como o usuário real): categoria própria + limite ok; categoria inválida e
    limite negativo bloqueados; excluir categoria move transações para "Outros"; relatório `ciclo` aceito.
    Advisors: só o aviso intencional de `excluir_minha_conta` e "proteção contra senhas vazadas" (opção de plano pago).

### App
32. `src/lib/categorias.ts`: categorias dinâmicas (padrão + próprias) e nova padrão **Investimento**.
    `src/lib/categoriasContexto.tsx` carrega as próprias antes das telas da área logada.
33. `src/lib/orcamento.ts` (lógica pura): ciclo, renda do ciclo, não atribuído, sobra, excesso, estado
    ok/perto(80%)/ultrapassado, distribuição em partes iguais, sugestões com ação e texto do resumo da véspera.
34. `src/lib/orcamentoServico.ts`: carrega o orçamento, envia alertas 80%/100% (uma vez por categoria/estado/ciclo),
    **reagenda** o resumo da véspera a cada mudança (notificação local precisa do texto pronto) e salva o relatório
    do ciclo encerrado. Substitui o relatório mensal do dia 1º (removido o interruptor da tela Relatórios).
35. Telas: nova aba **Orçamento** (resumo do ciclo, sugestões com botões, limites por categoria com barra de
    progresso, alterar limite com confirmação), **Categorias** e **Categoria** (criar/editar/excluir com aviso),
    renda principal na fonte de renda e no Perfil, limites no relatório do ciclo. "Nova categoria" no seletor.
36. Recebimento de renda não principal passa a entrar como "Renda extra" (soma no ciclo — RN008).
37. Verificação: `tsc` ok, `expo lint` ok, `npm test` **19 grupos** (6 novos, incluindo o exemplo da equipe
    R$ 4.000 / limites R$ 3.850 → R$ 150 não atribuído), bundle Android ok, tela de orçamento conferida no
    navegador com o exemplo (tela temporária, já removida). Ajuste visto no teste: gasto = limite agora mostra
    "Limite atingido".

### Não verificado nesta sessão
- Fluxo completo logado no celular (criar categoria, alterar limite, receber alerta e resumo da véspera).
- Notificações em aparelho físico.
- Nenhum commit foi feito.

### Limite em porcentagem (pedido da equipe, 30/11/2026)
38. Pedido: ao alterar o limite, escolher **valor (R$)** ou **% da renda principal** (ex.: Alimentação R$ 400 ou 10%).
    Perguntas de duplo sentido respondidas: o % **acompanha a renda** (se o salário mudar, o limite muda junto) e a
    opção vale **ao criar categoria e ao alterar limite**.
39. Banco: migration `limite_percentual` (`supabase/migrations/004_limite_percentual.sql`, anexada ao `schema.sql`):
    coluna `limites.percentual` (0–100, 2 casas; NULL = limite em reais). Testado como o usuário real em transação
    desfeita: % salvo, valor sem %, e 150% bloqueado.
40. Lógica: `DefinicaoLimite` (centavos ou `{ percentual }`), `resolverLimite` e `percentualDaRenda` em
    `src/lib/orcamento.ts`; o cálculo resolve o % sobre a renda principal a cada vez. Novo teste com o exemplo:
    10% de R$ 4.000 = R$ 400; com renda de R$ 5.000 o mesmo limite vira R$ 500 (20 grupos de teste).
41. Interface: `src/components/CampoLimite.tsx` (escolha "Em reais (R$)" / "% da renda", converte o número ao trocar
    de modo, mostra a equivalência na outra unidade). Usado na alteração de limite (aba Orçamento — a confirmação
    mostra "de … para …" e avisa que o % acompanha a renda) e na criação de categoria. A lista mostra "(10%)" ao
    lado do limite. Conferido no navegador numa tela temporária (removida): R$ 400 → 10%; 12,5% → R$ 500; 150% → erro.
    Sugestões de ajuste continuam propondo valores em reais.

### Alerta de 80% no celular (pedido da equipe, 30/11/2026)
42. A equipe pediu notificação ao atingir 80% do limite. **Já existia** (RF011, `verificarAlertasLimite`), mas os
    logs do servidor mostraram que, no teste da equipe, o celular carregou o app **no meio de uma edição** minha
    (limite em %): `Falha ao sincronizar orçamento [ReferenceError: Property 'definicoesDeLimites' doesn't exist]`
    e depois erros de sintaxe temporários. Por isso a rotina do orçamento falhou e o alerta não foi enviado.
    O código atual não tem esses erros (tsc/lint/testes ok); basta recarregar o app.
43. Melhoria: notificações **imediatas** (alerta de limite 80%/100%, conta vencendo, risco financeiro) agora usam o
    canal do app de **importância alta** (`IMEDIATA` em `src/lib/notificacoes.ts`) em vez do canal padrão do Expo,
    para aparecerem como **banner** no Android e não só na bandeja.
44. Lição registrada: evitar que a equipe teste no celular enquanto há edição em andamento — avisar antes de
    pedir para recarregar.

### Alertas de limite podem se repetir no ciclo (pedido da equipe, 30/11/2026)
45. Pedido: permitir mais de um aviso de "perto"/"ultrapassado" por ciclo, para o caso de despesa lançada na
    categoria errada e depois corrigida. Decisões (perguntadas): o aviso volta a disparar **ao cruzar de novo** o
    limite depois de o gasto ter caído (não a cada despesa); **não** há aviso quando a correção faz a categoria
    voltar para dentro do limite.
46. Implementação: `transicoesDeAlerta` em `src/lib/orcamento.ts` (avisa só quando o estado sobe: ok→perto,
    ok→ultrapassado, perto→ultrapassado; descidas são silenciosas e "rearmam"). `verificarAlertasLimite` agora
    guarda o **último estado de cada categoria no ciclo** (`drfinanca:estados-limite`) em vez da lista de avisos
    já enviados. `sincronizarOrcamento` roda em fila para duas chamadas seguidas não duplicarem o aviso.
    Teste novo com o passo a passo (perto → ultrapassado → correção → ultrapassado de novo): 21 grupos ok.

### Acesso fora da rede local (túnel do Expo, 30/11/2026)
47. A equipe escolheu o **túnel do Expo** (em vez do APK) para outra pessoa usar o app fora da mesma rede Wi-Fi.
    Conta Expo já logada no computador (`npx.cmd expo whoami` → `miguelbress`). Servidor reiniciado com
    `npx.cmd expo start --tunnel --clear`. Endereço público respondeu 200 (manifesto do Expo Go e versão web).
    Limitações: o computador precisa ficar ligado com o servidor rodando; o endereço pode mudar ao reiniciar.
48. Nos logs do servidor anterior apareceu `Falha ao sincronizar orçamento [ReferenceError: Property
    'transicoesDeAlerta' doesn't exist]` — de novo o celular recarregou no meio da minha edição. O servidor foi
    reiniciado com cache limpo; o código atual está correto (tsc/lint/21 testes ok).

## Sessão 3 — 01/12/2026

49. Túnel reiniciado a pedido da equipe (`npx.cmd expo start --tunnel --clear`, aba "Expo túnel"); Supabase
    conferido ativo. Novo endereço público respondeu 200. O endereço muda a cada reinício.
50. **Proposta de ícone** (pedido da equipe): estetoscópio branco cujo auscultador é uma moeda dourada com linha de
    batimento ("saúde financeira"), sobre degradê do verde do app. Fonte editável `assets/icone/icone.svg`;
    `scripts/gerar-icones.mjs` gera todos os PNGs (icon 1024, foreground/background/monochrome 512, splash, favicon)
    com a biblioteca `sharp`, instalada só fora do projeto (não é dependência do app). Prévia em
    `assets/icone/previa-icone.png` (círculo, quadrado arredondado, monocromático e tela de abertura).
    **Ainda não aplicado**: os ícones do template em `assets/images/` continuam até a equipe aprovar.
51. **Ícone aplicado** (aprovado pela equipe): PNGs gerados em `assets/images/` (icon, android-icon-foreground/
    background/monochrome, splash-icon, favicon), substituindo os do template (recuperáveis pelo Git, que ainda
    os tem no índice). `app.json`: `ios.icon` → `icon.png` (antes apontava o ícone do template `assets/expo.icon`),
    fundo do ícone adaptável e da abertura `#0E7C66`, logo da abertura de 76 → 160 px. Conferido com
    `npx.cmd expo config`. O ícone só aparece no APK/build — no Expo Go aparece o ícone do próprio Expo Go.

## Sessão 4 — 02/12/2026

52. Avaliação pedida pela equipe: **modo claro/escuro** — viável sem tecnologia nova; custo = 185 usos da paleta
    fixa em 21 arquivos. Recomendação: adicionar. Aprovado. As duas decisões em aberto ficaram com a sugestão
    padrão (sem resposta explícita): **Automático (segue o celular) + opção de fixar Claro/Escuro no Perfil**, e a
    escolha **salva no aparelho** (AsyncStorage), não na conta.
53. Implementação:
    - `src/constants/theme.ts`: `CoresClaro` e `CoresEscuro` (mesmas chaves, tipo `Paleta`).
    - `src/lib/tema.tsx`: `ProvedorTema`, `useTema()` (preferência/esquema) e `useCores()` (paleta ativa).
    - Todos os componentes passaram a usar `const Cores = useCores()` em vez da paleta fixa — feito por um codemod
      com o compilador do TypeScript (47 componentes em 21 arquivos; nenhum uso fora de componente). Estilos
      compartilhados de `ui.tsx` viraram `useEstilos()` (um StyleSheet por tema).
    - Barra de status acompanha o tema; `app.json` → `userInterfaceStyle: "automatic"`.
    - Perfil: novo cartão **Aparência** (Automático / Claro / Escuro).
    - Cores fixas restantes são texto branco sobre os cartões verdes (ok nos dois temas).
54. Verificação: tsc, lint, 21 testes ok. Conferido no navegador numa tela temporária (removida) com os
    componentes principais (avisos, limites, transações, campos, botões, pizza) nos dois temas; troca imediata,
    preferência mantida após recarregar; tela de login real no escuro sem erros no console.
    Túnel reiniciado (o endereço mudou).
55. **E-mail de confirmação vinha com link**, e o link abria `localhost`: o Supabase confirma e redireciona para o
    "Site URL" (padrão `http://localhost:3000`, inexistente no celular). Recomendação aceita: **código de 6 dígitos**
    digitado no app (o app conduz o fluxo; sem página externa). O Supabase só deixa editar os modelos com
    **SMTP customizado** → aprovado **Gmail dedicado ao app** (Brevo e Resend avaliados; Resend exige domínio).
    Passo a passo em `docs/CONFIGURACAO_SUPABASE.md` §4 (SMTP, modelos "Confirm signup" e "Reset Password" com
    `{{ .Token }}`, OTP de 6 dígitos). Configuração no painel é feita pela equipe (senhas só com ela).
    Próximo: após a troca dos modelos, ajustar as telas para falar só em código.
56. Equipe configurou no painel do Supabase: **SMTP com Gmail dedicado** (remetente "Doutor Finança") e modelos
    "Confirm signup" e "Reset Password" com `{{ .Token }}` (código de 6 dígitos).
57. App ajustado para o fluxo **só com código**:
    - Nova tela `src/app/(auth)/confirmar-email.tsx`: código de 6 dígitos (só números, confirma sozinho ao
      completar), "Reenviar código" com espera de 60 s (mínimo do Supabase), dica de spam.
    - Cadastro leva direto para essa tela; removidos o texto "se trouxer um link" e o botão "Já confirmei pelo link".
    - Login: se o e-mail não foi confirmado, mostra "Confirmar com código", que envia um código novo e abre a tela
      (antes quem fechou o app sem confirmar ficava travado).
    - Recuperar senha: textos falam em 6 dígitos, campo só numérico, reenvio com espera de 60 s.
    - Verificado no navegador (tela de confirmação, contagem regressiva, filtro de dígitos) sem enviar código real;
      tsc, lint e 21 testes ok. Falta testar com um cadastro real no celular.
58. **Cadastro falhava com "Error sending verification email".** Registros de autenticação do Supabase (via MCP):
    o Gmail respondeu `535 5.7.8 Username and Password not accepted` (BadCredentials) nas tentativas de envio —
    usuário/senha do SMTP recusados. Causa provável: senha normal da conta em vez da **senha de app**, senha de app
    colada com espaços, usuário diferente do e-mail completo, ou verificação em duas etapas desligada.
    Correção é no painel (feita pela equipe). No app, a mensagem passou a ser traduzida
    ("Não foi possível enviar o e-mail com o código agora…").
59. SMTP corrigido pela equipe: registros mostram o cadastro de 21h09 (00:09 UTC) concluído e o e-mail enviado.
60. **Bug meu: o código chegou com 8 dígitos e "não funcionou".** O Supabase do projeto gera códigos de 8 dígitos
    ("Email OTP Length" no padrão); o app limitava o campo a 6 e confirmava sozinho ao 6º dígito — os registros
    mostram duas verificações recusadas (`otp_expired`) com 2 s de intervalo. Correção: confirmação e recuperação
    aceitam **6 a 10 dígitos** (faixa do Supabase), sem confirmação automática (botão Confirmar), textos falam em
    "código de verificação". Durante a edição, um script perdeu barras invertidas em duas expressões regulares
    (`\d`, `\D`) — encontradas por busca e corrigidas antes de concluir. Verificado no navegador: 8 dígitos
    aceitos inteiros, botão liberado, nenhuma verificação automática. tsc/lint/21 testes ok.
61. **Avisos recolhíveis** (pedido da equipe: os avisos poluíam a tela). O componente `Aviso`
    (`src/components/ui.tsx`) agora, quando tem título e conteúdo, aparece **só com o título** e uma seta; ao
    tocar, expande para baixo (animação curta) com o texto e os botões, e recolhe ao tocar de novo. Vale para
    todos os avisos com título: sugestões do Orçamento (limite ultrapassado, categorias sem limite, dinheiro
    sem finalidade, limites maiores que a renda), dicas do Início (saldo inicial, mês no azul, contas vencidas
    etc.), categorias sugeridas, duplicatas da importação, "Como exportar o extrato".
    - Ficam **sempre abertos** (`fixo`): aviso de exclusão definitiva da conta, "Confirme seu e-mail" e
      "E-mail ainda não confirmado" no login — são instruções essenciais ao fluxo.
    - Avisos **sem título** (mensagens de erro de formulário, notas curtas) continuam visíveis por inteiro:
      esconder um erro atrapalharia.
    - Notas longas sem título ganharam título para também recolher: Contas ("Pendente até o fim do mês: R$ …"),
      Relatórios ("Resumo automático do ciclo"), Fonte de renda ("Esta é a sua renda principal").
    - Só o cabeçalho é a área de toque; o corpo fica fora dele para os botões do aviso não ficarem dentro de
      outro botão (o navegador acusou isso na primeira versão).
    - Verificado no navegador numa tela temporária (removida): recolhido por padrão, expande, botão interno
      funciona sem recolher, recolhe de novo, erro sem título sempre visível, aviso fixo aberto. tsc/lint/21 testes ok.
    - Decisões tomadas por mim (sem pergunta, por serem o padrão razoável): avisos começam sempre recolhidos
      a cada abertura da tela (o estado não é salvo); erros sem título não recolhem.
62. Equipe conferiu no celular: avisos recolhíveis funcionando ("Está corrigido").
63. **Primeiros commits e envio ao GitHub** (pedido da equipe). Repositório `MiguelBre/DrFinanca` (já existia,
    vazio, **público**). Antes do envio: conferido que nenhuma senha/chave vai junto — `.env.local` fica de fora
    pelo `.gitignore`; o Gmail citado em `docs/CONFIGURACAO_SUPABASE.md` é só exemplo; a ref do projeto Supabase
    aparece na documentação, o que é aceitável (a URL já vai dentro do app e os dados são protegidos por RLS).
    - Ramo `master` renomeado para `main` (padrão do GitHub).
    - Identidade do Git definida **só neste repositório**: `MiguelBre` com o e-mail anônimo do GitHub
      (`…+MiguelBre@users.noreply.github.com`), pois não havia nenhuma configurada.
    - 4 commits por assunto: configuração do projeto; banco (Supabase); app; documentação. Enviado com
      `git push -u origin main`.
64. Equipe perguntou se os arquivos do Claude (CLAUDE.md, .claude/) são necessários: não para o app, só para
    orientar o assistente. Decisão: **removê-los apenas ao finalizar o projeto** (anotado em CONTEXTO.md,
    próximos passos, item 6).
65. **Glossário educativo** (pedido da equipe: o app também é educacional). Respostas: "?" em **rótulos e
    títulos** (primeira vez que o termo aparece em cada tela; não no meio de frases nem em cada linha de lista);
    descrição num **cartão pequeno** no centro (fecha ao tocar fora ou em "Entendi"); lista de termos proposta
    aprovada, textos escritos por mim para a equipe revisar.
    - `src/lib/glossario.ts`: 31 termos (descrição curta + exemplo quando ajuda) — único lugar para revisar textos.
    - `src/components/ui.tsx`: componente `Ajuda` (ícone `help-circle-outline` com opacidade 0,4) e prop
      `termo` em `Titulo`, `Subtitulo`, `Rotulo`, `Campo`, `LinhaSwitch` e `Aviso`.
    - Onde aparece: Início (saldo atual, receitas, despesas, resultado, projeção, saldo previsto, dicas de risco,
      saldo inicial, fonte de renda e mês no azul); Orçamento (orçamento, ciclo, renda do ciclo, não atribuído,
      sobra, renda extra, limites, sugestões); linha das categorias Investimento e Emergência; Transações e
      Relatórios (receitas, despesas, resultado); Contas a pagar; vencimento (conta, recorrência, financiamento);
      Financiamento (valor financiado, taxa de juros, parcela, sistema de amortização, Price, SAC); Perfil (saldo
      inicial, saldo, fontes de renda, despesas recorrentes); Fonte de renda (valor líquido, renda principal);
      Importar (extrato); campo de limite; relatório do ciclo.
    - No navegador o "?" não usa o papel de "botão" (viraria um botão dentro do botão do aviso); no celular usa.
    - Verificado no navegador numa tela temporária (removida): ícones discretos, cartão abre, toque dentro não
      fecha, fecha por fora e por "Entendi", o "?" no título de um aviso abre o cartão sem expandir o aviso.
      tsc, lint e 21 testes ok.
66. **APK pelo EAS Build** (pedido da equipe: versão instalável + passo a passo). Tecnologia já recomendada
    antes (EAS Build, nuvem da Expo, plano gratuito); a equipe agora pediu o APK.
    - `app.json`: `android.package` = `com.doutorfinanca.app` (identificador do app no Android, **não muda mais**
      depois de distribuído), `android.versionCode` 1, plugin `expo-notifications` com ícone monocromático e cor
      do app (ícone pequeno das notificações), `owner` e `extra.eas.projectId` (gravados pelo `eas init`; o
      `eas init` também gravou `extra.router.asyncRoutes`, que removi por não ser necessário).
    - `eas.json`: perfil `preview` (distribuição interna, `buildType: apk`, ambiente `preview`) e `production`.
    - Projeto criado no EAS: `@miguelbress/doutor-financa`. Variáveis `EXPO_PUBLIC_SUPABASE_URL` e
      `EXPO_PUBLIC_SUPABASE_ANON_KEY` cadastradas no EAS (preview e production, texto simples — a anon key é
      pública por natureza), porque o `.env.local` não vai para a nuvem.
    - Chave de assinatura (keystore) criada e guardada pelo EAS.
    - `expo-doctor`: 9 pacotes com atualização de correção dentro do SDK 58 (ex.: expo 58.0.25 → 58.1.1).
      Não atualizei agora para não reiniciar o servidor do túnel durante o teste da equipe; fica como pendência.
    - Passo a passo de instalação em `docs/INSTALAR_APK.md`.
    - Build `9519885d-ddc6-453e-847b-197c0332d9f9` concluído (03/12/2026): APK gerado e link entregue à equipe.
      Ainda não instalado/testado em celular. O link não foi colocado na documentação (repositório público).
67. **Conta recorrente no cadastro + contas a vencer no limite** (pedido da equipe, 03/12/2026).
    - **Diagnóstico** de "a projeção não leva em conta a recorrente": no banco, o YouTube Premium (R$ 53,90, Lazer,
      dia 10) estava com **término antes do início** (início 03/12/2026, término 10/01/2026) — o formulário aceitava
      isso, então a despesa nunca caía em mês nenhum. A lógica da projeção estava certa. Quando fui corrigir
      (a equipe escolheu "tirar o término"), o registro já tinha sido editado no app (início 10/01/2026, término
      10/05/2027, válido) e as contas de 10/12 e 10/01 já existiam — não alterei nada no banco.
    - Respostas da equipe: contas a vencer **reservadas no limite desde o início do ciclo**, alertas consideram
      gasto + a vencer; recorrência **sem fim, com término opcional**.
    - `conta.tsx`: ao cadastrar, opção **"Conta recorrente"** (com "?" do glossário) e campo **"Repetir até
      (opcional)"**; salva como despesa recorrente (dia = dia do vencimento, início = vencimento) e
      `sincronizarContas` gera as contas do mês e do próximo. Ao editar uma conta, a opção não aparece.
    - `recorrencia.tsx` e `conta.tsx`: término antes do início/primeiro vencimento é recusado.
    - `orcamento.ts`: `a_vencer_centavos` por categoria e no total; saldo = limite − gasto − a vencer; estado
      (perto/ultrapassado) usa gasto + a vencer. Vale para **todas** as contas pendentes da categoria que vencem
      até o fim do ciclo (recorrentes, avulsas, parcelas; no ciclo atual, também as atrasadas) — mesma regra para
      todas, para o limite ficar coerente. Ciclos encerrados (relatório) usam só o gasto.
    - Textos: "X: contas a vencer passam do limite" quando o estouro vem só das contas a vencer; "Gasto de R$ … +
      R$ … a vencer"; ajuste sugerido = gasto + a vencer; notificações de 80%/estouro com o mesmo texto.
    - Tela: barra do limite em dois tons (gasto cheio, a vencer claro), "· R$ 53,90 a vencer", "Vai ultrapassar";
      cartão do ciclo mostra o total reservado. Novo termo no glossário: **A vencer** (32 termos).
    - Teste novo (22 grupos): exemplo do YouTube em Lazer. Verificado no navegador numa tela temporária
      (removida): barra em dois tons, opção e campo aparecem, data de fim anterior recusada. tsc e lint ok.
    - Falta: testar no celular; gerar APK novo para quem instalou o anterior.
68. **APK novo (versão 1.0.1, versionCode 2)** com glossário, avisos recolhíveis, conta recorrente e contas a
    vencer no limite. Build `45db3b79-4659-442b-9dba-58806c016413` concluído; mesma chave de assinatura do
    anterior (instala por cima). Link entregue à equipe; ainda não instalado/testado em celular.
69. **Commits locais (03/12/2026)** das mudanças desde `4c46c56`, separados por assunto: glossário + avisos
    recolhíveis; conta recorrente + contas a vencer no limite; build do APK (EAS); documentação. Antes: tsc, lint
    e 22 grupos de teste ok. **Não enviado ao GitHub** (push combinado para depois do teste da equipe).
70. **Envio ao GitHub (03/12/2026)**, a pedido da equipe: commits `e675d80`..`dea7291` enviados para
    `origin/main` (MiguelBre/DrFinanca). O link do APK não está no repositório (repo público).
71. **Remoção dos arquivos do Claude (04/12/2026)**, a pedido da equipe ("já finalizamos"): `CLAUDE.md` e a pasta
    `.claude/` (só `settings.json`, com o plugin do Expo) removidos do computador e do GitHub. `AGENTS.md` mantido
    (veio do template do Expo). Os arquivos continuam no histórico de commits antigos.
72. **Histórico reescrito (04/12/2026)**, a pedido da equipe, para tirar o Claude da lista de contribuintes do
    GitHub: removida a linha "Co-Authored-By: Claude" das mensagens dos 11 commits (`git filter-branch
    --msg-filter`) e enviado com `git push --force-with-lease`. Código, autor e datas iguais; mudaram os códigos dos
    commits. Correspondência: 6dbd1dc→0535839, f5a302d→d2b719e, 7983023→5a76df7, 22e62b5→697202c,
    4c46c56→255683c, e675d80→34d72e0, d0366aa→f2a9b42, 030894a→61617af, dea7291→a25a9e5, 176033f→9ed22f1,
    022401d→ba119be. Quem tiver cópia antiga: `git fetch` e `git reset --hard origin/main` antes de enviar algo.
    Novos commits deste projeto não levam mais essa linha.
