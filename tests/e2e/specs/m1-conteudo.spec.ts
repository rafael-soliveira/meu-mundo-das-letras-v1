import { expect, test, type Page } from "@playwright/test";

/** Ids de áudio e imagens referenciados pelo conteúdo, lidos do bundle servido. */
async function lerBundle(page: Page) {
  return page.evaluate(async () => {
    const b = await (await fetch("/generated/content.json")).json();
    const audio: string[] = [
      ...b.letras.flatMap((l: any) => [l.audioNome, l.audioSom]),
      ...b.vogais.map((v: any) => v.audio),
      ...b.encontros.map((e: any) => e.audio),
      ...b.silabas.flatMap((s: any) => [s.audio, s.audioLento]),
      ...b.palavras.flatMap((p: any) => [p.audio, p.audioLento]),
      ...b.instrucoes.map((i: any) => i.audio),
      ...Object.values(b.falas).flat().map((f: any) => f.audio),
    ];
    return {
      resumo: { letras: b.letras.length, silabas: b.silabas.length, palavras: b.palavras.length, audio: Object.keys(b.audio).length },
      audio,
      semRegistro: audio.filter((id) => !b.audio[id]),
      imagens: b.palavras.map((p: any) => p.imagem as string),
    };
  });
}

async function tocaE(page: Page, alvo: ReturnType<Page["getByTestId"]>, id: string) {
  await alvo.click();
  await expect(page.getByTestId("tocando")).toHaveText(`Tocando: ${id}`);
}

test("todo áudio referenciado existe no bundle e é servido como mp3 de verdade", async ({ page }) => {
  await page.goto("/conteudo");
  const b = await lerBundle(page);
  expect(b.resumo.letras).toBe(26);
  expect(b.resumo.silabas).toBeGreaterThanOrEqual(300);
  expect(b.resumo.palavras).toBeGreaterThanOrEqual(200);
  expect(b.semRegistro).toEqual([]);
  expect(new Set(b.audio).size).toBe(b.resumo.audio); // nenhum áudio órfão ou faltando

  const problemas = await page.evaluate(async (ids) => {
    const ruins: string[] = [];
    for (let i = 0; i < ids.length; i += 40) {
      await Promise.all(
        ids.slice(i, i + 40).map(async (id) => {
          const r = await fetch(`/generated/audio/${id}.mp3`);
          const buf = await r.arrayBuffer();
          const tipo = r.headers.get("content-type") ?? "";
          // mp3 começa com "ID3" ou com o sync de frame 0xFFEx
          const u = new Uint8Array(buf.slice(0, 3));
          const ehMp3 = (u[0] === 0x49 && u[1] === 0x44 && u[2] === 0x33) || (u[0] === 0xff && (u[1] & 0xe0) === 0xe0);
          if (!r.ok || buf.byteLength < 500 || !ehMp3 || !tipo.includes("audio")) ruins.push(`${id} (${r.status}, ${buf.byteLength}B, ${tipo})`);
        }),
      );
    }
    return ruins;
  }, b.audio);
  expect(problemas).toEqual([]);
});

test("toda imagem de palavra carrega e decodifica", async ({ page }) => {
  await page.goto("/conteudo");
  const { imagens } = await lerBundle(page);
  const falhas = await page.evaluate(async (urls) => {
    const ruins: string[] = [];
    for (let i = 0; i < urls.length; i += 40) {
      await Promise.all(
        urls.slice(i, i + 40).map(
          (u) =>
            new Promise<void>((res) => {
              const im = new Image();
              im.onload = () => {
                if (im.naturalWidth !== 256) ruins.push(`${u} largura ${im.naturalWidth}`);
                res();
              };
              im.onerror = () => {
                ruins.push(u);
                res();
              };
              im.src = `/generated/${u}`;
            }),
        ),
      );
    }
    return ruins;
  }, imagens);
  expect(falhas).toEqual([]);
});

test("26 letras: nome e som tocam o áudio certo", async ({ page }) => {
  await page.goto("/conteudo");
  for (const id of "abcdefghijklmnopqrstuvwxyz") {
    await tocaE(page, page.getByTestId(`tile-letra-${id}`), `letra-nome-${id}`);
    await tocaE(page, page.getByTestId(`tile-letra-som-${id}`), `letra-som-${id}`);
  }
  await expect(page.getByTestId("erros-audio")).toHaveCount(0);
});

test("vogais e encontros vocálicos tocam", async ({ page }) => {
  await page.goto("/conteudo");
  await page.getByRole("tab", { name: "Vogais e encontros" }).click();
  for (const id of "aeiou") await tocaE(page, page.getByTestId(`tile-vogal-${id}`), `vogal-${id}`);
  for (const id of ["ai", "ei", "oi", "ui", "au", "eu", "ou", "ia", "io", "ua", "ao", "ae"]) {
    await tocaE(page, page.getByTestId(`tile-enc-${id}`), `enc-${id}`);
  }
  await expect(page.getByTestId("erros-audio")).toHaveCount(0);
});

