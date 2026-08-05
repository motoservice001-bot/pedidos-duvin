# Foto de fundo na home (estilo Pontello Du Vin)

A tela inicial hoje é apenas texto sobre fundo branco. A mudança coloca uma imagem de fundo com a identidade da loja: vinhos, adega, tons escuros e detalhes dourados.

## O que muda

- Gerar uma imagem em alta resolução (1920x1080) no clima do site: garrafas de vinho tinto em adega escura, luz quente lateral, madeira e vidro, sem texto nem logos.
- A imagem cobre toda a área da div inicial (`cover`, centralizada), com um véu escuro por cima para o texto continuar legível.
- Título "Pedidos DuVin", descrição e botão "Abrir painel de pedidos" passam a usar tons claros/dourados sobre o fundo escuro.
- O botão ganha destaque dourado com hover suave.
- Sem mudança de layout, rotas ou lógica: apenas a apresentação da home.

## Detalhes técnicos

- Imagem gerada em `src/assets/hero-adega.jpg`, importada como ES module em `src/routes/index.tsx`.
- Div externa recebe `bg-cover bg-center` via `style={{ backgroundImage: url(hero) }}` mais uma camada `absolute inset-0 bg-black/60` para contraste.
- Cores do texto e do botão via tokens do design system (nada de `text-white` fixo); se necessário, adicionar tokens de dourado (`--gold`) em `src/styles.css` e registrá-los em `@theme inline`.
- Acrescentar `head()` na rota `/` com título e descrição próprios (hoje ausentes).
