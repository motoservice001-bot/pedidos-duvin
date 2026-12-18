import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { logoPontelloPB } from "@/assets/logo";
import { entrar, verificarAcesso } from "@/lib/auth.functions";
import { registrarLogin } from "@/lib/login-log";

// Portão de acesso do ERP: sem login, nenhuma tela administrativa é
// renderizada e o servidor também recusa entregar os dados da loja.
export function LoginGate({ children }: { children: ReactNode }) {
  const verificarFn = useServerFn(verificarAcesso);
  const entrarFn = useServerFn(entrar);
  const queryClient = useQueryClient();
  const acesso = useQuery({ queryKey: ["acesso"], queryFn: () => verificarFn() });
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  if (acesso.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-950 text-white">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
      </div>
    );
  }

  if (acesso.data?.autenticado) return <>{children}</>;

  const configurado = acesso.data?.configurado;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      const r = await entrarFn({ data: { senha } });
      registrarLogin(r.ok);
      if (r.ok) {
        setSenha("");
        await queryClient.invalidateQueries({ queryKey: ["acesso"] });
      } else {
        setErro(r.erro);
      }
    } catch {
      setErro("Não foi possível entrar agora. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 py-10 text-white">
      <div className="w-full max-w-sm rounded-3xl border border-white/12 bg-white/[0.05] p-8 text-center shadow-2xl backdrop-blur-md">
        <img
          src={logoPontelloPB}
          alt="Pontello Du Vin"
          className="mx-auto h-24 w-24 rounded-full border border-white/25 object-cover"
        />
        <h1 className="mt-5 font-serif text-2xl font-semibold">Pontello Du Vin</h1>
        <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-white/70">
          <Lock className="h-3.5 w-3.5 text-gold" /> ERP — acesso protegido
        </p>

        {configurado ? (
          <form onSubmit={enviar} className="mt-7 space-y-3 text-left">
            <label htmlFor="senha-erp" className="block text-xs uppercase tracking-[0.18em] text-white/60">
              Senha de acesso
            </label>
            <div className="relative">
            <input
              id="senha-erp"
              type={mostrarSenha ? "text" : "password"}
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-black/40 px-4 py-3 pr-12 text-base text-white outline-none placeholder:text-white/35 focus:border-gold"
              placeholder="Digite a senha"
              required
            />
            <button
              type="button"
              onClick={() => setMostrarSenha((v) => !v)}
              aria-label={mostrarSenha ? "Ocultar senha" : "Ver senha digitada"}
              title={mostrarSenha ? "Ocultar senha" : "Ver senha digitada"}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-gold"
            >
              {mostrarSenha ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
            </div>
            {erro && <p className="text-sm text-red-300">{erro}</p>}
            <button
              type="submit"
              disabled={enviando}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold tracking-wide text-gold-foreground transition hover:bg-gold/90 disabled:opacity-60"
            >
              {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
              Entrar
            </button>
          </form>
        ) : (
          <p className="mt-7 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm leading-relaxed text-white/85">
            A senha de acesso ainda não foi configurada no servidor. Crie o segredo{" "}
            <strong className="text-gold">APP_PASSWORD</strong> no Lovable e publique novamente
            para liberar o login.
          </p>
        )}
      </div>
    </div>
  );
}
