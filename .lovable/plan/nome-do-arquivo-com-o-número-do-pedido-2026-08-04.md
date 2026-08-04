# Nome do arquivo com o número do pedido

Ao imprimir/salvar como PDF, o navegador usa o título da página como nome de arquivo sugerido. Hoje os títulos são fixos ("Relatório do Pedido" e "Etiqueta de Envio"), então o número do pedido não aparece.

## Mudanças

1. `src/routes/admin.pedido.$orderId.relatorio.tsx`
   - Após o pedido carregar, definir `document.title = "Pedido-<numero>-relatorio"` antes de chamar `window.print()`.
   - Restaurar o título anterior ao sair da página.

2. `src/routes/admin.pedido.$orderId.etiqueta.tsx`
   - Mesma lógica: `document.title = "Pedido-<numero>-etiqueta"` antes do `window.print()`, com restauração ao desmontar.

Se o número não estiver disponível, usa-se o ID do pedido como fallback.

## Verificação

Abrir as duas rotas no navegador com um pedido real e confirmar que `document.title` contém o número do pedido no momento da impressão.
