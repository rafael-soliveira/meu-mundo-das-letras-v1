import type { ProgressoNivel } from "@/db/db";
import { todasLiberadas } from "@/jogo/liberacao";
import { liberaProximo } from "@/jogo/progresso";
import type { MundoDef } from "@/jogo/tipos";

/** O mundo 1 está sempre liberado; os seguintes liberam ao concluir o desafio do anterior. */
export function mundoLiberado(id: number, mundos: MundoDef[], progresso: Record<string, ProgressoNivel>): boolean {
  if (id === 1 || todasLiberadas()) return true;
  // (os mundos 'em breve' continuam fechados: quem confere isso é `m.disponivel`)
  const anterior = mundos.find((m) => m.id === id - 1);
  if (!anterior || !anterior.disponivel || anterior.niveis.length === 0) return false;
  const desafio = anterior.niveis[anterior.niveis.length - 1];
  return liberaProximo(progresso[desafio.id]);
}

export function resumoDoMundo(m: MundoDef, progresso: Record<string, ProgressoNivel>) {
  const concluidos = m.niveis.filter((n) => progresso[n.id]?.concluido).length;
  const estrelas = m.niveis.reduce((s, n) => s + (progresso[n.id]?.melhorEstrelas ?? 0), 0);
  return { concluidos, total: m.niveis.length, estrelas, maxEstrelas: m.niveis.length * 3 };
}
