# Contexto do projeto — leia isto para continuar em outra sessão

## O que é
**Doutor Finança** — app de celular de controle financeiro pessoal (TG da Fatec, matéria TG1_1S26, equipe Miguel
Antonio Medeiros Bressan e Raul Ribeiro dos Reis). O usuário registra receitas, despesas, contas a pagar,
financiamentos e despesas recorrentes; o app avisa vencimentos, projeta os próximos meses, alerta risco de
endividamento, sugere ações (regras fixas) e gera relatórios com gráfico de pizza por categoria.

**Desde 30/11/2026 o objetivo principal é a orientação orçamentária:** limite por categoria no ciclo de
pagamento (do recebimento da renda principal até a véspera do próximo), alertas a 80% e 100%, resumo na véspera
do pagamento com sobra e dinheiro não atribuído, e sugestões com botão de ação. Regras em `src/lib/orcamento.ts`
e RF009–RF013 / RN007–RN012 em `docs/REQUISITOS.md`.

- Requisitos consolidados e **todas as decisões da equipe**: [`docs/REQUISITOS.md`](docs/REQUISITOS.md)
- Histórico de ações: [`LOG.md`](LOG.md)
- Configuração do backend: [`docs/CONFIGURACAO_SUPABASE.md`](docs/CONFIGURACAO_SUPABASE.md)

## Prazos
- Protótipo: 16/11/2026 (feito nesta data).
- Sistema funcionando e instalável via **Expo Go**: até o fim da semana de 16/11/2026.

## Stack
- **Expo SDK 58** (React Native 0.88, React 19.3, React Compiler ligado), **TypeScript**, **Expo Router**
  (rotas em `src/app/`, alias `@/` → `src/`).
- **Supabase** (PostgreSQL + Auth + RLS). Sem servidor próprio. Chaves em `.env.local` (não versionado).
- Notificações **locais** (`expo-notifications`) — o Expo Go não faz push remoto no Android.
- Sem libs de UI de terceiros: componentes em `src/components/ui.tsx`; gráfico de pizza em SVG próprio.
- ⚠️ `AGENTS.md`: o Expo muda a cada SDK — confira a API na versão instalada (`node_modules/<pkg>/build/*.d.ts`
  ou docs versionadas) antes de usar algo de memória.

## Estrutura
```
supabase/schema.sql            banco (idempotente) — rodar no SQL Editor do Supabase
src/app/_layout.tsx            raiz: ProvedorAuth + Stack.Protected (logado → (app), deslogado → (auth))
src/app/(auth)/                entrar, cadastro, recuperar-senha (código por e-mail)
src/app/(app)/_layout.tsx      pede permissão de notificação e roda sincronizarTudo() ao abrir
src/app/(app)/(abas)/          index (Início), orcamento, transacoes, contas, relatorios, perfil
src/app/(app)/*.tsx            formulários: transacao, conta, financiamento, fonte-renda, recorrencia,
                               importar, relatorio/[id], excluir-conta, categorias, categoria
src/lib/                       regras e dados (ver abaixo)
testes/logica.test.mts         testes da lógica pura (npm test)
```

### Módulos de `src/lib/`
| Arquivo | Papel |
|---|---|
| `dinheiro.ts` | centavos ↔ texto, máscara de valor (`R$ 1.234,56`) |
| `datas.ts` | ISO `yyyy-MM-dd`, máscara dd/mm/aaaa, períodos (semana começa no domingo) |
| `categorias.ts` | categorias fixas (iguais ao domínio `categoria_t` do SQL) + palavras-chave de sugestão |
| `financiamento.ts` | Price/SAC, conversão de taxa anual → mensal |
| `importacao.ts` | parser OFX e CSV, detecção de colunas, marcação de duplicatas |
| `projecao.ts` | projeção 6 meses (opção b) + risco (RN005) + saldo atual |
| `relatorios.ts` | agregação por categoria, RN001/RN006, relatório mensal agendado |
| `notificacoes.ts` | avisos 7d/1d às 9h, aviso imediato, alerta de risco |
| `dicas.ts` | sugestões por regras fixas (tela Início) |
| `orcamento.ts` | **orçamento (lógica pura)**: ciclo, renda do ciclo, não atribuído, sobra, estados 80%/100%, sugestões, resumo da véspera |
| `orcamentoServico.ts` | carrega o orçamento, alertas de limite, reagenda o resumo da véspera, salva o relatório do ciclo |
| `categoriasContexto.tsx` | carrega as categorias próprias do usuário (registradas em `categorias.ts`) |
| `db.ts` | todas as chamadas ao Supabase; materializa recorrências em contas |
| `sincronizar.ts` | materializa recorrências + reagenda avisos + relatório agendado |

