import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bundle } from "@/content/types";

const tocar = vi.fn(async (_id: string) => {});
const liaDiz = vi.fn(async (..._a: unknown[]) => {});
const liaDizFala = vi.fn(async (..._a: unknown[]) => {});
const festa = vi.fn();

vi.mock("@/audio/AudioService", () => ({ modoRapido: () => false, tocar: (id: string) => tocar(id), parar: vi.fn() }));
vi.mock("@/mascote/falar", () => ({
  liaDiz: (...a: unknown[]) => liaDiz(...a),
  liaDizFala: (...a: unknown[]) => liaDizFala(...a),
}));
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
  liaDizFala.mockClear();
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

  describe('"Muito bem!" (toque na letra que você ouviu, bolhas)', () => {
    it("a professora diz SÓ 'Muito bem!' (ac-8): não repete a letra e não sorteia outro elogio", async () => {
      const f = await carregar();
      // mesmo que alguém passe áudios para repetir, no modo "Muito bem!" eles NÃO tocam
      const p = f.acertou(bundle, { muitoBem: true, audios: ["letra-nome-b"], elogiar: true });
      expect(festa).toHaveBeenCalledTimes(1); // a festa visual vem primeiro
      expect(liaDizFala).not.toHaveBeenCalled(); // ainda na pausa curta
      await vi.advanceTimersByTimeAsync(f.ATRASO_MUITO_BEM_MS + 20);
      await p;
      expect(liaDizFala).toHaveBeenCalledTimes(1);
      expect(liaDizFala.mock.calls[0].slice(1)).toEqual(["acerto", "ac-8", "feliz"]);
      expect(tocar).not.toHaveBeenCalled(); // a letra NÃO é repetida
      expect(liaDiz).not.toHaveBeenCalled(); // e não há elogio sorteado
    });

    it("diz 'Muito bem!' em TODOS os acertos (não só nos alternados)", async () => {
      const f = await carregar();
      for (let i = 0; i < 4; i++) {
        const p = f.acertou(bundle, { muitoBem: true });
        await vi.advanceTimersByTimeAsync(f.ATRASO_MUITO_BEM_MS + 20);
        await p;
      }
      expect(liaDizFala).toHaveBeenCalledTimes(4);
    });

    it("a pausa antes do 'Muito bem!' é curta (menor que a pausa de repetir o som)", async () => {
      const f = await carregar();
      expect(f.ATRASO_MUITO_BEM_MS).toBeLessThan(f.ATRASO_REPETIR_MS);
    });

    it("os outros acertos continuam repetindo o som (não mudou)", async () => {
      const f = await carregar();
      const p = f.acertou(bundle, { audios: ["sil-ba"], elogiar: false });
      await vi.advanceTimersByTimeAsync(f.ATRASO_REPETIR_MS + f.ATRASO_APOS_REPETIR_MS + 50);
      await p;
      expect(tocar).toHaveBeenCalledWith("sil-ba");
      expect(liaDizFala).not.toHaveBeenCalled();
    });
  });
});
