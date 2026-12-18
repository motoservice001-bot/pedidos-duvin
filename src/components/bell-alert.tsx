import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import { listConversations } from "@/lib/wix.functions";

// Sininho que balança e toca quando há mensagens sem resposta (não lidas).
// O som é gerado no navegador (WebAudio), sem arquivo externo; navegadores
// só liberam áudio após a primeira interação do usuário na página.
function tocarSino() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notas = [1568, 2093]; // sol agudo + dó agudo
    notas.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const inicio = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, inicio);
      gain.gain.exponentialRampToValueAtTime(0.25, inicio + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + 1);
    });
  } catch {
    /* sem áudio disponível */
  }
}

export function BellAlert() {
  const convFn = useServerFn(listConversations);
  const q = useQuery({
    queryKey: ["inbox"],
    queryFn: () => convFn(),
  });
  const naoLidas = (q.data?.conversations ?? []).filter((c) => c.unread).length;
  const anterior = useRef<number | null>(null);

  useEffect(() => {
    if (anterior.current !== null && naoLidas > anterior.current && localStorage.getItem("pontello-sino-som") !== "off") tocarSino();
    anterior.current = naoLidas;
  }, [naoLidas]);

  if (naoLidas === 0) {
    return (
      <Link
        to="/admin/inbox"
        title="Nenhuma mensagem nova — abrir Inbox"
        className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-2 text-sm text-white/80 hover:border-gold/60 hover:text-gold"
      >
        <BellOff className="h-5 w-5" />
        <span className="hidden sm:inline">sem mensagens novas</span>
      </Link>
    );
  }

  return (
    <Link
      to="/admin/inbox"
      title={`${naoLidas} mensagem(ns) sem resposta — abrir Inbox`}
      className="relative inline-flex items-center gap-1.5 rounded-full border border-gold/60 bg-gold/15 px-3 py-2 text-sm font-medium text-white hover:bg-gold/25"
    >
      <Bell className={cn("h-5 w-5 origin-top text-gold", "animate-[sino_0.9s_ease-in-out_infinite]")} />
      <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-bold leading-none text-destructive-foreground">
        {naoLidas}
      </span>
      <span className="hidden sm:inline">sem resposta</span>
    </Link>
  );
}
