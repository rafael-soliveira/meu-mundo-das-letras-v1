/** Verificações de ambiente usadas pela tela de Diagnóstico.
 *  Cada uma devolve um estado real — nada é simulado. */

export type CheckState = "ok" | "warn" | "fail";
export interface CheckResult {
  id: string;
  label: string;
  state: CheckState;
  detail: string;
}

async function getJson(url: string, timeoutMs = 4000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

export function checkSecureContext(): CheckResult {
  const ok = window.isSecureContext;
  return {
    id: "https",
    label: "Conexão segura (HTTPS)",
    state: ok ? "ok" : "fail",
    detail: ok
      ? "OK. Microfone e instalação do app estão liberados."
      : "Sem HTTPS: o microfone e a instalação não funcionam. Instale o certificado (docs/tablet-setup.md).",
  };
}

export function checkInstalled(): CheckResult {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches;
  return {
    id: "install",
    label: "App instalado na tela inicial",
    state: standalone ? "ok" : "warn",
    detail: standalone
      ? "Rodando como app instalado."
      : "Ainda no navegador. Menu do Chrome → “Instalar app” / “Adicionar à tela inicial”.",
  };
}

export async function checkServiceWorker(): Promise<CheckResult> {
  if (!("serviceWorker" in navigator)) {
    return { id: "sw", label: "Modo offline", state: "fail", detail: "Este navegador não suporta modo offline." };
  }
  const reg = await navigator.serviceWorker.getRegistration();
  const active = !!reg?.active;
  return {
    id: "sw",
    label: "Modo offline",
    state: active ? "ok" : "warn",
    detail: active
      ? "O app está guardado no aparelho e funciona sem internet."
      : "Ainda preparando o modo offline. Aguarde alguns segundos e recarregue.",
  };
}

export async function checkApi(): Promise<CheckResult> {
  try {
    const j = (await getJson("/api/health")) as { status: string; dataWritable: boolean };
    const ok = j.status === "ok" && j.dataWritable;
    return {
      id: "api",
      label: "Servidor (progresso e painel dos pais)",
      state: ok ? "ok" : "warn",
      detail: ok ? "Conectado. O progresso pode ser salvo no PC." : "Servidor respondeu, mas não consegue gravar dados.",
    };
  } catch {
    return {
      id: "api",
      label: "Servidor (progresso e painel dos pais)",
      state: "warn",
      detail: "PC desligado ou fora do Wi‑Fi. O progresso fica no tablet e sincroniza depois.",
    };
  }
}

export async function checkSpeech(): Promise<CheckResult> {
  try {
    const j = (await getJson("/speech/health")) as { recognitionAvailable: boolean; letras?: string[] };
    const letras = (j.letras ?? []).map((l) => l.toUpperCase()).join(" ");
    return {
      id: "speech",
      label: "Reconhecimento de voz",
      state: j.recognitionAvailable ? "ok" : "warn",
      detail: j.recognitionAvailable
        ? `Disponível. Letras que ele reconhece: ${letras}. (Ligue as atividades de voz em Responsáveis.)`
        : "O serviço está no ar, mas o modelo de voz não carregou. As atividades de falar não aparecem; o resto funciona.",
    };
  } catch {
    return {
      id: "speech",
      label: "Reconhecimento de voz",
      state: "warn",
      detail: "Indisponível neste endereço (roda só no PC de casa). As atividades de falar não aparecem; o resto funciona.",
    };
  }
}

export function checkMicrophoneSupport(): CheckResult {
  const ok = !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  return {
    id: "mic",
    label: "Microfone disponível",
    state: ok ? "ok" : "fail",
    detail: ok
      ? "O navegador permite usar o microfone (o responsável autoriza no painel dos pais)."
      : "Microfone indisponível neste contexto (precisa de HTTPS).",
  };
}

export async function runAllChecks(): Promise<CheckResult[]> {
  const [sw, api, speech] = await Promise.all([checkServiceWorker(), checkApi(), checkSpeech()]);
  return [checkSecureContext(), checkInstalled(), sw, api, speech, checkMicrophoneSupport()];
}
