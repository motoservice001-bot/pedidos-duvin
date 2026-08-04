# Pré-visualização antes de imprimir

Hoje ao clicar nos ícones de etiqueta ou relatório a página abre e dispara a impressão automaticamente. A mudança transforma essas páginas em uma prévia visual, com a impressão apenas sob comando.

## Comportamento novo

- Ao abrir etiqueta ou relatório, a página mostra a prévia do documento em tela, sem abrir o diálogo de impressão.
- Barra superior (não impressa) com:
  - Botão "Imprimir" (dispara a impressão / salvar em PDF)
  - Botão "Voltar ao pedido"
- A prévia da etiqueta é exibida em um cartão com as proporções 10x15 cm; o relatório em folha A4 centralizada, ambos com sombra e fundo cinza para simular papel.
- O nome do arquivo continua com o número do pedido (título do documento definido igual hoje).
- Quem quiser o comportamento antigo pode adicionar `?print=1` à URL para imprimir automaticamente ao abrir.

## Detalhes técnicos

- `src/routes/admin.pedido.$orderId.etiqueta.tsx` e `...relatorio.tsx`: remover o `setTimeout(() => window.print())` automático; disparar apenas se o novo parâmetro de busca opcional `print` for `1`.
- Adicionar `print: z.coerce.number().optional()` (ou string opcional) ao schema de `validateSearch` das duas rotas.
- Envolver o conteúdo em um wrapper de prévia (`bg-muted p-6 print:bg-white print:p-0`) e manter `print:` para esconder a barra de ações.
- `src/routes/admin.tsx` e `src/routes/admin.pedido.$orderId.tsx`: manter os links atuais (agora abrem a prévia); ajustar os títulos/tooltips para "Ver etiqueta" e "Ver relatório".
