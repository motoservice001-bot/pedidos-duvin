# Ajuste no resumo de pedidos para impressão/PDF

Alterar a tabela do relatório "Resumo de pedidos" em `/admin/resumo` para atender ao novo formato solicitado.

## O que muda

1. Remover a coluna **Envio** da tabela.
2. Adicionar a coluna **Contato** com o telefone do cliente.
3. Ajustar os `colSpan` da linha "Nenhum pedido no período" e do rodapé para refletir a nova quantidade de colunas (5 no lugar de 6).

## Detalhes técnicos

- `src/lib/wix.functions.ts`:
  - Incluir `buyerPhone: string` na interface `WixOrderSummary`.
  - No `mapOrder`, extrair o telefone de `contact.phone` (billing/recipient) ou de `o.buyerInfo?.phone`, com fallback "—".
- `src/routes/admin.resumo.tsx`:
  - Substituir o cabeçalho `<th>Envio</th>` por `<th>Contato</th>`.
  - Substituir a célula `{o.fulfillmentStatus}` por `{o.buyerPhone}`.
  - Atualizar `colSpan={6}` para `colSpan={5}` nas duas ocorrências (mensagem vazia e rodapé).

## Verificação

Abrir `/admin/resumo`, selecionar um período e confirmar que a coluna "Envio" sumiu, a coluna "Contato" exibe o telefone do cliente, e o rodapé continua alinhado corretamente.
