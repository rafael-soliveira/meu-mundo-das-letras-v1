import { useEffect } from "react";
import { parar, tocar } from "@/audio/AudioService";
import type { Bundle } from "@/content/types";
import { liaDiz } from "@/mascote/falar";
import { useLia } from "@/mascote/liaStore";
import { festaDeAcerto } from "./celebracao";

let acertos = 0;

/** Acerto: som alegre + confete + Lia feliz. A fala de elogio vem em acertos alternados,
 *  para o elogio não virar ruído nem criar dependência de recompensa a cada clique. */
export async function acertou(bundle: Bundle, opts: { elogiar?: boolean } = {}): Promise<void> {
  festaDeAcerto();
  acertos++;
  if (opts.elogiar !== false && acertos % 2 === 1) await liaDiz(bundle, "acerto", "feliz");
  else useLia.getState().definir("feliz");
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
