# Resumo de pedidos em PDF (com filtro por data)

Nova opção no painel para listar todos os pedidos de um período (ou todos) e imprimir/salvar um resumo consolidado em PDF.

## O que muda

1. Botão "Resumo de pedidos" no cabeçalho do `/admin`, ao lado do seletor de site.
2. Nova página `/admin/resumo` com:
   - Filtros de período: data inicial e data final (calendário), mais atalhos "Hoje", "Últimos 30 dias" e "Todos".
   - Tabela com: nº do pedido, data, cliente, status de pagamento, status de envio e total.
   - Rodapé com totalizadores: quantidade de pedidos e soma dos valores.
   - Prévia em folha A4 na tela, com barra de ações "Imprimir", "Voltar" e "Fechar" (mesmo padrão já usado na etiqueta e no relatório), oculta na impressão.
   - Ao imprimir, o nome sugerido do arquivo fica `Pedidos-<datainicial>-a-<datafinal>` (ou `Pedidos-todos`).

## Detalhes técnicos

- `src/lib/wix.functions.ts`: nova server function `listOrdersRange({ siteId, from?, to? })` que pagina a busca de pedidos no Wix (cursor paging, lotes de 100) até cobrir o período pedido, aplicando filtro por `createdDate`. Reaproveita `mapOrder`.
- `src/routes/admin.resumo.tsx`: rota filha de `/admin` com `validateSearch` (`site`, `from`, `to`, `print`), dados via TanStack Query, layout A4 e `@media print`.
- `src/routes/admin.tsx`: link para a nova página. A rota já renderiza `<Outlet />` para filhas, então nada mais muda ali.
- Os valores são somados a partir do total numérico de cada pedido; moeda formatada em BRL.

## Verificação

Abrir `/admin/resumo`, testar período e "Todos", conferir contagem/soma e a prévia de impressão.
