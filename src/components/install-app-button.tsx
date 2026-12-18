import { Download } from "lucide-react";
import { useEffect, useState } from "react";

import { logoPontelloPB } from "@/assets/logo";
import { cn } from "@/lib/utils";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
}

// Botão "Baixar o APP" com a logo preto e branco. Usa a instalação do
// navegador (PWA); no iPhone, mostra o caminho manual do Safari.
export function InstallAppButton({ className }: { className?: string }) {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [instalado, setInstalado] = useState(false);
  const [dica, setDica] = useState("");

  useEffect(() => {
    if (isStandalone()) setInstalado(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    const onInstalled = () => setInstalado(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (instalado) return null;

  const baixar = async () => {
    if (deferred) {
      await deferred.prompt();
      const escolha = await deferred.userChoice;
      if (escolha.outcome === "accepted") setInstalado(true);
      setDeferred(null);
      return;
    }
    setDica(
      isIos()
        ? "No iPhone: toque em Compartilhar no Safari e depois em “Adicionar à Tela de Início”."
        : "No menu do navegador, escolha “Instalar aplicativo” / “Adicionar à tela inicial”.",
    );
  };

  return (
    <span className="inline-flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={baixar}
        className={cn(
          "inline-flex items-center gap-2.5 rounded-full border border-white/30 bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-lg transition hover:bg-white/90",
          className,
        )}
      >
        <img src={logoPontelloPB} alt="" className="h-6 w-6 rounded-full object-cover" />
        Baixar o APP
        <Download className="h-4 w-4" />
      </button>
      {dica && <span className="max-w-xs text-center text-xs opacity-80">{dica}</span>}
    </span>
  );
}
