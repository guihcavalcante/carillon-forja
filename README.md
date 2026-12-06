# CARILLON — A Forja dos Sinos

Jogo indie de ação rítmica e digitação tátil (*touch typing*) com áudio procedural, 6 Atos progressivos, suporte real a layouts físicos (`US-ANSI`, `PT-BR ABNT2`, `ISO-UK` e `US-Dvorak`) e Ranking Global via Firebase Firestore.

## Publicar no GitHub Pages

O projeto já está configurado com caminhos relativos (`base: './'`), geração automática de `.nojekyll` e `404.html` no build e pipeline pronto em `.github/workflows/deploy-pages.yml`.

1. Envie o repositório para o GitHub na branch `main` (ou `master`).
2. No GitHub, abra **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. Aguarde o workflow **Deploy CARILLON to GitHub Pages** finalizar (ou dispare manualmente na aba **Actions**).

### Ativar o Login com Google no Ranking Global

Para permitir que jogadores publiquem recordes com conta Google no endereço do GitHub Pages:

1. Acesse o [Firebase Console](https://console.firebase.google.com/) do projeto configurado em `firebase-applet-config.json`.
2. Vá em **Authentication → Settings → Authorized domains**.
3. Clique em **Add domain** e adicione `<seu-usuario>.github.io` (ou seu domínio customizado).

## Rodar localmente

```bash
npm install
npm run dev
```

Para gerar o pacote estático de produção:

```bash
npm run build
npm run preview
```
