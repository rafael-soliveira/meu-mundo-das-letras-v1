import { tocar } from "@/audio/AudioService";
import type { Bundle } from "@/content/types";
import { useLia, type EstadoLia } from "./liaStore";

type Grupo = "saudacao" | "acerto" | "erro" | "voz_nao_entendi" | "conquista" | "pausa" | "despedida";

const ultima: Partial<Record<Grupo, string>> = {};

/** Sorteia uma fala do grupo, sem repetir a mesma duas vezes seguidas. */
export function sortearFala(bundle: Bundle, grupo: Grupo, rng: () => number = Math.random) {
  const todas = bundle.falas[grupo] ?? [];
  const candidatas = todas.length > 1 ? todas.filter((f) => f.id !== ultima[grupo]) : todas;
  const f = candidatas[Math.floor(rng() * candidatas.length)];
  if (f) ultima[grupo] = f.id;
  return f;
}

/** A Lia fala (áudio + balão com o texto) e muda de expressão. Resolve quando o áudio termina. */
export async function liaDiz(bundle: Bundle, grupo: Grupo, estado: EstadoLia): Promise<void> {
  const f = sortearFala(bundle, grupo);
  if (!f) return;
  useLia.getState().definir(estado, f.texto);
  await tocar(f.audio);
}

/** A Lia diz UMA fala específica do grupo (ex.: "Muito bem!" = ac-8), em vez de sortear. */
export async function liaDizFala(bundle: Bundle, grupo: Grupo, id: string, estado: EstadoLia): Promise<void> {
  const f = (bundle.falas[grupo] ?? []).find((x) => x.id === id);
  if (!f) return;
  useLia.getState().definir(estado, f.texto);
  await tocar(f.audio);
}

export const liaCala = () => useLia.getState().calar();
