import { expect, test, type Page } from "@playwright/test";
import { abrirApp, cadastrar, irParaNivel, lerLog, limparLog, resolver } from "./jogo.helpers";

/**
 * Testes de VOZ com microfone falso do Chromium que "fala" a letra "bê" em loop (letra-b.wav).
 * O caminho é REAL: gravar -> converter para PCM 16 kHz -> serviço de voz (Vosk) -> decisão.
 * Só roda no projeto `voz-celular` (ver playwright.config.ts) e exige o serviço de voz no ar.
 */

async function abrirPainel(page: Page) {
  await page.goto("/responsaveis");
  await page.locator('[data-certa="true"]').click(); // portão de adulto
  await expect(page.getByTestId("painel-responsaveis")).toBeVisible();
}

async function ligarVoz(page: Page) {
  await abrirPainel(page);
  await expect(page.getByTestId("voz-status")).toContainText("Serviço de voz no ar");
  await page.getByTestId("alternar-voz").click();
  await expect(page.getByTestId("alternar-voz")).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => localStorage.getItem("mdl-voz"))).toBe("1");
}

test("o serviço de voz está no ar e só oferece as letras que reconhece de verdade", async ({ page }) => {
  const h = await (await page.request.get("/speech/health", { ignoreHTTPSErrors: true })).json();
  expect(h.recognitionAvailable).toBe(true);
  expect(h.letras).toEqual(Array.from("abcdehijklmqstuvy"));
  for (const l of "fgnwoprxz") expect(h.letras).not.toContain(l); // nunca pede o que não reconhece
});

test("responsáveis: o microfone nasce DESLIGADO e só liga com o portão e a permissão do navegador", async ({ page }) => {
  await abrirApp(page, { rapido: false });
  await cadastrar(page);
  expect(await page.evaluate(() => localStorage.getItem("mdl-voz"))).not.toBe("1");

  await page.goto("/responsaveis");
  await expect(page.getByTestId("secao-voz")).toHaveCount(0); // atrás do portão
  await page.locator('[data-certa="true"]').click();
  await expect(page.getByTestId("alternar-voz")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("voz-status")).toContainText("B");
  await ligarVoz(page);
  await page.getByTestId("alternar-voz").click(); // desliga de novo
  await expect(page.getByTestId("alternar-voz")).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => localStorage.getItem("mdl-voz"))).toBe("0");
});

test("teste do microfone: fala 'bê' (microfone falso) => reconhece B; pedindo D => NÃO é aceito como certo", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/voz-teste");
  await expect(page.getByTestId("letra-teste")).toBeVisible();

  await page.getByTestId("letra-teste").selectOption("b");
  await page.getByTestId("gravar-teste").click();
  await expect(page.getByTestId("voz-resultado")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("voz-resultado")).toHaveAttribute("data-resultado", "correto");
  await expect(page.getByTestId("voz-resultado")).toHaveAttribute("data-reconhecido", "b");

  // o MESMO áudio ("bê") quando se pede outra letra nunca pode virar "correto"
  await page.getByTestId("letra-teste").selectOption("d");
  await page.getByTestId("gravar-teste").click();
  await expect(page.getByTestId("voz-resultado")).not.toHaveAttribute("data-resultado", "correto", { timeout: 20_000 });
  await expect(page.getByTestId("voz-resultado")).toHaveAttribute("data-resultado", /^(outra|nao_entendi)$/);
});

test("no jogo: com a voz autorizada aparece 'falar a letra'; acertar vira festa; errar/não entender é gentil; pular nunca bloqueia", async ({ page }) => {
  test.setTimeout(240_000);
  await abrirApp(page);
  await cadastrar(page);
  await ligarVoz(page);

  let viuB = false, viuOutra = false;
  for (let tentativa = 0; tentativa < 10 && !(viuB && viuOutra); tentativa++) {
    await irParaNivel(page, 1, "m1-g1-conhecer");
    const sessao = page.getByTestId("sessao");
    for (let g = 0; g < 20; g++) {
      if (await page.getByTestId("resultado").isVisible()) break;
      const motor = await sessao.getAttribute("data-motor-atual");
      if (motor !== "falar") {
        const idx = await sessao.getAttribute("data-rodada");
        await resolver(page, motor!, false);
        await expect.poll(async () => ((await page.getByTestId("resultado").count()) ? "fim" : (await sessao.count()) ? await sessao.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao") : "transicao")).not.toBe(idx);
        continue;
      }

      const esperado = (await page.locator('[data-motor="falar"]').getAttribute("data-esperado"))!;
      expect("abcdehijklmqstuvy").toContain(esperado); // só letras que o serviço reconhece
      await expect(page.getByTestId("instrucao")).toHaveText("Toque no microfone e diga o nome da letra.");
      const rodadaDaFala = await sessao.getAttribute("data-rodada");
      await limparLog(page);
      await page.getByTestId("microfone").click();
      await expect(page.locator('[data-motor="falar"]')).toHaveAttribute("data-estado", "gravando");

      if (esperado === "b") {
        // o microfone diz "bê": reconhecimento REAL => acerta. O estado "acertou" dura milissegundos,
        // então a prova é: a rodada AVANÇOU, a professora repetiu "bê" e NENHUMA frase de erro foi falada.
        await expect.poll(async () => ((await page.getByTestId("resultado").count()) ? "fim" : (await sessao.count()) ? await sessao.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao") : "transicao"), { timeout: 25_000 }).not.toBe(rodadaDaFala);
        const log = await lerLog(page);
        expect(log).toContain("letra-nome-b");
        expect(log.filter((id) => id.startsWith("fala-vn-") || id.startsWith("fala-er-"))).toEqual([]);
        viuB = true;
        continue;
      } else {
        // o microfone diz "bê" mas se pediu outra letra: NÃO é "acertou"; a Lia incentiva e dá outra chance
        await expect(page.locator('[data-motor="falar"]')).toHaveAttribute("data-estado", /^(pronto|sem-servico)$/, { timeout: 25_000 });
        expect(await page.locator('[data-motor="falar"]').getAttribute("data-estado")).toBe("pronto");
        const fala = await page.getByTestId("lia-fala").innerText();
        expect(fala).not.toMatch(/errad|errou|ruim|péssim/i);
        await expect(page.getByTestId("voz-mensagem")).toHaveText("Vamos tentar de novo?");
        viuOutra = true;
        await page.getByTestId("pular").click(); // pular NUNCA bloqueia o avanço
      }
      await expect.poll(async () => ((await page.getByTestId("resultado").count()) ? "fim" : (await sessao.count()) ? await sessao.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao") : "transicao"), { timeout: 20_000 }).not.toBe(rodadaDaFala);
    }
    await expect(page.getByTestId("resultado")).toBeVisible();
    // falar não vale estrela: o nível termina com as estrelas só das outras atividades
    await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "3");
  }
  expect(viuB, "chegou a uma rodada de falar 'B' (acerto real)").toBe(true);
});
