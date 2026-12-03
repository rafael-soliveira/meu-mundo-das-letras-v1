import { useEffect, useState } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";

/** true quando o aparelho pede para reduzir movimento (acessibilidade). */
export function useMovimentoReduzido(): boolean {
  const [r, setR] = useState(() => typeof matchMedia !== "undefined" && matchMedia(CONSULTA).matches);
  useEffect(() => {
    const m = matchMedia(CONSULTA);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}
