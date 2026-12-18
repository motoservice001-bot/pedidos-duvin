import { useEffect, useState } from "react";

import { logoPontelloPB } from "@/assets/logo";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "duvin-pwa-install-dismissed";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
}

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [showIos, setShowIos] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY)) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    if (isIos()) {
      const t = setTimeout(() => {
        setShowIos(true);
        setVisible(true);
      }, 1500);
      return () => {
        window.removeEventListener("beforeinstallprompt", onPrompt);
        clearTimeout(t);
      };
    }

    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Baixar o APP — Pontello Du Vin"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl border border-[#B8860B]/30 bg-[#1a1a1a] p-4 text-white shadow-2xl sm:inset-x-auto sm:right-4"
    >
      <div className="flex items-start gap-3">
        <img
          src={logoPontelloPB}
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 rounded-md"
        />
        <div className="flex-1">
          <p className="text-sm font-semibold text-[#B8860B]">Baixar o APP — Pontello Du Vin</p>
          {showIos ? (
            <p className="mt-1 text-xs text-white/80">
              Toque em <span aria-label="Compartilhar">Compartilhar</span> no Safari e depois em
              <span className="font-medium"> "Adicionar à Tela de Início"</span>.
            </p>
          ) : (
            <p className="mt-1 text-xs text-white/80">
              Adicione o app à sua tela inicial para acesso rápido e experiência de tela cheia.
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          onClick={dismiss}
          className="rounded-md px-3 py-1.5 text-xs text-white/70 hover:text-white"
        >
          Agora não
        </button>
        {!showIos && (
          <button
            onClick={install}
            className="rounded-md bg-[#B8860B] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[#a67609]"
          >
            Instalar
          </button>
        )}
      </div>
    </div>
  );
}
