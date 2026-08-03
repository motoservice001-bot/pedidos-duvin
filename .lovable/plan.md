# Corrigir impressão da etiqueta e do relatório PDF

## O que verifiquei

Abri as duas URLs no navegador com o pedido #10016:

- `/admin/pedido/{id}/etiqueta?site=...`
- `/admin/pedido/{id}/relatorio?site=...`

Nos dois casos a página exibida é a **tela de detalhes do pedido**, não a etiqueta nem o relatório. A janela de impressão nunca é acionada (`window.print` não é chamado) e nenhum erro de console aparece.

## Causa

A rota pai `/admin/pedido/$orderId` renderiza o conteúdo de detalhes diretamente e não renderiza `<Outlet />`. Sem o `Outlet`, as rotas filhas (`etiqueta` e `relatorio`) nunca montam — é exatamente o mesmo problema já corrigido antes em `/admin`.

## Correção

1. Em `src/routes/admin.pedido.$orderId.tsx`: separar o componente em um container de rota e o conteúdo de detalhes. O container usa `useChildMatches()` — se houver rota filha ativa, renderiza `<Outlet />`; caso contrário, renderiza a página de detalhes.
2. Reabrir as duas URLs no navegador e confirmar por screenshot que:
   - a etiqueta aparece no formato 10x15 com destinatário, endereço, número do pedido e volumes;
   - o relatório A4 aparece com cliente, endereço, itens, pagamento e resumo;
   - `window.print()` é disparado automaticamente em ambas.

## Ajustes de conteúdo que devem ser checados junto

- Na etiqueta, o bairro só aparece quando existe; no pedido testado o endereço vem com o complemento dentro do campo "Número" ("347 casa 3a"), então a linha de endereço será impressa como veio do Wix.
- No relatório, a tabela de pagamento depende de `getOrderPayments`; se a Wix não devolver transações, a seção fica vazia — nesse caso mostrar uma linha de fallback com método/valor/status vindos do próprio pedido em vez de tabela em branco.
