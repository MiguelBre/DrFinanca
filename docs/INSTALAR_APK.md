# Instalar o Doutor Finança no Android (APK)

O APK é o app "de verdade", instalado no celular como qualquer outro: tem o ícone próprio, abre sem o
Expo Go e **funciona com o computador desligado** (ele conversa direto com o Supabase pela internet).

> **Só Android.** iPhone não instala APK. No iPhone, continue usando o Expo Go (servidor em túnel). Um app
> instalável no iPhone exige conta paga de desenvolvedor Apple (US$ 99/ano).

## 1. Baixar

1. No **celular Android**, abra o link do APK (enviado pela equipe) no navegador, ou aponte a câmera para o
   QR code da página do build no expo.dev.
2. Toque em **Install** / **Baixar**. O arquivo tem por volta de 60–90 MB, então prefira o Wi-Fi.
3. Se o navegador avisar que "este tipo de arquivo pode ser perigoso", toque em **Baixar mesmo assim**:
   o aviso aparece para qualquer APK baixado fora da Play Store.

## 2. Instalar

1. Quando o download terminar, toque na notificação ou abra o arquivo em **Arquivos → Downloads**.
2. Na primeira vez, o Android pede permissão para **instalar apps desconhecidos** a partir do navegador
   (ou do app Arquivos): toque em **Configurações**, ative **Permitir desta fonte** e volte.
3. Toque em **Instalar**.
4. Se aparecer o **Google Play Protect** ("App não verificado" / "app desconhecido"), toque em
   **Mais detalhes → Instalar mesmo assim**. Isso acontece porque o app não está na Play Store.
5. Depois de instalado, você pode desativar de novo a permissão do passo 2, por segurança.

## 3. Primeiro uso

1. Abra o **Doutor Finança** pelo ícone na tela inicial.
2. Entre com a mesma conta que você já usa no Expo Go: os dados ficam na nuvem, então aparecem iguais.
3. Quando o app pedir, **permita as notificações**: são elas que avisam vencimentos, limites perto do fim
   e o resumo na véspera do pagamento.
4. Em alguns celulares (Xiaomi, Samsung, Motorola), desative a **economia de bateria** para o app, para os
   avisos chegarem na hora: *Configurações → Apps → Doutor Finança → Bateria → Sem restrições*.

O Expo Go pode continuar instalado; os dois não interferem um no outro.

## 4. Atualizar para uma versão nova

Cada mudança no app gera um APK novo. Basta baixar o novo link e **instalar por cima**: o Android mantém o
app e você continua logado. Não é preciso desinstalar (se desinstalar, é só entrar de novo; nada se perde,
os dados estão na nuvem).

## 5. Se algo der errado

| Problema | O que fazer |
|---|---|
| "App não instalado" | Libere espaço no celular e tente de novo. Se já havia uma versão instalada de outra origem, desinstale-a primeiro. |
| Não acho o botão de permitir fonte | *Configurações → Apps → (navegador) → Instalar apps desconhecidos*. |
| App abre mas não entra / "Sem conexão" | Verifique a internet. Se for no projeto inteiro, o Supabase gratuito pode ter **pausado** por 7 dias sem uso: alguém da equipe precisa reativar no painel. |
| Notificações não chegam | Confira a permissão de notificações e a economia de bateria (passo 3). |
| O link não abre mais | Links de build podem expirar depois de um tempo: peça um APK novo. |

---

## Para a equipe: gerar um APK novo

Configuração feita em 02/12/2026 (ver LOG.md): projeto `@miguelbress/doutor-financa` no EAS, perfil
`preview` em `eas.json` (gera `.apk`), variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`
cadastradas no EAS (ambientes *preview* e *production*), porque o `.env.local` não vai para a nuvem.

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

- O build roda na nuvem da Expo (plano gratuito, com fila). No fim, aparece o link e o QR code do APK; os
  builds ficam listados em https://expo.dev/accounts/miguelbress/projects/doutor-financa/builds
- A **chave de assinatura** (keystore) foi criada e é guardada pelo EAS. Ela precisa ser sempre a mesma para
  que o APK novo instale por cima do antigo: não apague as credenciais do projeto no expo.dev.
- Se mudar a URL ou a chave do Supabase, atualize também no EAS:
  `npx.cmd eas-cli@latest env:set --name <NOME> --value <valor> --environment preview --environment production --force` (ou pelo painel em expo.dev → projeto → Environment variables).
- Antes de distribuir uma versão nova, aumente `expo.android.versionCode` no `app.json` (1, 2, 3…) e,
  se quiser, `expo.version` (ex.: 1.0.1).
