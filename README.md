# Doutor Finança

Aplicativo de acompanhamento financeiro pessoal: o usuário registra salário, contas a pagar, financiamentos e
gastos, e o app avisa vencimentos, projeta os próximos meses, alerta risco de endividamento e gera relatórios.

TG — Miguel Antonio Medeiros Bressan e Raul Ribeiro dos Reis.

## Rodando
1. Configure o Supabase seguindo [docs/CONFIGURACAO_SUPABASE.md](docs/CONFIGURACAO_SUPABASE.md).
2. Instale e inicie:
   ```bash
   npm install
   npx expo start
   ```
3. Abra o **Expo Go** no celular e escaneie o QR code.

## Documentação
- [docs/REQUISITOS.md](docs/REQUISITOS.md) — requisitos funcionais, regras de negócio, não funcionais e decisões.
- [CONTEXTO.md](CONTEXTO.md) — arquitetura e estado atual.
- [LOG.md](LOG.md) — histórico de ações.

## Tecnologias
Expo SDK 58 · React Native · TypeScript · Expo Router · Supabase (PostgreSQL + Auth) · expo-notifications.