## Regras importantes de implementação
- Valor **sempre > 0** em centavos; o **tipo** (receita/despesa) define o sinal.
- Conta a pagar só vira transação ao ser **paga** (RPC `pagar_conta`); excluir a transação volta a conta para pendente (gatilho).
- Regime de **caixa**: a transação entra no mês do pagamento.
- Recorrências viram contas pendentes para o mês atual e o seguinte (`MESES_MATERIALIZADOS = 2`, em `db.ts` e `projecao.ts` — manter iguais); depois disso entram só na projeção.
- Relatório agendado é gerado **ao abrir o app** a partir do dia 1º (não há servidor/cron). Alternativa futura: `pg_cron` no Supabase.
- iOS limita 64 notificações agendadas → o app agenda as 60 mais próximas e reagenda a cada sincronização.
- Toda mudança em contas/recorrências/financiamentos deve chamar `sincronizarContas()`.
- Toda mudança em transações, limites, categorias ou renda deve chamar `sincronizarOrcamento()` (alertas + resumo da véspera).
- O resumo da véspera é notificação **local**: o texto é calculado ao agendar, por isso é reagendado a cada mudança.
- Limite = centavos **ou** `{ percentual }` da renda principal (`limites.percentual`); sempre resolver com `resolverLimite` — o % acompanha a renda.
- **Cores:** nunca importar a paleta direto; usar `const Cores = useCores()` (src/lib/tema.tsx). Paletas em `src/constants/theme.ts` (`CoresClaro`/`CoresEscuro`).
- Categorias: padrão = ids de texto fixos (iguais a `categorias_padrao()` no banco); próprias = uuid. Gatilho no banco valida.

## Como rodar
```bash
npm install
cp .env.example .env.local   # preencher URL e anon key do Supabase
npx.cmd expo start               # escanear QR no Expo Go (mesma rede Wi-Fi)
npx.cmd expo start --tunnel      # qualquer rede (conta Expo logada: miguelbress); PC precisa ficar ligado
npm test                     # testes de lógica
npx tsc --noEmit && npx expo lint
```

## Supabase
- Projeto: **"MiguelBre's Project"**, ref `wwfazuqicaafvyvhgzca`, região us-east-2.
- Conector MCP do Supabase disponível na sessão (aplicar migrations, rodar SQL, advisors).
- Migrations aplicadas: `schema_inicial_doutor_financa`, `ajustes_seguranca_desempenho`, `orcamento_categorias_limites`, `limite_percentual`
  (o `supabase/schema.sql` local reflete todas; a 003 também está em `supabase/migrations/`).
- Plano gratuito **pausa após 7 dias sem uso** — reative pelo painel ou via MCP (`restore_project`). Ao mudar o banco: crie nova migration via MCP **e** atualize `schema.sql`.
- `.env.local` já preenchido (URL + chave publishable).

## Estado atual (sessão 4 — 02/12/2026)
- ✅ Orientação orçamentária implementada (banco + app), incluindo limite em R$ ou % da renda principal e alertas
  que rearmam após correção; tipos/lint ok, 21 testes ok.
- ✅ Ícone próprio aplicado (só aparece em APK/build).
- ✅ Modo claro/escuro (automático + escolha no Perfil, salva no aparelho) — sessão 4.
- ✅ Avisos recolhíveis: só o título, expandem ao toque (texto + botões); erros e instruções essenciais ficam abertos — sessão 4.
- ✅ Glossário educativo: "?" discreto nos termos financeiros (rótulos/títulos) abre um cartão com a explicação; textos em src/lib/glossario.ts (a equipe deve revisar) — sessão 4.
- ✅ Conta recorrente direto no cadastro de conta; contas a vencer no ciclo reservadas no limite da categoria (alertas usam gasto + a vencer) — 03/12.
- ✅ Confirmação de e-mail e recuperação de senha por código (6 a 10 dígitos) com SMTP Gmail próprio.
- ✅ Acesso fora da rede local pelo túnel (`npx.cmd expo start --tunnel`, conta Expo `miguelbress`); o endereço muda a cada reinício.
- ⏳ Testar no celular o fluxo logado do orçamento e as notificações.
- ✅ APK via EAS Build (perfil preview, projeto @miguelbress/doutor-financa); passo a passo em docs/INSTALAR_APK.md. ⏳ Testar a instalação no celular; ⏳ atualizar 9 pacotes do SDK 58 (expo-doctor) — exige reiniciar o túnel.
- ✅ Código no GitHub: `MiguelBre/DrFinanca` (público), ramo `main`. Faça commit e `git push` a cada sessão.
- ✅ Projeto finalizado pela equipe (04/12/2026): CLAUDE.md e .claude/ removidos (computador e GitHub); AGENTS.md mantido.

## Estado ao fim da sessão 1
- ✅ Código completo do MVP 1, tipos/lint ok, 13 testes de lógica ok, bundle Android compila.
- ✅ Banco criado no Supabase e `.env.local` configurado.
- ⏳ Falta no painel do Supabase: desligar "Confirm email" e ajustar template "Reset Password" (`{{ .Token }}`).
- ⏳ Falta testar no celular via Expo Go.
- ⏳ Nenhum commit feito ainda.

## Próximos passos sugeridos
1. Testar todos os fluxos no Expo Go contra o Supabase real; ajustar o que aparecer.
2. Confirmar com a equipe as pendências 1a/1b (amortização e taxa) — hoje: ambos selecionáveis.
3. ~~Ícone e splash próprios~~ — feito (01/12): fonte em `assets/icone/icone.svg`, regenerar com `scripts/gerar-icones.mjs` (precisa de `sharp`, fora do projeto).
4. MVP 2: investimentos (patrimônio, rendimento no lucro — respostas 13–15).
5. Opcional: relatório agendado no servidor com `pg_cron`; SMTP próprio para e-mails.
6. ~~Remover CLAUDE.md e a pasta .claude/~~ — feito (04/12/2026), do computador e do GitHub; AGENTS.md mantido (veio do template do Expo).
