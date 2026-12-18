import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, MessageCircle, Search, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { listContacts, listConversations, listMessages, sendMessage } from "@/lib/wix.functions";

const search = z.object({ c: z.string().optional() });

export const Route = createFileRoute("/admin/inbox")({
  head: () => ({
    meta: [
      { title: "Inbox | Pontello Duvin" },
      { name: "description", content: "Mensagens dos clientes da Loja Pontello Duvin." },
      { property: "og:title", content: "Inbox | Pontello Duvin" },
      { property: "og:description", content: "Mensagens dos clientes da Loja Pontello Duvin." },
    ],
  }),
  validateSearch: (s) => search.parse(s),
  component: InboxPage,
});

function fmt(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const hoje = new Date();
  const mesmoDia = d.toDateString() === hoje.toDateString();
  return mesmoDia
    ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function fmtFull(iso?: string) {
  return iso
    ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
    : "";
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  return (partes[0][0] + (partes[1]?.[0] ?? "")).toUpperCase();
}

function Avatar({ nome, ativo }: { nome: string; ativo?: boolean }) {
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
        ativo ? "bg-gold text-gold-foreground" : "bg-gold/15 text-gold",
      )}
    >
      {iniciais(nome)}
    </span>
  );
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
  const [busca, setBusca] = useState("");

  const convs = useQuery({ queryKey: ["inbox"], queryFn: () => convFn(), refetchInterval: 30000 });
  const contacts = useQuery({ queryKey: ["contacts", ""], queryFn: () => contactsFn({ data: {} }) });
  const msgs = useQuery({
    queryKey: ["inbox", c],
    queryFn: () => msgFn({ data: { conversationId: c! } }),
    enabled: !!c,
    refetchInterval: 15000,
  });
  const send = useMutation({
    mutationFn: () => sendFn({ data: { conversationId: c!, text } }),
    onSuccess: (r) => {
      if (!r.error) setText("");
      qc.invalidateQueries({ queryKey: ["inbox"] });
    },
  });

  const names = new Map(
    (contacts.data?.contacts ?? []).map((x) => [x.id, x.name !== "—" ? x.name : x.email]),
  );
  const nameOf = (p: string) => names.get(p) ?? p;
  const list = convs.data?.conversations ?? [];
  const naoLidas = list.filter((cv) => cv.unread).length;
  const filtrada = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (cv) =>
        nameOf(cv.participant).toLowerCase().includes(q) ||
        (cv.lastMessage ?? "").toLowerCase().includes(q),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, busca, contacts.data]);
  const atual = list.find((cv) => cv.id === c);

  return (
    <div className="flex min-h-[calc(100vh-3rem)] flex-col bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
            <Inbox className="h-5 w-5 text-gold" />
          </span>
          <div>
            <h1 className="flex items-center gap-2 font-serif text-2xl tracking-tight">
              Inbox
              {naoLidas > 0 && (
                <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-gold-foreground">
                  {naoLidas} não lida{naoLidas === 1 ? "" : "s"}
                </span>
              )}
            </h1>
            <p className="text-sm text-muted-foreground">
              Mensagens dos clientes da Loja Pontello Duvin.
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 px-6 py-6 md:grid-cols-[320px_1fr]">
        <aside className="flex max-h-[calc(100vh-14rem)] flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="relative border-b p-3">
            <Search className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar conversa…"
              className="pl-9"
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {convs.isLoading && <p className="p-4 text-sm text-muted-foreground">Carregando…</p>}
            {convs.data?.error && (
              <p className="p-4 text-sm text-destructive">
                {convs.data.error.message} — {convs.data.error.detail}
              </p>
            )}
            {!convs.isLoading && !convs.data?.error && filtrada.length === 0 && (
              <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                <MessageCircle className="h-8 w-8 text-gold/50" />
                {busca ? "Nenhuma conversa encontrada." : "Nenhuma conversa ainda."}
              </div>
            )}
            {filtrada.map((cv) => {
              const nome = nameOf(cv.participant);
              const ativo = c === cv.id;
              return (
                <button
                  key={cv.id}
                  onClick={() => navigate({ search: { c: cv.id }, replace: true })}
                  className={cn(
                    "flex w-full items-center gap-3 border-b px-3 py-3 text-left transition-colors hover:bg-gold/5",
                    ativo && "bg-gold/10",
                  )}
                >
                  <Avatar nome={nome} ativo={ativo} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-sm", cv.unread && "font-semibold")}>
                        {nome}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {fmt(cv.lastDate)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-muted-foreground">
                        {cv.lastMessage}
                      </span>
                      {cv.unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" />}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="flex min-h-[420px] flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
          {!c ? (
            <div className="m-auto flex flex-col items-center gap-3 p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold/10">
                <MessageCircle className="h-8 w-8 text-gold" />
              </span>
              <p className="font-serif text-lg">Suas conversas</p>
              <p className="max-w-xs text-sm text-muted-foreground">
                Escolha uma conversa ao lado para ler e responder ao cliente.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b bg-gold/5 px-4 py-3">
                <Avatar nome={atual ? nameOf(atual.participant) : "?"} ativo />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {atual ? nameOf(atual.participant) : "Conversa"}
                  </p>
                  <p className="text-xs text-muted-foreground">Cliente da Loja Pontello Duvin</p>
                </div>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto bg-muted/20 p-4">
                {msgs.isLoading && (
                  <p className="text-sm text-muted-foreground">Carregando mensagens…</p>
                )}
                {msgs.data?.error && (
                  <p className="text-sm text-destructive">{msgs.data.error.message}</p>
                )}
                {(msgs.data?.messages ?? []).map((m) => (
                  <div
                    key={m.id}
                    className={cn("flex", m.fromBusiness ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[75%] px-3.5 py-2.5 text-sm shadow-sm",
                        m.fromBusiness
                          ? "rounded-2xl rounded-br-sm bg-gold text-gold-foreground"
                          : "rounded-2xl rounded-bl-sm border bg-background",
                      )}
                    >
                      <div className="whitespace-pre-wrap">{m.text || "(anexo)"}</div>
                      <div
                        className={cn(
                          "mt-1 text-right text-[10px]",
                          m.fromBusiness ? "text-gold-foreground/70" : "text-muted-foreground",
                        )}
                      >
                        {fmtFull(m.date)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <form
                className="flex items-end gap-2 border-t p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim()) send.mutate();
                }}
              >
                <Textarea
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (text.trim()) send.mutate();
                    }
                  }}
                  placeholder="Escreva uma resposta… (Enter envia)"
                  className="resize-none"
                />
                <Button
                  type="submit"
                  disabled={send.isPending || !text.trim()}
                  className="bg-gold text-gold-foreground hover:bg-gold/90"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </form>
              {send.data?.error && (
                <p className="px-3 pb-3 text-xs text-destructive">
                  Não foi possível enviar: {send.data.error.message}
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
