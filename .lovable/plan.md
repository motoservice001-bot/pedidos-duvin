# O que aconteceu

O painel está apontando para o site errado.

A conexão Wix devolve três sites cujos nomes contêm "Pontello Duvin":

```text
Pontello Duvin (cópia)   6791ea8d…   juliocpx.wixsite.com/website
Pontello Duvin           01c4e7df…   www.pontelloduvin.com.br   <- o real
Pontello Duvin Vinhos    b47fe3fe…   juliocpx.wixsite.com/pontellodv
```

O filtro atual em `listSites` aceita qualquer nome que contenha "pontello duvin", então os três passam. O painel seleciona automaticamente o primeiro da lista — o site "(cópia)" — e a chave da conexão não tem permissão de leitura de pedidos nele. Daí a mensagem "A conexão Wix não tem permissão para ler pedidos deste site".

Ou seja: não é bug de código de pagamentos nem de impressão; é seleção de site.

## Correção proposta

1. Em `src/lib/wix.functions.ts` (`listSites`), trocar o filtro por nome por uma seleção exata do site de produção: manter apenas o site cujo `name` é `pontello-duvin` (id `01c4e7df-9055-44cb-9ab7-668e1a5e0769`), descartando "(cópia)" e "Vinhos".
2. Em `src/routes/admin.tsx`, quando a URL trouxer `?site=` de um site que não está mais na lista permitida, redirecionar para o site válido em vez de consultar um site sem permissão.
3. Com um único site, esconder o seletor (ou deixá-lo desabilitado exibindo "Pontello Duvin").

Depois disso, os pedidos, o popover de pagamento e as páginas de etiqueta/relatório passam a ler do site correto.

## Observação

Se você quiser continuar vendo os outros dois sites no seletor, a alternativa é manter os três e apenas mudar o padrão para o site de produção — nesse caso os outros dois continuarão mostrando o aviso de permissão. Diga qual prefere.
