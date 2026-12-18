import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ExternalLink, History, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { InstallAppButton } from "@/components/install-app-button";
import { sair, verificarAcesso } from "@/lib/auth.functions";
import {
  encerrarSessao,
  formatarTempoLogado,
  lerRegistrosLogin,
  sessaoAtualId,
  type RegistroLogin,
} from "@/lib/login-log";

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
  const [registros, setRegistros] = useState<RegistroLogin[]>([]);

  useEffect(() => {
    setSomSino(localStorage.getItem(SINO_SOM_KEY) !== "off");
    setRegistros(lerRegistrosLogin());
  }, []);

  const alternarSom = (ligado: boolean) => {
    setSomSino(ligado);
    localStorage.setItem(SINO_SOM_KEY, ligado ? "on" : "off");
  };

  const sairDoApp = async () => {
    encerrarSessao();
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
        <button
          type="button"
          onClick={sairDoApp}
          className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted/50"
        >
          <LogOut className="h-4 w-4" /> Sair do ERP neste aparelho
        </button>
      </Cartao>

      <details className="group rounded-2xl border bg-card p-5 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-serif text-lg font-semibold [&::-webkit-details-marker]:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/15">
            <History className="h-5 w-5 text-gold" />
          </span>
          Relatório de login de acesso
          <span className="ml-auto text-sm font-normal text-muted-foreground">
            {registros.length} registro(s) ·{" "}
            <span className="group-open:hidden">abrir ▾</span>
            <span className="hidden group-open:inline">fechar ▴</span>
          </span>
        </summary>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>
          Acessos registrados neste aparelho:{" "}
          <strong className="text-foreground">{registros.length}</strong>
          {registros.length > 0 && (
            <>
              {" "}· último em{" "}
              <strong className="text-foreground">
                {new Date(registros[0].quando).toLocaleString("pt-BR")}
              </strong>
            </>
          )}
        </p>
        {registros.length === 0 ? (
          <p>Nenhum login registrado ainda neste aparelho. Os próximos acessos aparecem aqui.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-muted/60 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 font-medium">Data e hora</th>
                    <th className="px-3 py-2 font-medium">Resultado</th>
                    <th className="px-3 py-2 font-medium">Tempo logado</th>
                    <th className="px-3 py-2 font-medium">Aparelho</th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r, i) => (
                    <tr key={`${r.quando}-${i}`} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2">
                        {new Date(r.quando).toLocaleString("pt-BR")}
                      </td>
                      <td className="px-3 py-2">
                        {r.sucesso ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            Entrou
                          </span>
                        ) : (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                            Senha errada
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {formatarTempoLogado(r)}
                        {r.sucesso && !r.encerrado && r.id === sessaoAtualId() && (
                          <span className="ml-1.5 rounded-full bg-gold/20 px-1.5 py-0.5 text-[11px] font-semibold text-gold">
                            agora
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">{r.aparelho}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      </details>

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
