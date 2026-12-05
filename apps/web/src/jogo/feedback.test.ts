import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bundle } from "@/content/types";

const tocar = vi.fn(async (_id: string) => {});
const liaDiz = vi.fn(async (..._a: unknown[]) => {});
const festa = vi.fn();

vi.mock("@/audio/AudioService", () => ({ modoRapido: () => false, tocar: (id: string) => tocar(id), parar: vi.fn() }));
vi.mock("@/mascote/falar", () => ({ liaDiz: (...a: unknown[]) => liaDiz(...a) }));
vi.mock("./celebracao", () => ({ festaDeAcerto: () => festa() }));

const bundle = {} as Bundle;

async function carregar() {
  vi.resetModules();
  return import("./feedback");
}

beforeEach(() => {
  vi.useFakeTimers();
  tocar.mockClear();
  liaDiz.mockClear();
  festa.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("acertou: ritmo do feedback", () => {
  it("festa na hora; a professora só repete o som DEPOIS de uma pausa", async () => {
    const f = await carregar();
    const p = f.acertou(bundle, { audios: ["letra-nome-b"], elogiar: false });
    expect(festa).toHaveBeenCalledTimes(1); // a criança vê que acertou imediatamente
    expect(tocar).not.toHaveBeenCalled(); // ...e o som NÃO repete na hora

    await vi.advanceTimersByTimeAsync(f.ATRASO_REPETIR_MS - 20);
    expect(tocar).not.toHaveBeenCalled(); // ainda na pausa
    await vi.advanceTimersByTimeAsync(40);
    expect(tocar).toHaveBeenCalledWith("letra-nome-b"); // pausa terminou: repete a letra
    await vi.advanceTimersByTimeAsync(f.ATRASO_APOS_REPETIR_MS + 10);
    await p;
  });

  it("a pausa antes de repetir é mais longa que 1 segundo", async () => {
    const f = await carregar();
    expect(f.ATRASO_REPETIR_MS).toBeGreaterThanOrEqual(1000);
  });

  it("vários sons repetem em ordem, cada um por inteiro, e o elogio vem DEPOIS (não corta o som)", async () => {
    const f = await carregar();
    const p = f.acertou(bundle, { audios: ["sil-bo", "pal-bola"], elogiar: true });
    await vi.advanceTimersByTimeAsync(f.ATRASO_REPETIR_MS + 2 * f.ATRASO_APOS_REPETIR_MS + 50);
    await p;
    expect(tocar.mock.calls.map((c) => c[0])).toEqual(["sil-bo", "pal-bola"]);
    expect(liaDiz).toHaveBeenCalledTimes(1);
    // ordem real das chamadas: sons primeiro, elogio por último
    const ultimoSom = Math.max(...tocar.mock.invocationCallOrder);
    expect(liaDiz.mock.invocationCallOrder[0]).toBeGreaterThan(ultimoSom);
  });

  it("sem áudio para repetir, não há pausa nenhuma", async () => {
    const f = await carregar();
    await f.acertou(bundle, { elogiar: false });
    expect(tocar).not.toHaveBeenCalled();
  });

  it("o elogio falado só acontece em acertos alternados", async () => {
    const f = await carregar();
    await f.acertou(bundle); // 1º: elogia
    await f.acertou(bundle); // 2º: não
    await f.acertou(bundle); // 3º: elogia
    expect(liaDiz).toHaveBeenCalledTimes(2);
  });
});
