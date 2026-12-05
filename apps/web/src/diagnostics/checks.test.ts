import { afterEach, describe, expect, it, vi } from "vitest";
import { checkApi, checkSpeech } from "./checks";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(impl: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(impl));
}

describe("diagnóstico", () => {
  it("API saudável => ok", async () => {
    stubFetch(async () => new Response(JSON.stringify({ status: "ok", dataWritable: true })));
    expect((await checkApi()).state).toBe("ok");
  });

  it("API fora do ar => aviso (não falha): o app segue offline", async () => {
    stubFetch(async () => {
      throw new Error("network");
    });
    expect((await checkApi()).state).toBe("warn");
  });

  it("voz: serviço no ar sem modelo carregado NÃO é reportado como disponível", async () => {
    stubFetch(async () => new Response(JSON.stringify({ status: "ok", recognitionAvailable: false })));
    const r = await checkSpeech();
    expect(r.state).toBe("warn");
    expect(r.detail).toContain("não carregou");
  });

  it("voz: disponível mostra as letras reconhecidas", async () => {
    stubFetch(async () => new Response(JSON.stringify({ status: "ok", recognitionAvailable: true, letras: ["a", "b"] })));
    const r = await checkSpeech();
    expect(r.state).toBe("ok");
    expect(r.detail).toContain("A B");
  });

  it("voz: site sem servidor (devolve HTML) vira indisponível, não erro", async () => {
    stubFetch(async () => new Response("<!doctype html><html></html>", { headers: { "content-type": "text/html" } }));
    expect((await checkSpeech()).state).toBe("warn");
  });
});
