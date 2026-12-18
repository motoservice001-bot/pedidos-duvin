// Registro de acessos (login) guardado neste aparelho/navegador.
// Sem banco de dados no projeto, o relatório mostra os acessos feitos
// a partir deste dispositivo — tentativas com sucesso e com erro.
export interface RegistroLogin {
  quando: string; // ISO
  sucesso: boolean;
  aparelho: string;
}

const CHAVE = "pontello-login-log";
const MAXIMO = 200;

function descreverAparelho() {
  const ua = navigator.userAgent;
  const sistema = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad/i.test(ua)
      ? "iPhone/iPad"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Macintosh/i.test(ua)
          ? "Mac"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Aparelho";
  const navegador = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome\//i.test(ua)
      ? "Chrome"
      : /Firefox\//i.test(ua)
        ? "Firefox"
        : /Safari\//i.test(ua)
          ? "Safari"
          : "navegador";
  const instalado =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return `${sistema} · ${navegador}${instalado ? " · APP instalado" : ""}`;
}

export function registrarLogin(sucesso: boolean) {
  try {
    const atuais = lerRegistrosLogin();
    atuais.unshift({ quando: new Date().toISOString(), sucesso, aparelho: descreverAparelho() });
    localStorage.setItem(CHAVE, JSON.stringify(atuais.slice(0, MAXIMO)));
  } catch {
    /* armazenamento indisponível */
  }
}

export function lerRegistrosLogin(): RegistroLogin[] {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return [];
    const lista = JSON.parse(bruto);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

export function limparRegistrosLogin() {
  localStorage.removeItem(CHAVE);
}
