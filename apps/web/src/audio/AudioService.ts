import { Howl, Howler } from "howler";
import { GENERATED } from "@/content/loader";

/**
 * Serviço de áudio. Toda letra, sílaba, palavra, instrução e fala toca por aqui.
 * Os arquivos vêm de /generated/audio/<id>.mp3 (gravação humana, se existir, já
 * substituiu o TTS no empacotamento).
 */

export type AudioEvent =
  | { type: "play"; id: string }
  | { type: "end"; id: string }
  | { type: "error"; id: string; message: string };

type Listener = (e: AudioEvent) => void;

const cache = new Map<string, Howl>();
const listeners = new Set<Listener>();
let atual: { howl: Howl; encerrar: () => void } | null = null;
let mudo = false;
/** Cada ação do usuário (tocar/parar) invalida sequências em andamento. */
let geracao = 0;

// A preferência "som desligado" vale desde a carga do app (antes de qualquer tela montar).
try {
  if (localStorage.getItem("mdl-mudo") === "1") {
    mudo = true;
    Howler.mute(true);
  }
} catch {
  /* sem armazenamento: segue com som */
}

function emitir(e: AudioEvent) {
  listeners.forEach((l) => l(e));
}

export function onAudio(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function setMudo(valor: boolean) {
  mudo = valor;
  Howler.mute(valor);
}
export const estaMudo = () => mudo;

/** Interrompe o áudio atual e qualquer sequência em andamento. */
export function parar() {
  geracao++;
  atual?.encerrar();
}

function obter(id: string): Howl {
  let h = cache.get(id);
  if (!h) {
    h = new Howl({ src: [`${GENERATED}/audio/${id}.mp3`], preload: true, html5: false });
    cache.set(id, h);
  }
  return h;
}

/** Gancho para testes automáticos: com `localStorage["mdl-rapido"]="1"` os áudios são
 *  "reproduzidos" sem esperar o fim (todos os eventos e a lógica continuam iguais). */
export function modoRapido(): boolean {
  try {
    return localStorage.getItem("mdl-rapido") === "1";
  } catch {
    return false;
  }
}

/** Toca um áudio sem mexer na geração (usado por `tocar` e `tocarSequencia`). */
function reproduzir(id: string): Promise<void> {
  atual?.encerrar();
  if (modoRapido()) {
    // registro consultado pelos testes E2E (ordem dos áudios tocados)
    const w = window as unknown as { __audioLog?: string[] };
    (w.__audioLog ??= []).push(id);
    emitir({ type: "play", id });
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        emitir({ type: "end", id });
        resolve();
      }, 15),
    );
  }
  return new Promise<void>((resolve) => {
    const howl = obter(id);
    let encerrado = false;
    const encerrar = () => {
      if (encerrado) return;
      encerrado = true;
      howl.off("end", aoTerminar);
      howl.off("loaderror", aoFalhar);
      howl.off("playerror", aoFalhar);
      if (atual?.howl === howl) atual = null;
      howl.stop();
      resolve();
    };
    const aoTerminar = () => {
      emitir({ type: "end", id });
      encerrar();
    };
    const aoFalhar = (_: unknown, err: unknown) => {
      emitir({ type: "error", id, message: String(err) });
      encerrar();
    };
    atual = { howl, encerrar };
    howl.once("end", aoTerminar);
    howl.once("loaderror", aoFalhar);
    howl.once("playerror", aoFalhar);
    emitir({ type: "play", id });
    howl.play();
  });
}

/** Toca um áudio e resolve quando termina (ou falha/é interrompido). Nunca rejeita:
 *  um áudio com problema não pode travar o jogo da criança. */
export function tocar(id: string): Promise<void> {
  geracao++;
  return reproduzir(id);
}

/** Toca vários áudios em sequência (ex.: BO, LA, depois BOLA). `aoIniciar(i)` permite
 *  destacar cada parte. Se a criança tocar em outra coisa, a sequência para. */
export async function tocarSequencia(ids: string[], aoIniciar?: (indice: number) => void): Promise<void> {
  const minha = ++geracao;
  for (let i = 0; i < ids.length; i++) {
    if (minha !== geracao) return;
    aoIniciar?.(i);
    await reproduzir(ids[i]);
  }
}
