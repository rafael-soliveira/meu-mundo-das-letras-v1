import { useEffect } from "react";
import { db } from "@/db/db";

/** Registra o tempo ATIVO de uso (aba visível), em passos de 5 s. Base do controle de tempo (M3). */
export function useTempoDeUso() {
  useEffect(() => {
    let id: number | undefined;
    let segundos = 0;
    let vivo = true;
    void db.sessoes.add({ inicio: Date.now(), segundos: 0 }).then((novo) => {
      if (vivo) id = novo as number;
    });
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && id !== undefined) {
        segundos += 5;
        void db.sessoes.update(id, { segundos });
      }
    }, 5000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);
}
