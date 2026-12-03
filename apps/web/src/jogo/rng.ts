export type Rng = () => number;

/** Gerador pseudoaleatório com semente (mulberry32): mesmo seed => mesma sequência. */
export function criarRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rngAleatorio: Rng = () => Math.random();

export function embaralhar<T>(lista: readonly T[], rng: Rng): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** n elementos distintos, sorteados. */
export function amostrar<T>(lista: readonly T[], n: number, rng: Rng): T[] {
  return embaralhar(lista, rng).slice(0, Math.max(0, n));
}

export function sortear<T>(lista: readonly T[], rng: Rng): T {
  return lista[Math.floor(rng() * lista.length)];
}