test("TODAS as sílabas tocam (normal) e as famílias B e M também no modo devagar", async ({ page }) => {
  await page.goto("/conteudo");
  await page.getByRole("tab", { name: "Sílabas" }).click();
  const b = await lerBundle(page);
  expect(b.resumo.silabas).toBeGreaterThan(300);

  const ids = await page.locator('[data-testid^="tile-sil-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("tile-sil-", "")));
  expect(ids.length).toBe(b.resumo.silabas);
  for (const id of ids) await tocaE(page, page.getByTestId(`tile-sil-${id}`), `sil-${id}`);

  await page.getByLabel("Devagar").check();
  for (const id of ["ba", "be", "bi", "bo", "bu", "ma", "me", "mi", "mo", "mu"]) {
    await tocaE(page, page.getByTestId(`tile-sil-${id}`), `sil-${id}-lento`);
  }
  await expect(page.getByTestId("erros-audio")).toHaveCount(0);
});

test("BOLA: imagem, sílabas BO e LA, e a sequência BO → LA → BOLA", async ({ page }) => {
  await page.goto("/conteudo");
  await page.getByRole("tab", { name: "Palavras" }).click();

  const card = page.getByTestId("tile-pal-bola");
  await expect(card.getByRole("img", { name: "BOLA" })).toBeVisible();
  await tocaE(page, card, "pal-bola");
  await tocaE(page, page.getByTestId("pal-bola-sil-0"), "sil-bo");
  await tocaE(page, page.getByTestId("pal-bola-sil-1"), "sil-la");

  // registra a ordem em que os áudios tocam
  await page.evaluate(() => {
    const alvo = document.querySelector('[data-testid="tocando"]')!;
    (window as any).__seq = [];
    new MutationObserver(() => {
      const t = alvo.textContent?.replace("Tocando: ", "").trim();
      if (t) (window as any).__seq.push(t);
    }).observe(alvo, { childList: true, characterData: true, subtree: true });
  });
  await page.getByTestId("pal-bola-montar").click();
  await expect.poll(() => page.evaluate(() => (window as any).__seq), { timeout: 8000 }).toEqual(["sil-bo", "sil-la", "pal-bola"]);
});

test("tocar outra coisa no meio de BO → LA → BOLA cancela o resto", async ({ page }) => {
  await page.goto("/conteudo");
  await page.getByRole("tab", { name: "Palavras" }).click();
  await page.evaluate(() => {
    const alvo = document.querySelector('[data-testid="tocando"]')!;
    (window as any).__seq = [];
    new MutationObserver(() => {
      const t = alvo.textContent?.replace("Tocando: ", "").trim();
      if (t) (window as any).__seq.push(t);
    }).observe(alvo, { childList: true, characterData: true, subtree: true });
  });
  await page.getByTestId("pal-bola-montar").click();
  await expect(page.getByTestId("tocando")).toHaveText("Tocando: sil-bo");
  await page.getByTestId("tile-pal-gato").click(); // a criança tocou em GATO
  await page.waitForTimeout(1800);
  const seq = await page.evaluate(() => (window as any).__seq as string[]);
  expect(seq).toContain("pal-gato");
  expect(seq).not.toContain("pal-bola");
});

test("sem rolagem horizontal em nenhuma aba (celular/tablet)", async ({ page }) => {
  await page.goto("/conteudo");
  for (const aba of ["Letras", "Vogais e encontros", "Sílabas", "Palavras"]) {
    await page.getByRole("tab", { name: aba }).click();
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    expect(sw, `aba ${aba}`).toBeLessThanOrEqual(iw);
  }
});

test("OFFLINE: depois de carregado, sílabas e palavras ainda tocam e as imagens aparecem", async ({ page, context }) => {
  await page.goto("/conteudo");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // espera o pré-cache terminar (o último áudio e imagem do conjunto)
  await page.waitForFunction(
    async () => !!(await caches.match("/generated/audio/pal-zebra.mp3")) && !!(await caches.match("/generated/images/zebra.webp")) && !!(await caches.match("/generated/content.json")),
    undefined,
    { timeout: 45_000 },
  );

  await context.setOffline(true);
  await page.reload();
  await page.getByRole("tab", { name: "Palavras" }).click();
  // As imagens são `loading="lazy"`: é preciso rolar até a figura para o navegador carregá-la.
  const img = page.getByTestId("tile-pal-bola").getByRole("img");
  await img.scrollIntoViewIfNeeded();
  await expect
    .poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth === 256), { timeout: 8000 })
    .toBe(true); // vem do cache offline, sem rede
  await tocaE(page, page.getByTestId("tile-pal-bola"), "pal-bola");
  await page.getByRole("tab", { name: "Sílabas" }).click();
  await tocaE(page, page.getByTestId("tile-sil-ba"), "sil-ba");
  await expect(page.getByTestId("erros-audio")).toHaveCount(0);
  await context.setOffline(false);
});
