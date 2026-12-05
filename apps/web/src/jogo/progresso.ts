import type { ProgressoNivel } from "@/db/db";

export type Estrelas = 1 | 2 | 3;

/** Estrelas pela proporção de itens acertados NA PRIMEIRA tentativa. Concluir sempre dá ao menos 1. */
export function calcularEstrelas(acertosPrimeira: number, total: number): Estrelas {
  if (total <= 0) return 3; // nível só de apresentação
  const r = acertosPrimeira / total;
  if (r >= 0.9) return 3;
  if (r >= 0.7) return 2;
  return 1;
}

/** Nível dominado: concluído com 2+ estrelas (70%+ de acertos de primeira). */
export const nivelDominado = (p?: ProgressoNivel) => !!p && p.concluido && p.melhorEstrelas >= 2;

/**
 * O próximo nível libera quando o anterior foi dominado. Para a criança não ficar presa,
 * também libera após a SEGUNDA vez concluído (o item continua marcado como "a reforçar"
 * para a revisão espaçada do M3). Os responsáveis poderão liberar manualmente (M3).
 */
export function liberaProximo(p?: ProgressoNivel): boolean {
  return !!p && p.concluido && (p.melhorEstrelas >= 2 || p.tentativas >= 2);
}

export interface NivelResumo {
  id: string;
}

/** Estado de cada nível numa lista ordenada: o 1º depende só de o mundo estar liberado. */
export function estadoDosNiveis(
  niveis: NivelResumo[],
  progresso: Record<string, ProgressoNivel>,
  mundoLiberado: boolean,
  tudoLiberado = false,
): { id: string; liberado: boolean; estrelas: number; concluido: boolean }[] {
  return niveis.map((n, i) => {
    const p = progresso[n.id];
    const liberado = mundoLiberado && (i === 0 || tudoLiberado || liberaProximo(progresso[niveis[i - 1].id]));
    return { id: n.id, liberado, estrelas: p?.melhorEstrelas ?? 0, concluido: !!p?.concluido };
  });
}

/** Scrish ganhos por um nível: 1 por item de primeira + 3 por estrela. Nunca negativo. */
export function scrishDoNivel(acertosPrimeira: number, estrelas: Estrelas): number {
  return Math.max(0, acertosPrimeira) + 3 * estrelas;
}
