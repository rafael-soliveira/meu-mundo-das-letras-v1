/** Cliente do serviço de reconhecimento de voz (roda no PC de casa; não existe no site público). */

export interface EstadoVoz {
  /** o serviço está no ar e com o modelo carregado */
  disponivel: boolean;
  /** letras que ele realmente reconhece (as outras NÃO são pedidas à criança) */
  letras: string[];
}

export interface ResultadoVoz {
  resultado: "correto" | "outra" | "nao_entendi";
  reconhecido: string | null;
  motivo?: string;
  texto?: string;
  palavras?: { palavra: string; conf: number }[];
  duracao?: number;
  rms?: number;
}

const INDISPONIVEL: EstadoVoz = { disponivel: false, letras: [] };
let cache: { t: number; v: EstadoVoz } | null = null;

async function comLimite<T>(ms: number, fn: (sinal: AbortSignal) => Promise<T>): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fn(ctrl.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** Pergunta ao serviço o que ele consegue fazer. Qualquer falha = indisponível (o app segue sem voz). */
export async function consultarVoz(forcar = false): Promise<EstadoVoz> {
  if (!forcar && cache && Date.now() - cache.t < 20_000) return cache.v;
  let v = INDISPONIVEL;
  try {
    const j = await comLimite(1500, async (signal) => {
      const r = await fetch("/speech/health", { signal, cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as { recognitionAvailable?: boolean; letras?: unknown };
    });
    // Num site estático o servidor devolve o index.html: o .json() acima já falha => indisponível.
    v = { disponivel: j.recognitionAvailable === true, letras: Array.isArray(j.letras) ? j.letras.filter((x): x is string => typeof x === "string") : [] };
  } catch {
    v = INDISPONIVEL;
  }
  cache = { t: Date.now(), v };
  return v;
}

/** Envia o áudio (PCM 16 kHz mono) e devolve a decisão. O áudio não é guardado em lugar nenhum. */
export async function reconhecer(pcm: Int16Array, letra: string): Promise<ResultadoVoz> {
  return comLimite(8000, async (signal) => {
    const r = await fetch(`/speech/reconhecer?esperado=${encodeURIComponent(letra)}`, {
      method: "POST",
      body: new Blob([pcm.buffer as ArrayBuffer], { type: "application/octet-stream" }),
      headers: { "Content-Type": "application/octet-stream" },
      signal,
    });
    if (!r.ok) throw new Error(`reconhecimento: HTTP ${r.status}`);
    return (await r.json()) as ResultadoVoz;
  });
}
