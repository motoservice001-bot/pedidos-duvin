import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { FileBarChart, Loader2 } from "lucide-react";
import { z } from "zod";

import { PaymentMethodIcons } from "@/components/payment-icons";
import { Kpi, RangeFilter, formatBRL, toIsoEnd, toIsoStart } from "@/components/range-filter";
import { getMarketingData, getSalesReport, type SalesReport } from "@/lib/wix.functions";

export const RELATORIOS = [
  { tipo: "resumo-geral", titulo: "Resumo geral", descricao: "Faturamento, pedidos, ticket médio e itens vendidos no período." },
  { tipo: "vendas-por-dia", titulo: "Vendas por dia", descricao: "Faturamento e clientes de cada dia do período." },
  { tipo: "faturamento", titulo: "Faturamento e financeiro", descricao: "Recebido, descontos, frete e taxas de processamento estimadas." },
  { tipo: "pagamentos", titulo: "Situação do pagamento", descricao: "Cada venda com cliente, forma de pagamento e situação." },
  { tipo: "pagamentos-pendentes", titulo: "Pagamentos pendentes", descricao: "Somente vendas aguardando pagamento." },
  { tipo: "formas-pagamento", titulo: "Formas de pagamento", descricao: "Totais por cartão, PIX, boleto e demais formas." },
  { tipo: "produtos-mais-vendidos", titulo: "Produtos mais vendidos", descricao: "Ranking de produtos por quantidade e receita." },
  { tipo: "melhores-clientes", titulo: "Melhores clientes", descricao: "Ranking de clientes por valor comprado." },
  { tipo: "pedidos-cancelados", titulo: "Pedidos cancelados", descricao: "Vendas canceladas no período." },
  { tipo: "cupons-e-descontos", titulo: "Cupons e descontos", descricao: "Cupons, usos e desconto concedido." },
  { tipo: "canais-de-venda", titulo: "Canais de venda", descricao: "Pedidos por canal de origem." },
  { tipo: "clientes-novos-e-recorrentes", titulo: "Clientes novos e recorrentes", descricao: "Quantos compraram pela primeira vez e quantos voltaram." },
] as const;

const search = z.object({ from: z.string().optional(), to: z.string().optional() });

export const Route = createFileRoute("/admin/relatorio/$tipo")({
  head: ({ params }) => {
    const r = RELATORIOS.find((x) => x.tipo === params.tipo);
    return { meta: [{ title: `${r?.titulo ?? "Relatório"} | Pontello Du Vin` }] };
  },
  validateSearch: (s) => search.parse(s),
  component: RelatorioPage,
});

