Plan: Buscar informações completas do endereço na plataforma Wix

## Contexto
A página administrativa (`/admin`) exibe detalhes do pedido em um sheet lateral. Atualmente o endereço é renderizado a partir de `order.billingInfo?.address ?? order.recipientInfo?.address`, concatenando rua, complemento, cidade, estado, CEP e país em uma única linha. A solicitação é garantir que todas as informações de endereço disponíveis na plataforma Wix sejam buscadas e exibidas corretamente.

## O que será feito

### 1. Auditar a API do Wix para endereço completo
- Revisar a resposta do endpoint `GET /ecom/v1/orders/{orderId}` para confirmar todos os campos disponíveis de endereço (ex: `addressLine`, `addressLine1`, `addressLine2`, `neighborhood`, `city`, `subdivision`, `postalCode`, `country`, `countryCode`, `formattedAddress`, `street`, `number`, etc.).
- Identificar se o Wix separa endereço de cobrança (`billingInfo`) e endereço de entrega (`recipientInfo/shippingInfo`), e qual deve ter prioridade de exibição.

### 2. Normalizar e enriquecer os dados no server function
- Atualizar `src/lib/wix.functions.ts` (função `getOrder`) para garantir que o objeto de endereço completo seja retornado ao frontend, sem filtrar campos.
- Se necessário, criar uma função auxiliar de normalização que mapeie os campos do Wix para um formato consistente, tratando variações de nomenclatura entre versões da API.

### 3. Atualizar a tipagem
- Adicionar/exportar uma interface `WixAddress` em `src/lib/wix.functions.ts` com os campos documentados: `addressLine1`, `addressLine2`, `addressLine` (número/rua compactado), `neighborhood`, `city`, `subdivision`, `postalCode`, `country`, `countryCode`, `formattedAddress`.

### 4. Refatorar a UI de detalhes do pedido
- Em `src/routes/admin.tsx`, substituir a exibição concatenada do endereço por campos individuais em grade (`Field` component):
  - Rua (`addressLine1`)
  - Número (`addressLine` quando contiver número, ou campo específico se disponível)
  - Complemento (`addressLine2`)
  - Bairro (`neighborhood`)
  - Cidade (`city`)
  - Estado (`subdivision`)
  - CEP (`postalCode`)
  - País (`country` / `countryCode`)
- Manter a mesma seção condicional: só exibir o bloco de endereço quando houver dados.

### 5. Validar com build e preview
- Rodar `bun run build` para garantir que não há erros de tipo ou de sintaxe.
- Verificar no preview se o endereço completo aparece corretamente para pedidos com endereço preenchido na Wix.

## Technical details
- File: `src/lib/wix.functions.ts` (server function + types)
- File: `src/routes/admin.tsx` (UI)
- No new dependencies expected.
- No database/schema changes.

## Resultado esperado
O modal/sheet de detalhes do pedido exibe o endereço completo do cliente, com cada campo separado e legível, usando todos os dados disponibilizados pela API do Wix.