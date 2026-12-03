import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useContent, type Indexed } from "@/content/loader";
import { montarMundos } from "./mundos";
import type { MundoDef } from "./tipos";

interface Valor {
  c: Indexed;
  mundos: MundoDef[];
}
const Ctx = createContext<Valor | null>(null);

/** Carrega o conteúdo e os mundos uma vez; mostra carregando/erro antes de liberar o app. */
export function ConteudoProvider({ children }: { children: ReactNode }) {
  const st = useContent();
  const valor = useMemo<Valor | null>(() => (st.status === "ready" ? { c: st, mundos: montarMundos(st) } : null), [st]);

  if (st.status === "error") {
    return (
      <main className="flex min-h-full items-center justify-center p-6 text-center">
        <p className="max-w-md rounded-2xl bg-white p-6 text-lg shadow">
          Não consegui abrir as atividades. Peça ajuda a um adulto. <span className="block text-sm opacity-60">({st.message})</span>
        </p>
      </main>
    );
  }
  if (!valor) {
    return (
      <main className="flex min-h-full items-center justify-center text-2xl font-bold text-violet-700" role="status">
        Carregando…
      </main>
    );
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useJogo(): Valor {
  const v = useContext(Ctx);
  if (!v) throw new Error("useJogo fora do ConteudoProvider");
  return v;
}
