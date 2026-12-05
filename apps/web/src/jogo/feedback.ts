import { useEffect } from "react";
import { modoRapido, parar, tocar } from "@/audio/AudioService";
import type { Bundle } from "@/content/types";
import { liaDiz, liaDizFala } from "@/mascote/falar";
import { useLia } from "@/mascote/liaStore";
import { festaDeAcerto } from "./celebracao";

let acertos = 0;

/** Pausa (ms) entre acertar e a professora repetir o som: dá tempo de a criança ver a festa e
 *  perceber que acertou, antes de ouvir a letra/sílaba/palavra de novo. */
export const ATRASO_REPETIR_MS = 1100;
/** Pausa (ms) depois de repetir o som, antes do elogio ou da próxima atividade. */
export const ATRASO_APOS_REPETIR_MS = 450;

/** Pausa curta entre a festa do acerto e o "Muito bem!". */
export const ATRASO_MUITO_BEM_MS = 500;
/** Id da fala "Muito bem!" (content/mascot_lines.yaml, grupo `acerto`). */
export const FALA_MUITO_BEM = "ac-8";

/** Espera `ms`. Nos testes automáticos (modo rápido) não espera. */
export const esperar = (ms: number) => (modoRapido() ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));

/**
 * Acerto: som alegre + confete + Lia feliz, nesta ORDEM:
 *   1. festa visual e som de acerto;
 *   2. pausa;
 *   3. a professora repete o som (`audios`), cada um por inteiro;
 *   4. elogio falado, só em acertos alternados (não vira ruído nem dependência de recompensa).
 * Antes, o som repetido começava na hora e cortava o elogio no meio.
 */
export async function acertou(
  bundle: Bundle,
  opts: { audios?: string[]; elogiar?: boolean; atraso?: number; muitoBem?: boolean } = {},
): Promise<void> {
  festaDeAcerto();
  acertos++;
  useLia.getState().definir("feliz");
  // "Muito bem!": a professora diz SÓ isso. Não repete a letra/sílaba/palavra, nem sorteia outro elogio.
  if (opts.muitoBem) {
    await esperar(ATRASO_MUITO_BEM_MS);
    await liaDizFala(bundle, "acerto", FALA_MUITO_BEM, "feliz");
    return;
  }
  const audios = opts.audios ?? [];
  if (audios.length > 0) {
    await esperar(opts.atraso ?? ATRASO_REPETIR_MS);
    for (const a of audios) {
      await tocar(a);
      await esperar(ATRASO_APOS_REPETIR_MS);
    }
  }
  if (opts.elogiar !== false && acertos % 2 === 1) await liaDiz(bundle, "acerto", "feliz");
}

/** Erro: NUNCA som negativo. A Lia incentiva com uma frase gentil. */
export async function errou(bundle: Bundle): Promise<void> {
  await liaDiz(bundle, "erro", "incentivando");
}

/** Abertura de cada atividade: fala a instrução e, depois, o que `depois` pedir (ex.: o som alvo). */
export function useAbertura(instrucao: string, depois?: () => Promise<void> | void, chave?: unknown) {
  useEffect(() => {
    let vivo = true;
    useLia.getState().definir("neutra");
    void (async () => {
      await tocar(`instr-${instrucao}`);
      if (vivo && depois) await depois();
    })();
    return () => {
      vivo = false;
      parar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
}
