import { useEffect, useState } from "react";
import { consultarVoz } from "./servico";

const CHAVE = "mdl-voz";

/** O RESPONSÁVEL precisa autorizar o microfone (área dos responsáveis). Por padrão: desligado. */
export function vozPermitida(): boolean {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

export function definirVozPermitida(v: boolean) {
  try {
    localStorage.setItem(CHAVE, v ? "1" : "0");
  } catch {
    /* sem armazenamento: continua desligado */
  }
}

/**
 * Letras que podem ser FALADAS agora: vazio se os responsáveis não autorizaram, se o serviço de
 * voz não está no ar (ex.: site público) ou se não reconhece nenhuma. `undefined` = verificando.
 * Verifica ao abrir uma fase (no máximo ~1,5 s).
 */
export function useLetrasDeVoz(): string[] | undefined {
  const [letras, setLetras] = useState<string[] | undefined>(() => (vozPermitida() ? undefined : []));
  useEffect(() => {
    if (!vozPermitida()) return;
    let vivo = true;
    void consultarVoz().then((v) => vivo && setLetras(v.disponivel ? v.letras : []));
    return () => {
      vivo = false;
    };
  }, []);
  return letras;
}
