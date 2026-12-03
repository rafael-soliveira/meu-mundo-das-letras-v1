import confetti from "canvas-confetti";
import { sfx } from "@/audio/sfx";

/** Efeitos de comemoração. `disableForReducedMotion` respeita a preferência do aparelho. */
const base = { disableForReducedMotion: true, zIndex: 60 } as const;

export function confeteMini(x = 0.5, y = 0.6) {
  void confetti({ ...base, particleCount: 28, spread: 60, startVelocity: 28, origin: { x, y }, scalar: 0.8, colors: ["#fbbf24", "#f472b6", "#a78bfa", "#34d399"] });
}

export function confeteGrande() {
  const fim = Date.now() + 1400;
  const frame = () => {
    void confetti({ ...base, particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } });
    void confetti({ ...base, particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } });
    if (Date.now() < fim) requestAnimationFrame(frame);
  };
  frame();
}

export function festaDeAcerto(x?: number, y?: number) {
  sfx.acerto();
  confeteMini(x, y);
}
