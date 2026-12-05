export type TipoErroGravacao = "negado" | "sem-microfone" | "indisponivel" | "falhou";

export class ErroGravacao extends Error {
  constructor(public tipo: TipoErroGravacao, mensagem?: string) {
    super(mensagem ?? tipo);
  }
}

async function abrirMicrofone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) throw new ErroGravacao("indisponivel", "microfone exige HTTPS");
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    const nome = (e as DOMException).name;
    if (nome === "NotAllowedError" || nome === "SecurityError") throw new ErroGravacao("negado");
    if (nome === "NotFoundError" || nome === "OverconstrainedError") throw new ErroGravacao("sem-microfone");
    throw new ErroGravacao("falhou", nome);
  }
}

/** Pede a permissão do microfone ao navegador (feito pelo RESPONSÁVEL ao ativar as atividades de voz). */
export async function pedirPermissaoMicrofone(): Promise<{ ok: true } | { ok: false; motivo: TipoErroGravacao }> {
  try {
    const s = await abrirMicrofone();
    s.getTracks().forEach((t) => t.stop());
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: e instanceof ErroGravacao ? e.tipo : "falhou" };
  }
}

/** Decodifica a gravação do navegador (webm/opus, mp4...) e converte para PCM 16 kHz mono 16-bit. */
async function paraPcm16k(blob: Blob): Promise<Int16Array> {
  const bytes = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    const audio = await ctx.decodeAudioData(bytes);
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * 16000)), 16000);
    const fonte = off.createBufferSource();
    fonte.buffer = audio;
    fonte.connect(off.destination);
    fonte.start();
    const saida = (await off.startRendering()).getChannelData(0);
    const pcm = new Int16Array(saida.length);
    for (let i = 0; i < saida.length; i++) pcm[i] = Math.round(Math.max(-1, Math.min(1, saida[i])) * 32767);
    return pcm;
  } finally {
    void ctx.close();
  }
}

/** Grava `duracaoMs` de áudio. A trilha do microfone é sempre fechada ao terminar (luz do mic apaga). */
export async function gravar(duracaoMs = 3200): Promise<Int16Array> {
  const stream = await abrirMicrofone();
  try {
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const partes: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) partes.push(e.data);
    };
    const terminou = new Promise<void>((res) => (rec.onstop = () => res()));
    rec.start();
    await new Promise((r) => setTimeout(r, duracaoMs));
    rec.stop();
    await terminou;
    return await paraPcm16k(new Blob(partes, { type: rec.mimeType }));
  } catch (e) {
    throw e instanceof ErroGravacao ? e : new ErroGravacao("falhou", (e as Error).message);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
