# Plano

## 1. Buscar taxas reais do Wix (corrigir "Líquido menos taxas")

Hoje o `getOrderPayments` usa `/ecom/v1/payments/orders/{orderId}`, que retorna a transação mas **não** traz `Taxa de processamento`, `Taxa de serviço`, `Líquido` nem `Número de parcelas` — por isso o cálculo aparece errado. A tela do Wix (Finanças → Todos os pagamentos) usa a **Wix Payments API**, que expõe esses campos.

- Estender `src/lib/wix.functions.ts`:
  - Após obter a transação eCom, capturar o `providerTransactionId` / `wixPaymentsAccountId`.
  - Chamar `GET /payment-transactions/v1/transactions/{id}` (Wix Payments) via gateway para obter:
    - `amount` (bruto)
    - `fees[]` → separar `processing_fee` (taxa de processamento) e `service_fee` (taxa de serviço)
    - `netAmount` (líquido real)
    - `installments` (número de parcelas) e `installmentAmount`
    - `paymentMethod` / `brand` / `last4`
  - Se a chamada falhar (permissão/escopo), degradar silenciosamente para os valores atuais.
- Atualizar `WixTransactionPayment` com `processingFee`, `serviceFee`, `netAmount`, `installments`, `installmentAmount`.
- No `PaymentDetailsPopover` (admin.tsx), substituir o campo calculado "Líquido (menos taxas)" pelos valores vindos do Wix:
  - Valor bruto
  - Taxa de processamento (−)
  - Taxa de serviço (−)
  - **Líquido** (do Wix, não calculado)
  - Número de parcelas (ex.: "4x de R$ 49,75")

## 2. Página separada de detalhes do pedido

- Criar rota `src/routes/admin.pedido.$orderId.tsx` (URL `/admin/pedido/:orderId?site=...`).
- Layout limpo em uma coluna larga (não Sheet), com seções: Cliente, Endereço, Itens, Pagamento (com taxas do item 1), Resumo, Metadados.
- Cabeçalho da página com: botão "Voltar", **botão "Imprimir etiqueta"** e **botão "Imprimir relatório PDF"** (ver item 3).
- Manter o Sheet lateral atual como pré-visualização rápida, mas adicionar botão "Abrir página completa" que navega para a nova rota. (Se preferir substituir por completo, ajusto — confirme.)

## 3. Impressão: etiqueta e relatório

Na **linha do pedido** (OrdersTable) adicionar dois ícones (Printer + FileText) ao lado do ícone de pagamento:

- **Etiqueta de envio (10×15 cm)** — nova rota `/admin/pedido/$orderId/etiqueta` renderizando apenas remetente (Pontello DuVin), destinatário completo, nº do pedido, peso/qtd itens, com `@media print { @page { size: 100mm 150mm; margin: 4mm } }` e `window.print()` ao carregar. Formato pronto para impressora térmica ou A4.
- **Relatório completo em PDF** — botão que abre `/admin/pedido/$orderId/relatorio` (A4) com todos os dados do pedido (cliente, endereço, itens, pagamentos, taxas, totais) e dispara `window.print()`. O usuário salva como PDF pelo diálogo do navegador (sem dependência extra). Se quiser PDF gerado no servidor, digo o custo em complexidade.

## 4. Botão "Voltar ao site" no cabeçalho

- Em `AdminPage` header, adicionar botão à direita: `<a href="https://www.pontelloduvin.com.br/" target="_blank" rel="noopener">Voltar ao site</a>` com ícone `ExternalLink`.

## Arquivos alterados/criados

- `src/lib/wix.functions.ts` — nova chamada à Wix Payments API + campos de taxa.
- `src/routes/admin.tsx` — botão "Voltar ao site", ícones de impressão na linha, ajuste do popover de pagamento, botão "Abrir página completa" no Sheet.
- `src/routes/admin.pedido.$orderId.tsx` — nova página de detalhes.
- `src/routes/admin.pedido.$orderId.etiqueta.tsx` — etiqueta imprimível 10×15.
- `src/routes/admin.pedido.$orderId.relatorio.tsx` — relatório A4 imprimível.

## Perguntas antes de implementar

1. **Sheet lateral**: mantenho como preview rápido + botão "Abrir página completa", ou substituo totalmente pela nova página?
2. **Etiqueta**: confirmo formato **10×15 cm** (padrão Correios)? Quer incluir logo Pontello DuVin no topo?
3. **Endereço do remetente** para a etiqueta: qual endereço/CEP da Pontello DuVin devo imprimir?
