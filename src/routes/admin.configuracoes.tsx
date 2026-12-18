import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ExternalLink, KeyRound, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { InstallAppButton } from "@/components/install-app-button";
import { sair, verificarAcesso } from "@/lib/auth.functions";

export const Route = createFileRoute("/admin/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações | Pontello Du Vin" }] }),
  component: Configuracoes,
});

export const SINO_SOM_KEY = "pontello-sino-som";

function Cartao({
  icon: Icon,
  titulo,
  children,
}: {
  icon: typeof Bell;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm">
      <h2 className="flex items-center gap-2 font-serif text-lg font-semibold">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/15">
          <Icon className="h-5 w-5 text-gold" />
        </span>
        {titulo}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function Configuracoes() {
  const verificarFn = useServerFn(verificarAcesso);
  const sairFn = useServerFn(sair);
  const queryClient = useQueryClient();
  const acesso = useQuery({ queryKey: ["acesso"], queryFn: () => verificarFn() });
  const [somSino, setSomSino] = useState(true);

  useEffect(() => {
    setSomSino(localStorage.getItem(SINO_SOM_KEY) !== "off");
  }, []);

  const alternarSom = (ligado: boolean) => {
    setSomSino(ligado);
    localStorage.setItem(SINO_SOM_KEY, ligado ? "on" : "off");
  };

  const sairDoApp = async () => {
    await sairFn();
    queryClient.clear();
    await queryClient.invalidateQueries({ queryKey: ["acesso"] });
  };

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">Configurações</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Segurança, notificações e aplicativo do ERP da Loja Pontello Duvin.
        </p>
      </div>

      <Cartao icon={ShieldCheck} titulo="Segurança do acesso">
        <p>
          {acesso.data?.configurado ? (
            <>
              Acesso protegido por senha: <strong className="text-foreground">ativo</strong>. Quem
              abre o ERP precisa entrar com a senha da loja, e os dados só são entregues pelo
              servidor após o login. A sessão fica válida por 30 dias neste aparelho.
            </>
          ) : (
            <>
              A senha ainda não foi configurada no servidor. Crie o segredo{" "}
              <strong className="text-foreground">APP_PASSWORD</strong> no Lovable e publique
              novamente.
            </>
          )}
        </p>
        <p className="flex items-start gap-2">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <span>
            Para trocar a senha, altere o valor do segredo <strong>APP_PASSWORD</strong> no Lovable
            e publique. Ao trocar, todos os acessos abertos são encerrados e será preciso entrar
            com a nova senha.
          </span>
        </p>
        <button
          type="button"
          onClick={sairDoApp}
          className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted/50"
        >
          <LogOut className="h-4 w-4" /> Sair do ERP neste aparelho
        </button>
      </Cartao>

      <Cartao icon={Bell} titulo="Notificações">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span>
            Som do sino quando houver mensagens sem resposta
            <span className="block text-xs">
              A verificação continua sendo feita somente quando a página carrega.
            </span>
          </span>
          <input
            type="checkbox"
            checked={somSino}
            onChange={(e) => alternarSom(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[#b8860b]"
          />
        </label>
      </Cartao>

      <Cartao icon={Smartphone} titulo="Aplicativo (PWA)">
        <p>
          Instale o ERP na tela inicial do celular ou do computador para abrir como aplicativo,
          com o ícone da Pontello Du Vin.
        </p>
        <InstallAppButton className="border-border shadow-none" />
      </Cartao>

      <Cartao icon={ExternalLink} titulo="Loja">
        <a
          href="https://www.pontelloduvin.com.br/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 font-medium text-foreground hover:text-gold"
        >
          Voltar ao site — pontelloduvin.com.br <ExternalLink className="h-4 w-4" />
        </a>
      </Cartao>
    </main>
  );
}
