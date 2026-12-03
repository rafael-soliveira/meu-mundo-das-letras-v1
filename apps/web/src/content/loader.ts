import { useEffect, useState } from "react";
import type { Bundle, Encontro, Letra, Palavra, Silaba, Vogal } from "./types";

export const GENERATED = "/generated";

let pending: Promise<Bundle> | null = null;

/** Carrega o conteúdo uma vez. Em caso de falha, permite tentar de novo. */
export function loadContent(): Promise<Bundle> {
  if (!pending) {
    pending = fetch(`${GENERATED}/content.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`content.json: HTTP ${r.status}`);
        return r.json() as Promise<Bundle>;
      })
      .catch((e) => {
        pending = null;
        throw e;
      });
  }
  return pending;
}

export interface Indexed {
  bundle: Bundle;
  letraPorId: Map<string, Letra>;
  vogalPorId: Map<string, Vogal>;
  encPorId: Map<string, Encontro>;
  silabaPorId: Map<string, Silaba>;
  palavraPorId: Map<string, Palavra>;
}

export function indexar(bundle: Bundle): Indexed {
  return {
    bundle,
    letraPorId: new Map(bundle.letras.map((x) => [x.id, x])),
    vogalPorId: new Map(bundle.vogais.map((x) => [x.id, x])),
    encPorId: new Map(bundle.encontros.map((x) => [x.id, x])),
    silabaPorId: new Map(bundle.silabas.map((s) => [s.id, s])),
    palavraPorId: new Map(bundle.palavras.map((p) => [p.id, p])),
  };
}

export type ContentState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | ({ status: "ready" } & Indexed);

export function useContent(): ContentState {
  const [state, setState] = useState<ContentState>({ status: "loading" });
  useEffect(() => {
    let vivo = true;
    loadContent()
      .then((b) => vivo && setState({ status: "ready", ...indexar(b) }))
      .catch((e: Error) => vivo && setState({ status: "error", message: e.message }));
    return () => {
      vivo = false;
    };
  }, []);
  return state;
}
