# Granulometria de Moagem — App offline (PWA + Firebase)

App de registro de granulometria que **funciona offline** (os dados ficam no
aparelho quando não há internet) e **sincroniza sozinho ao reconectar**.
Todos com o link e a senha veem os mesmos dados, em tempo real.

```
granulometria-pwa/
├── index.html            ← interface
├── app.js                ← lógica (login, Firestore offline, cálculos)
├── firebase-config.js    ← VOCÊ preenche com os dados do seu Firebase
├── manifest.webmanifest  ← deixa o app "instalável"
├── sw.js                 ← service worker (abre offline)
├── icon.svg              ← ícone
├── firestore.rules       ← regras de segurança (colar no Firebase)
└── SETUP.md              ← este guia
```

---

## Passo 1 — Criar o projeto no Firebase (grátis)

1. Acesse https://console.firebase.google.com e clique em **"Adicionar projeto"**.
2. Dê um nome (ex.: `granulometria-borborema`) e conclua. Pode pular o Google Analytics.

## Passo 2 — Criar o banco (Firestore)

1. No menu lateral: **Build > Firestore Database > Criar banco de dados**.
2. Escolha a região (ex.: `southamerica-east1` — São Paulo).
3. Comece em **modo produção** (vamos colar as regras certas no passo 5).

## Passo 3 — Ativar o login (Authentication)

1. Menu lateral: **Build > Authentication > Começar**.
2. Em **Sign-in method**, ative **E-mail/senha**.
3. Aba **Users > Adicionar usuário**. Crie a conta compartilhada da equipe,
   ex.: `equipe@borborema.com` + uma senha forte. **Essa é a senha que a
   equipe vai usar para entrar no app.**

## Passo 4 — Registrar o app Web e pegar a configuração

1. Em **Configurações do projeto** (engrenagem) > aba **Geral**.
2. Em "Seus aplicativos", clique no ícone **`</>`** (Web), dê um apelido e registre.
3. Copie o objeto `firebaseConfig` que aparece e **cole em `firebase-config.js`**,
   substituindo os `COLE_AQUI`.
   > Estes valores são públicos por natureza no Firebase Web — não são segredos.
   > A proteção vem do login + regras (passo 5).

## Passo 5 — Colar as regras de segurança

1. **Firestore Database > Regras**.
2. Apague o conteúdo e cole o que está em `firestore.rules`. **Publicar**.
   - Isso garante: **sem login, ninguém lê nem grava nada**.

## Passo 6 — Publicar no GitHub Pages (link público)

> Mesma conta/repositório de antes: `Gabriel2840/granulometria-app`.

Opção simples (pela web do GitHub):
1. Suba a pasta `granulometria-pwa/` para o repositório.
2. No GitHub: **Settings > Pages**.
3. Em "Build and deployment", **Source = Deploy from a branch**, escolha a
   branch (`main`) e a pasta. Salve.
4. Em poucos minutos o link aparece, algo como:
   `https://gabriel2840.github.io/granulometria-app/granulometria-pwa/`

Pelo terminal (se preferir):
```bash
git add granulometria-pwa
git commit -m "App PWA de granulometria (offline + Firebase)"
git push
```

## Passo 7 — Autorizar o domínio no Firebase

1. **Authentication > Settings > Authorized domains > Add domain**.
2. Adicione `gabriel2840.github.io` (o domínio do seu GitHub Pages).
   Sem isso o login é bloqueado no site publicado.

---

## Como usar

- Abra o link, **faça login** com a conta da equipe.
- No celular/tablet, use **"Adicionar à tela inicial"** para instalar como app.
- A **barra de status** no topo mostra:
  - 🟢 **Conectado e sincronizado**
  - 🟠 **Sem conexão** — pode digitar normalmente; salva no aparelho.
  - 🔴/laranja **enviando pendentes** — ao voltar a internet, sobe sozinho.
- Ensaios ainda não enviados aparecem com a etiqueta **"aguardando envio"**.

## Testando o offline

1. Entre uma vez **com internet** (o primeiro login exige conexão).
2. Ative o modo avião / desligue o Wi-Fi.
3. Cadastre um ensaio → ele aparece na lista com "aguardando envio".
4. Religue a internet → em segundos a etiqueta some e o dado sincroniza
   para todos os outros aparelhos.

---

## ⚠️ Observações de segurança / compliance (Aura)

- **Login obrigatório protege os dados**, mas é uma **conta compartilhada** —
  não há rastro de qual pessoa específica fez cada lançamento (registra apenas
  o e-mail da conta comum). Se precisar de auditoria individual, dá para evoluir
  para um login por pessoa depois.
- Esses são **dados operacionais da planta**. Antes de divulgar o link
  amplamente, confirme com a área responsável a classificação dessa informação.
- Para um ícone de instalação mais "redondinho" em todos os aparelhos, você
  pode depois trocar o `icon.svg` por PNGs de 192px e 512px.
