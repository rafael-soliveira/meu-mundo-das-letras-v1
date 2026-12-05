import { expect, test, type Page } from "@playwright/test";
import { abrirApp, cadastrar, irParaNivel, resolver } from "./jogo.helpers";

/** Avança (resolvendo) até a "Encontre a letra igual". */
async function ateCacar(page: Page) {
  const sessao = page.getByTestId("sessao");
  for (let g = 0; g < 20; g++) {
    const motor = await sessao.getAttribute("data-motor-atual");
    if (motor === "cacar") return;
    const idx = await sessao.getAttribute("data-rodada");
    await resolver(page, motor!, false);
    await page.waitForFunction((i) => document.querySelector('[data-testid="sessao"]')?.getAttribute("data-rodada") !== i, idx);
  }
  throw new Error("não chegou à caça");
}

const CELULARES = [
  { nome: "320x568", w: 320, h: 568 },
  { nome: "360x640", w: 360, h: 640 },
  { nome: "360x740", w: 360, h: 740 },
  { nome: "412x915", w: 412, h: 915 },
];

test.describe("Encontre a letra igual: layout no celular", () => {
  for (const cel of CELULARES) {
    test(`${cel.nome}: a instrução NÃO cobre o par de letras-alvo e a grade cabe sem rolar`, async ({ page }) => {
      test.setTimeout(120_000);
      await abrirApp(page);
      await cadastrar(page);
      await page.setViewportSize({ width: cel.w, height: cel.h });
      await irParaNivel(page, 1, "m1-g1-conhecer");
      await ateCacar(page);

      const inst = (await page.getByTestId("instrucao").boundingBox())!;
      const alvo = (await page.getByTestId("alvo").boundingBox())!;
      const area = (await page.locator("main").first().boundingBox())!;
      const lia = (await page.getByTestId("lia").boundingBox())!;
      // o card do alvo começa DEPOIS da instrução, com folga, e inteiro dentro da área de jogo
      expect(alvo.y, "alvo abaixo da instrução").toBeGreaterThanOrEqual(inst.y + inst.height);
      expect(alvo.y, "alvo dentro da área").toBeGreaterThanOrEqual(area.y);
      // o contorno (ring de 4px) também não pode ser cortado: tem que sobrar folga em cima
      expect(alvo.y - area.y, "folga acima do contorno").toBeGreaterThanOrEqual(4);
      expect(alvo.x).toBeGreaterThanOrEqual(0);
      expect(alvo.x + alvo.width).toBeLessThanOrEqual(cel.w);

      // todas as 12 casas visíveis, sem rolar, e sem a coruja por cima
      const rolagem = await page.locator("main").first().evaluate((m) => m.scrollHeight - m.clientHeight);
      expect(rolagem, "a grade inteira cabe sem rolar").toBeLessThanOrEqual(1);
      const casas = page.locator('[data-testid^="celula-"]');
      expect(await casas.count()).toBe(12);
      for (let i = 0; i < 12; i++) {
        const b = (await casas.nth(i).boundingBox())!;
        expect(b.y + b.height, `casa ${i} acima da coruja`).toBeLessThanOrEqual(lia.y + 1);
        expect(b.y, `casa ${i} abaixo do alvo`).toBeGreaterThanOrEqual(alvo.y + alvo.height - 1);
        expect(Math.min(b.width, b.height), `casa ${i} grande o bastante para tocar`).toBeGreaterThanOrEqual(56);
      }
    });
  }

  test("com a fonte do Android aumentada (20px) o alvo continua abaixo da instrução e inteiro", async ({ page }) => {
    test.setTimeout(120_000);
    await abrirApp(page);
    await cadastrar(page);
    await page.setViewportSize({ width: 360, height: 740 });
    await irParaNivel(page, 1, "m1-g1-conhecer");
    await page.addStyleTag({ content: "html{font-size:20px !important}" });
    await ateCacar(page);
    const inst = (await page.getByTestId("instrucao").boundingBox())!;
    const alvo = (await page.getByTestId("alvo").boundingBox())!;
    expect(alvo.y).toBeGreaterThanOrEqual(inst.y + inst.height);
    expect(alvo.x).toBeGreaterThanOrEqual(0);
    expect(alvo.x + alvo.width).toBeLessThanOrEqual(360);
  });
});

test.describe("Fonte para alfabetização: I e l são diferentes", () => {
  test("a fonte Andika é carregada e 'I' (maiúsculo) e 'l' (minúsculo) têm desenhos diferentes", async ({ page }) => {
    await abrirApp(page);
    const r = await page.evaluate(async () => {
      await document.fonts.load("700 64px Andika");
      const desenhar = (t: string) => {
        const cv = document.createElement("canvas");
        cv.width = 80; cv.height = 90;
        const g = cv.getContext("2d")!;
        g.fillStyle = "#fff"; g.fillRect(0, 0, 80, 90);
        g.fillStyle = "#000"; g.font = "700 64px Andika"; g.textBaseline = "alphabetic";
        g.fillText(t, 10, 70);
        return Array.from(g.getImageData(0, 0, 80, 90).data).filter((_, i) => i % 4 === 0).join(",");
      };
      return {
        carregada: document.fonts.check("700 64px Andika"),
        corpo: getComputedStyle(document.body).fontFamily,
        iguais: desenhar("I") === desenhar("l"),
        iMinusculoComPonto: desenhar("i") !== desenhar("l"),
      };
    });
    expect(r.carregada, "Andika carregou").toBe(true);
    expect(r.corpo).toContain("Andika");
    expect(r.iguais, "'I' e 'l' NÃO podem ter o mesmo desenho").toBe(false);
    expect(r.iMinusculoComPonto).toBe(true);
  });

  test("a fonte funciona OFFLINE (pré-armazenada pelo service worker)", async ({ page, context }) => {
    await abrirApp(page);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(async () => (await caches.keys()).length > 0);
    await context.setOffline(true);
    await page.reload();
    const ok = await page.evaluate(async () => {
      await document.fonts.load("700 64px Andika");
      return document.fonts.check("700 64px Andika");
    });
    expect(ok).toBe(true);
  });
});
