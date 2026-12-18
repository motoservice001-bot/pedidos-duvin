import { getCookie } from "@tanstack/react-start/server";

// Proteção do ERP por senha única da loja.
// A senha fica SOMENTE no ambiente do servidor (segredo APP_PASSWORD no
// Lovable) — nunca no código, nunca no navegador.
export const AUTH_COOKIE = "pontello_erp_auth";

export function senhaConfigurada() {
  return Boolean(process.env.APP_PASSWORD);
}

async function sha256Hex(texto: string) {
  const bytes = new TextEncoder().encode(texto);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// O cookie guarda um resumo (hash) derivado da senha, não a senha.
// Trocar APP_PASSWORD invalida automaticamente os acessos antigos.
export async function tokenEsperado() {
  const senha = process.env.APP_PASSWORD ?? "";
  const segredo = process.env.APP_AUTH_SECRET ?? senha;
  return sha256Hex(`pontello-erp:${segredo}:${senha}`);
}

export async function estaAutenticado() {
  if (!senhaConfigurada()) return false;
  const cookie = getCookie(AUTH_COOKIE);
  if (!cookie) return false;
  return cookie === (await tokenEsperado());
}

// Chamada no servidor antes de qualquer leitura de dados da loja.
export async function exigirAutenticacao() {
  if (!senhaConfigurada()) {
    throw new Error("APP_PASSWORD não configurada no servidor.");
  }
  if (!(await estaAutenticado())) {
    throw new Error("Acesso protegido: faça login para continuar.");
  }
}

export async function senhaConfere(tentativa: string) {
  const senha = process.env.APP_PASSWORD ?? "";
  if (!senha) return false;
  const [a, b] = await Promise.all([sha256Hex(tentativa), sha256Hex(senha)]);
  return a === b;
}
