import { beforeEach, describe, expect, it, vi } from "vitest";

const tocados: string[] = [];
const instancias: Record<string, FakeHowl> = {};

class FakeHowl {
  handlers: Record<string, ((...a: unknown[]) => void)[]> = {};
  src: string;
  constructor(o: { src: string[] }) {
    this.src = o.src[0];
    instancias[this.src] = this;
  }
  once(e: string, f: (...a: unknown[]) => void) {
    (this.handlers[e] ||= []).push(f);
  }
  off(e: string, f: (...a: unknown[]) => void) {
    this.handlers[e] = (this.handlers[e] || []).filter((x) => x !== f);
  }
  play() {
    tocados.push(this.src);
  }
  stop() {}
  disparar(e: string, ...a: unknown[]) {
    const hs = this.handlers[e] || [];
    this.handlers[e] = [];
    hs.forEach((h) => h(...a));
  }
}

vi.mock("howler", () => ({ Howl: FakeHowl, Howler: { mute: vi.fn() } }));

const url = (id: string) => `/generated/audio/${id}.mp3`;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function carregar() {
  vi.resetModules();
  return import("./AudioService");
}

beforeEach(() => {
  tocados.length = 0;
  for (const k of Object.keys(instancias)) delete instancias[k];
});

describe("AudioService", () => {
  it("toca o arquivo certo, emite play/end e resolve ao terminar", async () => {
    const svc = await carregar();
    const eventos: string[] = [];
    svc.onAudio((e) => eventos.push(`${e.type}:${e.id}`));

    let resolvido = false;
    const p = svc.tocar("sil-ba").then(() => (resolvido = true));
    expect(tocados).toEqual([url("sil-ba")]);
    await tick();
    expect(resolvido).toBe(false);

    instancias[url("sil-ba")].disparar("end");
    await p;
    expect(eventos).toEqual(["play:sil-ba", "end:sil-ba"]);
  });

  it("áudio que falha ao carregar NÃO rejeita nem trava: emite erro e resolve", async () => {
    const svc = await carregar();
    const eventos: string[] = [];
    svc.onAudio((e) => eventos.push(e.type));
    const p = svc.tocar("nao-existe");
    instancias[url("nao-existe")].disparar("loaderror", 1, "404");
    await expect(p).resolves.toBeUndefined();
    expect(eventos).toContain("error");
  });

  it("sequência toca BO, LA e depois BOLA, na ordem, destacando cada sílaba", async () => {
    const svc = await carregar();
    const destaques: number[] = [];
    const p = svc.tocarSequencia(["sil-bo", "sil-la", "pal-bola"], (i) => destaques.push(i));
    for (const id of ["sil-bo", "sil-la", "pal-bola"]) {
      await tick();
      instancias[url(id)].disparar("end");
    }
    await p;
    expect(tocados).toEqual([url("sil-bo"), url("sil-la"), url("pal-bola")]);
    expect(destaques).toEqual([0, 1, 2]);
  });

  it("tocar outra coisa no meio da sequência cancela o resto dela", async () => {
    const svc = await carregar();
    const p = svc.tocarSequencia(["sil-bo", "sil-la", "pal-bola"]);
    await tick();
    expect(tocados).toEqual([url("sil-bo")]);

    void svc.tocar("sil-ma"); // a criança tocou em outra sílaba
    await p;
    expect(tocados).toEqual([url("sil-bo"), url("sil-ma")]); // LA e BOLA nunca tocam
  });

  it("parar() interrompe a sequência", async () => {
    const svc = await carregar();
    const p = svc.tocarSequencia(["sil-bo", "sil-la"]);
    await tick();
    svc.parar();
    await p;
    expect(tocados).toEqual([url("sil-bo")]);
  });
});
