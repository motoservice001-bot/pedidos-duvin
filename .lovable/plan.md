## Objetivo
No painel `/admin`, mostrar apenas o site "Pontello Duvin" no seletor, ocultando os demais sites da conta Wix conectada.

## Mudanças

**`src/lib/wix.functions.ts`**
- Em `listSites`, após receber a resposta do Wix, filtrar o array de sites mantendo apenas aquele cujo `displayName` (ou `name`) corresponda a "Pontello Duvin" (comparação case-insensitive, com `trim`).
- Retornar a lista já filtrada para o cliente — assim nenhuma outra conta aparece nem via UI nem via rede.

**`src/routes/admin.tsx`**
- Nenhuma mudança de lógica necessária: o seletor de site continuará funcionando, mas exibirá somente "Pontello Duvin".
- Se a URL `?site=` apontar para outro site, cair no primeiro (único) site retornado automaticamente — ajustar o `useEffect` de seleção padrão se necessário para forçar o site permitido quando o `siteId` da query não estiver na lista filtrada.

## Fora de escopo
- Não altero permissões da chave Wix nem a lógica de pedidos/pagamentos.
- Não removo o `<Select>` — mantenho para consistência visual (com uma única opção).
