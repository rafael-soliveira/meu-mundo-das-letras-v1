import { create } from "zustand";

export type EstadoLia = "neutra" | "feliz" | "pensando" | "incentivando";

interface LiaState {
  estado: EstadoLia;
  fala: string | null; // texto do balão de fala (sempre escrito além de falado)
  definir: (estado: EstadoLia, fala?: string | null) => void;
  calar: () => void;
}

export const useLia = create<LiaState>((set) => ({
  estado: "neutra",
  fala: null,
  definir: (estado, fala = null) => set({ estado, fala }),
  calar: () => set({ estado: "neutra", fala: null }),
}));
