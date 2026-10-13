import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kpi } from "@/components/range-filter";
import { listContacts } from "@/lib/wix.functions";

const search = z.object({ q: z.string().optional(), tipo: z.enum(["todos", "clientes", "leads"]).optional() });

export const Route = createFileRoute("/admin/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes e Leads | Pontello Duvin" },
      { name: "description", content: "Contatos, clientes e leads da loja Pontello Duvin no Wix." },
      { property: "og:title", content: "Clientes e Leads | Pontello Duvin" },
      { property: "og:description", content: "Contatos, clientes e leads da loja Pontello Duvin no Wix." },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: ClientesPage,
});

function fmt(iso?: string) {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : "—";
}

function ClientesPage() {
  const { q, tipo = "todos" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [text, setText] = useState(q ?? "");
  const fn = useServerFn(listContacts);
  const query = useQuery({
    queryKey: ["wix", "contacts", q ?? ""],
    queryFn: () => fn({ data: { search: q } }),
  });
  const all = query.data?.contacts ?? [];
  const customers = all.filter((c) => c.isCustomer);
  const rows = tipo === "clientes" ? customers : tipo === "leads" ? all.filter((c) => !c.isCustomer) : all;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <Users className="h-5 w-5 text-gold" />
            </span>
            <div>
              <h1 className="font-serif text-2xl tracking-tight">Clientes e Leads</h1>
              <p className="text-sm text-muted-foreground">Contatos cadastrados na loja no Wix.</p>
            </div>
          </div>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ search: { q: text || undefined, tipo }, replace: true });
            }}
          >
            <Input className="max-w-xs" placeholder="Buscar nome, e-mail ou telefone" value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" variant="outline">Buscar</Button>
            {(["todos", "clientes", "leads"] as const).map((t) => (
              <Button key={t} type="button" variant={tipo === t ? "default" : "outline"} onClick={() => navigate({ search: { q, tipo: t }, replace: true })}>
                {t === "todos" ? "Todos" : t === "clientes" ? "Clientes" : "Leads"}
              </Button>
            ))}
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {query.isLoading && <p className="text-sm text-muted-foreground">Carregando contatos…</p>}
        {query.data?.error && <p className="text-sm text-destructive">{query.data.error.message} — {query.data.error.detail}</p>}
        {!query.isLoading && !query.data?.error && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Kpi label="Contatos" value={String(all.length)} />
              <Kpi label="Clientes" value={String(customers.length)} hint="Já compraram na loja" />
              <Kpi label="Leads" value={String(all.length - customers.length)} hint="Ainda não compraram" />
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-muted-foreground">
                  <tr><th className="p-2">Nome</th><th className="p-2">E-mail</th><th className="p-2">Telefone</th><th className="p-2">Tipo</th><th className="p-2">Cadastro</th><th className="p-2">Última atividade</th></tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td className="p-3 text-muted-foreground" colSpan={6}>Nenhum contato encontrado.</td></tr>
                  ) : (
                    rows.map((c) => (
                      <tr key={c.id} className="border-t">
                        <td className="p-2">{c.name}</td>
                        <td className="p-2">{c.email}</td>
                        <td className="p-2">{c.phone}</td>
                        <td className="p-2">{c.isCustomer ? <Badge>Cliente</Badge> : <Badge variant="outline">Lead</Badge>}</td>
                        <td className="p-2">{fmt(c.createdDate)}</td>
                        <td className="p-2">{fmt(c.lastActivity)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
