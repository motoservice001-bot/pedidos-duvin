import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const verificarAcesso = createServerFn({ method: "GET" }).handler(async () => {
  const { estaAutenticado, senhaConfigurada } = await import("./auth-guard.server");
  return { configurado: senhaConfigurada(), autenticado: await estaAutenticado() };
});

export const entrar = createServerFn({ method: "POST" })
  .validator(z.object({ senha: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const { AUTH_COOKIE, senhaConfere, senhaConfigurada, tokenEsperado } = await import(
      "./auth-guard.server"
    );
    if (!senhaConfigurada()) {
      return { ok: false as const, erro: "Senha ainda não configurada no servidor." };
    }
    if (!(await senhaConfere(data.senha))) {
      // Pequena espera para dificultar tentativas repetidas.
      await new Promise((r) => setTimeout(r, 800));
      return { ok: false as const, erro: "Senha incorreta. Tente novamente." };
    }
    const { setCookie } = await import("@tanstack/react-start/server");
    setCookie(AUTH_COOKIE, await tokenEsperado(), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return { ok: true as const };
  });

export const sair = createServerFn({ method: "POST" }).handler(async () => {
  const { AUTH_COOKIE } = await import("./auth-guard.server");
  const { deleteCookie } = await import("@tanstack/react-start/server");
  deleteCookie(AUTH_COOKIE, { path: "/" });
  return { ok: true as const };
});
