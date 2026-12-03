import { estaMudo } from "./AudioService";

/**
 * Efeitos sonoros sintetizados (WebAudio), sem arquivos. Todos são alegres ou neutros:
 * NÃO existe som de erro — errar só gera uma dica gentil da Lia.
 */
let ctx: AudioContext | null = null;

function contexto(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function nota(freq: number, inicio: number, dur: number, tipo: OscillatorType = "sine", vol = 0.18) {
  const c = contexto();
  if (!c || estaMudo()) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.value = freq;
  const t0 = c.currentTime + inicio;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const DO = 523.25, MI = 659.25, SOL = 783.99, DO2 = 1046.5, RE2 = 1174.66, MI2 = 1318.51;

export const sfx = {
  toque: () => nota(440, 0, 0.08, "triangle", 0.08),
  acerto: () => {
    nota(DO, 0, 0.12, "triangle");
    nota(MI, 0.09, 0.12, "triangle");
    nota(SOL, 0.18, 0.22, "triangle");
  },
  estouro: () => {
    nota(900, 0, 0.06, "square", 0.06);
    nota(1400, 0.03, 0.08, "sine", 0.1);
  },
  virar: () => nota(660, 0, 0.07, "triangle", 0.09),
  par: () => {
    nota(SOL, 0, 0.1, "triangle");
    nota(DO2, 0.08, 0.18, "triangle");
  },
  estrela: (i: number) => nota([DO2, RE2, MI2][i % 3], 0, 0.3, "sine", 0.2),
  fanfarra: () => {
    [DO, MI, SOL, DO2].forEach((f, i) => nota(f, i * 0.12, 0.2, "triangle", 0.2));
    nota(DO2, 0.5, 0.5, "sine", 0.22);
    nota(MI2, 0.5, 0.5, "sine", 0.14);
  },
};