function dataBR(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

function Tabela({ cabecalhos, linhas }: { cabecalhos: string[]; linhas: React.ReactNode[][] }) {
  if (linhas.length === 0)
    return <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Nenhum registro neste período.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="bg-muted/60 text-xs uppercase tracking-wide">
          <tr>
            {cabecalhos.map((c) => (
              <th key={c} className="px-4 py-3 font-medium">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, i) => (
            <tr key={i} className="border-t">
              {linha.map((celula, j) => (
                <td key={j} className="px-4 py-2.5">{celula}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PENDENTES = ["NOT_PAID", "PENDING", "PARTIALLY_PAID"];
const SITUACAO: Record<string, string> = {
  PAID: "Pago",
  NOT_PAID: "⚠ Pendente",
  PENDING: "⚠ Pendente",
  PARTIALLY_PAID: "⚠ Parcial",
  CANCELED: "Cancelado",
  REFUNDED: "Reembolsado",
};

function conteudo(tipo: string, r: SalesReport, m: any) {
  switch (tipo) {
    case "resumo-geral":
      return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Kpi label="Faturamento" value={formatBRL(r.revenue)} />
          <Kpi label="Recebido (pago)" value={formatBRL(r.paidRevenue)} hint={`${r.paidCount} pedido(s) pago(s)`} />
          <Kpi label="Pedidos" value={String(r.ordersCount)} hint={`${r.canceledCount} cancelado(s)`} />
          <Kpi label="Ticket médio" value={formatBRL(r.avgTicket)} />
          <Kpi label="Itens vendidos" value={String(r.itemsSold)} />
          <Kpi label="Descontos" value={formatBRL(r.discounts)} hint={`Frete: ${formatBRL(r.shipping)}`} />
        </div>
      );
    case "vendas-por-dia":
      return (
        <Tabela
          cabecalhos={["Dia", "Clientes", "Pedidos", "Faturamento"]}
          linhas={[
            ...[...r.byDay].reverse().map((d) => [
              dataBR(d.date),
              d.customers.map((c) => `${c.name} (${formatBRL(c.total)})`).join(", ") || "—",
              d.orders,
              <strong>{formatBRL(d.revenue)}</strong>,
            ]),
            [<strong>Total</strong>, "", <strong>{r.byDay.reduce((a, d) => a + d.orders, 0)}</strong>, <strong>{formatBRL(r.revenue)}</strong>],
          ]}
        />
      );
    case "faturamento": {
      const taxas = r.payments.reduce((a, p) => a + (p.feeValue ?? 0), 0);
      return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Kpi label="Faturamento bruto" value={formatBRL(r.revenue)} />
          <Kpi label="Recebido (pago)" value={formatBRL(r.paidRevenue)} />
          <Kpi label="A receber" value={formatBRL(r.revenue - r.paidRevenue)} />
          <Kpi label="Descontos concedidos" value={formatBRL(r.discounts)} />
          <Kpi label="Frete cobrado" value={formatBRL(r.shipping)} />
          <Kpi label="Taxas estimadas" value={formatBRL(taxas)} hint="Processamento de pagamentos" />
          <Kpi label="Líquido estimado" value={formatBRL(r.paidRevenue - taxas)} />
          <Kpi label="Ticket médio" value={formatBRL(r.avgTicket)} />
        </div>
      );
    }
    case "pagamentos":
    case "pagamentos-pendentes":
    case "pedidos-cancelados": {
      const lista = r.payments.filter((p) =>
        tipo === "pagamentos"
          ? true
          : tipo === "pagamentos-pendentes"
            ? PENDENTES.includes(p.status)
            : p.status === "CANCELED",
      );
      return (
        <Tabela
          cabecalhos={["Data", "Cliente", "Forma de pagamento", "Situação", "Valor"]}
          linhas={[
            ...lista.map((p) => [
              dataBR(p.date),
              p.name,
              <span className="inline-flex items-center gap-2">
                <PaymentMethodIcons method={p.method} brand={p.brand} />
                {[p.method, p.bank ? `(${p.bank})` : "", p.installments ? `${p.installments}x` : ""]
                  .filter(Boolean)
                  .join(" ") || "—"}
              </span>,
              SITUACAO[p.status] ?? p.status,
              formatBRL(p.total),
            ]),
            [<strong>Total</strong>, <strong>{lista.length} venda(s)</strong>, "", "", <strong>{formatBRL(lista.reduce((a, p) => a + p.total, 0))}</strong>],
          ]}
        />
      );
    }
    case "formas-pagamento": {
      const grupos = new Map<string, { qtd: number; total: number; taxas: number; method: string; brand?: string }>();
      for (const p of r.payments) {
        if (p.status === "CANCELED") continue;
        const chave = [p.method || "Não informada", p.brand].filter(Boolean).join(" · ");
        const g = grupos.get(chave) ?? { qtd: 0, total: 0, taxas: 0, method: p.method, brand: p.brand };
        g.qtd++;
        g.total += p.total;
        g.taxas += p.feeValue ?? 0;
        grupos.set(chave, g);
      }
      const lista = [...grupos.entries()].sort((a, b) => b[1].total - a[1].total);
      return (
        <Tabela
          cabecalhos={["Forma de pagamento", "Vendas", "Total", "Taxas estimadas", "Líquido estimado"]}
          linhas={lista.map(([forma, g]) => [
            <span className="inline-flex items-center gap-2">
              <PaymentMethodIcons method={g.method} brand={g.brand} />
              {forma}
            </span>,
            g.qtd,
            formatBRL(g.total),
            g.taxas ? formatBRL(g.taxas) : "—",
            formatBRL(g.total - g.taxas),
          ])}
        />
      );
    }
    case "produtos-mais-vendidos":
      return (
        <Tabela
          cabecalhos={["#", "Produto", "Quantidade", "Receita"]}
          linhas={r.topProducts.map((p, i) => [i + 1, p.name, p.quantity, formatBRL(p.revenue)])}
        />
      );
    case "melhores-clientes":
      return (
        <Tabela
          cabecalhos={["#", "Cliente", "E-mail", "Pedidos", "Total comprado"]}
          linhas={r.topCustomers.map((c, i) => [i + 1, c.name, c.email, c.orders, formatBRL(c.revenue)])}
        />
      );
    case "cupons-e-descontos":
      return (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <Kpi label="Pedidos com desconto" value={String(m?.ordersWithDiscount ?? 0)} />
            <Kpi label="Desconto total" value={formatBRL(m?.totalDiscount ?? 0)} />
            <Kpi label="Receita com desconto" value={formatBRL(m?.revenueWithDiscount ?? 0)} />
          </div>
          <Tabela
            cabecalhos={["Cupom", "Código", "Situação", "Usos", "Desconto dado", "Receita"]}
            linhas={(m?.coupons ?? []).map((c: any) => [
              c.name,
              c.code,
              c.expired ? "Expirado" : c.active ? "Ativo" : "Inativo",
              c.timesUsed,
              formatBRL(c.discountGiven),
              formatBRL(c.revenue),
            ])}
          />
        </>
      );
    case "canais-de-venda":
      return (
        <Tabela
          cabecalhos={["Canal", "Pedidos"]}
          linhas={(m?.channels ?? []).map((c: any) => [c.channel, c.count])}
        />
      );
    case "clientes-novos-e-recorrentes":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Kpi label="Clientes novos" value={String(m?.newCustomers ?? 0)} hint="Primeira compra no período" />
          <Kpi label="Clientes recorrentes" value={String(m?.returningCustomers ?? 0)} hint="Já tinham comprado antes" />
        </div>
      );
    default:
      return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RELATORIOS.map((rel) => (
            <Link
              key={rel.tipo}
              to="/admin/relatorio/$tipo"
              params={{ tipo: rel.tipo }}
              className="rounded-xl border bg-card p-4 shadow-sm transition hover:border-gold/50"
            >
              <p className="font-serif text-base font-semibold">{rel.titulo}</p>
              <p className="mt-1 text-sm text-muted-foreground">{rel.descricao}</p>
            </Link>
          ))}
        </div>
      );
  }
}

function RelatorioPage() {
  const { tipo } = Route.useParams();
  const { from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const rel = RELATORIOS.find((x) => x.tipo === tipo);
  const precisaMarketing = ["cupons-e-descontos", "canais-de-venda", "clientes-novos-e-recorrentes"].includes(tipo);

  const vendasFn = useServerFn(getSalesReport);
  const marketingFn = useServerFn(getMarketingData);
  const q = useQuery({
    queryKey: ["relatorio", tipo, from ?? "", to ?? ""],
    queryFn: async () => {
      const dados = { from: toIsoStart(from), to: toIsoEnd(to) };
      const [vendas, marketing] = await Promise.all([
        vendasFn({ data: dados }),
        precisaMarketing ? marketingFn({ data: dados }) : Promise.resolve(null),
      ]);
      return { vendas, marketing };
    },
  });

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-6">
      <div>
        <h1 className="flex items-center gap-2.5 font-serif text-3xl font-semibold">
          <FileBarChart className="h-7 w-7 text-gold" />
          {rel?.titulo ?? "Relatórios"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {rel?.descricao ?? "Escolha um relatório."} Dados da Loja Pontello Duvin — use o botão
          Gerar PDF no topo para baixar este relatório.
        </p>
      </div>

      <RangeFilter
        from={from}
        to={to}
        onChange={(f, t) => navigate({ search: { from: f, to: t } })}
      />

      {q.isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-gold" /> Gerando relatório…
        </p>
      ) : q.data?.vendas.report ? (
        conteudo(tipo, q.data.vendas.report, q.data.marketing)
      ) : (
        <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          Não foi possível gerar o relatório agora. Tente novamente em instantes.
        </p>
      )}
    </main>
  );
}
