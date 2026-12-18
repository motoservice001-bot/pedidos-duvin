// Registro de acessos (login) guardado neste aparelho/navegador.
// Sem banco de dados no projeto, o relatório mostra os acessos feitos
// a partir deste dispositivo — tentativas com sucesso e com erro,
// e quanto tempo cada sessão ficou logada.
export interface RegistroLogin {
  id: string;
  quando: string; // ISO — momento do login
  sucesso: boolean;
  aparelho: string;
  ultimo?: string; // ISO — último sinal da sessão (para o tempo logado)
  encerrado?: boolean; // saiu pelo botão Sair
}

const CHAVE = "pontello-login-log";
const SESSAO_CHAVE = "pontello-login-sessao";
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
    const agora = new Date().toISOString();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const atuais = lerRegistrosLogin();
    atuais.unshift({
      id,
      quando: agora,
      sucesso,
      aparelho: descreverAparelho(),
      ultimo: agora,
    });
    localStorage.setItem(CHAVE, JSON.stringify(atuais.slice(0, MAXIMO)));
    if (sucesso) localStorage.setItem(SESSAO_CHAVE, id);
  } catch {
    /* armazenamento indisponível */
  }
}

// Sinal periódico enquanto o ERP está aberto: atualiza o "último visto"
// da sessão atual para calcular o tempo logado.
export function tocarSessao() {
  try {
    const id = localStorage.getItem(SESSAO_CHAVE);
    if (!id) return;
    const atuais = lerRegistrosLogin();
    const registro = atuais.find((r) => r.id === id);
    if (!registro || registro.encerrado) return;
    registro.ultimo = new Date().toISOString();
    localStorage.setItem(CHAVE, JSON.stringify(atuais));
  } catch {
    /* armazenamento indisponível */
  }
}

export function encerrarSessao() {
  try {
    const id = localStorage.getItem(SESSAO_CHAVE);
    if (id) {
      const atuais = lerRegistrosLogin();
      const registro = atuais.find((r) => r.id === id);
      if (registro) {
        registro.ultimo = new Date().toISOString();
        registro.encerrado = true;
        localStorage.setItem(CHAVE, JSON.stringify(atuais));
      }
    }
    localStorage.removeItem(SESSAO_CHAVE);
  } catch {
    /* armazenamento indisponível */
  }
}

export function sessaoAtualId() {
  try {
    return localStorage.getItem(SESSAO_CHAVE);
  } catch {
    return null;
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

export function formatarTempoLogado(registro: RegistroLogin, agora = Date.now()) {
  if (!registro.sucesso) return "—";
  const inicio = new Date(registro.quando).getTime();
  const fim = registro.encerrado
    ? new Date(registro.ultimo ?? registro.quando).getTime()
    : Math.max(new Date(registro.ultimo ?? registro.quando).getTime(), agora);
  const segundos = Math.max(0, Math.floor((fim - inicio) / 1000));
  if (segundos < 60) return `${segundos}s`;
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `${minutos}min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas < 24) return resto ? `${horas}h ${resto}min` : `${horas}h`;
  const dias = Math.floor(horas / 24);
  return `${dias}d ${horas % 24}h`;
}
