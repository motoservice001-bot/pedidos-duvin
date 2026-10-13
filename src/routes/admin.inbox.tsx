import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, Send } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { listContacts, listConversations, listMessages, sendMessage } from "@/lib/wix.functions";

const search = z.object({ c: z.string().optional() });

export const Route = createFileRoute("/admin/inbox")({
  head: () => ({
    meta: [
      { title: "Inbox | Pontello Duvin" },
      { name: "description", content: "Conversas com clientes da loja Pontello Duvin no Wix." },
      { property: "og:title", content: "Inbox | Pontello Duvin" },
      { property: "og:description", content: "Conversas com clientes da loja Pontello Duvin no Wix." },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: InboxPage,
});

function fmt(iso?: string) {
  return iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
}

function InboxPage() {
  const { c } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const qc = useQueryClient();
  const convFn = useServerFn(listConversations);
  const msgFn = useServerFn(listMessages);
  const sendFn = useServerFn(sendMessage);
  const contactsFn = useServerFn(listContacts);
  const [text, setText] = useState("");

  const convs = useQuery({ queryKey: ["wix", "inbox"], queryFn: () => convFn(), refetchInterval: 30000 });
  const contacts = useQuery({ queryKey: ["wix", "contacts", ""], queryFn: () => contactsFn({ data: {} }) });
  const msgs = useQuery({
    queryKey: ["wix", "inbox", c],
    queryFn: () => msgFn({ data: { conversationId: c! } }),
    enabled: !!c,
    refetchInterval: 15000,
  });
  const send = useMutation({
    mutationFn: () => sendFn({ data: { conversationId: c!, text } }),
    onSuccess: (r) => {
      if (!r.error) setText("");
      qc.invalidateQueries({ queryKey: ["wix", "inbox"] });
    },
  });

  const names = new Map((contacts.data?.contacts ?? []).map((x) => [x.id, x.name !== "—" ? x.name : x.email]));
  const nameOf = (p: string) => names.get(p) ?? (p.length > 20 ? "Visitante" : p);
  const list = convs.data?.conversations ?? [];

  return (
    <div className="flex min-h-[calc(100vh-3rem)] flex-col bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
            <Inbox className="h-5 w-5 text-gold" />
          </span>
          <div>
            <h1 className="font-serif text-2xl tracking-tight">Inbox</h1>
            <p className="text-sm text-muted-foreground">Mensagens dos clientes recebidas pelo site no Wix.</p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 px-6 py-6 md:grid-cols-[300px_1fr]">
        <aside className="overflow-y-auto rounded-lg border">
          {convs.isLoading && <p className="p-3 text-sm text-muted-foreground">Carregando…</p>}
          {convs.data?.error && <p className="p-3 text-sm text-destructive">{convs.data.error.message} — {convs.data.error.detail}</p>}
          {!convs.isLoading && !convs.data?.error && list.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">Nenhuma conversa ainda.</p>
          )}
          {list.map((cv) => (
            <button
              key={cv.id}
              onClick={() => navigate({ search: { c: cv.id }, replace: true })}
              className={cn("block w-full border-b p-3 text-left hover:bg-muted/50", c === cv.id && "bg-muted")}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn("truncate text-sm", cv.unread && "font-semibold")}>{nameOf(cv.participant)}</span>
                {cv.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-gold" />}
              </div>
              <div className="truncate text-xs text-muted-foreground">{cv.lastMessage}</div>
              <div className="text-[10px] text-muted-foreground">{fmt(cv.lastDate)}</div>
            </button>
          ))}
        </aside>

        <section className="flex min-h-[400px] flex-col rounded-lg border">
          {!c ? (
            <p className="m-auto text-sm text-muted-foreground">Escolha uma conversa.</p>
          ) : (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {msgs.isLoading && <p className="text-sm text-muted-foreground">Carregando mensagens…</p>}
                {msgs.data?.error && <p className="text-sm text-destructive">{msgs.data.error.message}</p>}
                {(msgs.data?.messages ?? []).map((m) => (
                  <div key={m.id} className={cn("max-w-[75%] rounded-lg px-3 py-2 text-sm", m.fromBusiness ? "ml-auto bg-gold/15" : "bg-muted")}>
                    <div className="whitespace-pre-wrap">{m.text || "(anexo)"}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">{fmt(m.date)}</div>
                  </div>
                ))}
              </div>
              <form
                className="flex gap-2 border-t p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim()) send.mutate();
                }}
              >
                <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva uma resposta…" />
                <Button type="submit" disabled={send.isPending || !text.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </form>
              {send.data?.error && <p className="px-3 pb-3 text-xs text-destructive">Não foi possível enviar: {send.data.error.message}</p>}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
