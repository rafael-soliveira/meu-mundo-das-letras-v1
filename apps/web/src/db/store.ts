import { create } from "zustand";
import { db, type Perfil, type ProgressoNivel, type Tentativa } from "./db";
import { scrishDoNivel, type Estrelas } from "@/jogo/progresso";

interface Estado {
  pronto: boolean;
  perfil: Perfil | null;
  niveis: Record<string, ProgressoNivel>;
  scrish: number;
  iniciar: () => Promise<void>;
  salvarNome: (nome: string) => Promise<void>;
  registrarTentativas: (t: Omit<Tentativa, "id" | "ts">[]) => Promise<void>;
  registrarConclusao: (a: { nivelId: string; estrelas: Estrelas; acertosPrimeira: number }) => Promise<{ scrishGanhos: number }>;
  /** Apaga progresso, tentativas e Scrish (mantém o nome da criança). Uso: área dos responsáveis. */
  apagarProgresso: () => Promise<void>;
  /** Só testes. */
  _reiniciar: () => void;
}

export const useApp = create<Estado>((set, get) => ({
  pronto: false,
  perfil: null,
  niveis: {},
  scrish: 0,

  async iniciar() {
    const [perfil, niveis, carteira] = await Promise.all([
      db.perfil.get(1),
      db.niveis.toArray(),
      db.carteira.get(1),
    ]);
    set({
      pronto: true,
      perfil: perfil ?? null,
      niveis: Object.fromEntries(niveis.map((n) => [n.id, n])),
      scrish: carteira?.scrish ?? 0,
    });
  },

  async salvarNome(nome) {
    const limpo = nome.trim().replace(/\s+/g, " ").slice(0, 30);
    const perfil: Perfil = { id: 1, nome: limpo, criadoEm: get().perfil?.criadoEm ?? Date.now() };
    await db.perfil.put(perfil);
    set({ perfil });
  },

  async registrarTentativas(ts) {
    if (ts.length === 0) return;
    const agora = Date.now();
    await db.tentativas.bulkAdd(ts.map((t) => ({ ...t, ts: agora })));
  },

  async registrarConclusao({ nivelId, estrelas, acertosPrimeira }) {
    const antes = get().niveis[nivelId];
    const novo: ProgressoNivel = {
      id: nivelId,
      concluido: true,
      melhorEstrelas: Math.max(antes?.melhorEstrelas ?? 0, estrelas) as ProgressoNivel["melhorEstrelas"],
      tentativas: (antes?.tentativas ?? 0) + 1,
      ultimaVez: Date.now(),
    };
    const ganho = scrishDoNivel(acertosPrimeira, estrelas);
    const total = get().scrish + ganho;
    await db.transaction("rw", db.niveis, db.carteira, db.ledger, async () => {
      await db.niveis.put(novo);
      await db.ledger.add({ valor: ganho, motivo: `nivel:${nivelId}`, ts: Date.now() });
      await db.carteira.put({ id: 1, scrish: total });
    });
    set((s) => ({ niveis: { ...s.niveis, [nivelId]: novo }, scrish: total }));
    return { scrishGanhos: ganho };
  },

  async apagarProgresso() {
    await db.transaction("rw", db.niveis, db.tentativas, db.carteira, db.ledger, async () => {
      await Promise.all([db.niveis.clear(), db.tentativas.clear(), db.carteira.clear(), db.ledger.clear()]);
    });
    set({ niveis: {}, scrish: 0 });
  },

  _reiniciar() {
    set({ pronto: false, perfil: null, niveis: {}, scrish: 0 });
  },
}));
