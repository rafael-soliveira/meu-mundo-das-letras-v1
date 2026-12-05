import { expect, test } from "@playwright/test";

test("manifesto da PWA é válido e os ícones existem", async ({ page }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();
  // Busca de dentro do navegador (que confia na CA), como o Chrome do tablet faz.
  const get = (url: string) =>
    page.evaluate(async (u) => {
      const r = await fetch(u);
      return { status: r.status, body: r.headers.get("content-type")?.includes("json") ? await r.json() : null };
    }, url);
  const manifest = (await get(href!)).body;
  expect(manifest.name).toBe("Meu Mundo das Letras");
  expect(manifest.lang).toBe("pt-BR");
  expect(manifest.display).toBe("fullscreen");
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
  for (const icon of manifest.icons) {
    expect((await get(icon.src)).status, icon.src).toBe(200);
  }
});

test("tela inicial mostra o nome e o slogan", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Meu Mundo das Letras" })).toBeVisible();
  await expect(page.getByText("Aprender a ler é uma aventura mágica!")).toBeVisible();
});

test("rota /diagnostico carrega direto (SPA) e botão Voltar funciona", async ({ page }) => {
  await page.goto("/diagnostico");
  await expect(page.getByRole("heading", { name: "Diagnóstico do aparelho" })).toBeVisible();
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByRole("heading", { name: "Meu Mundo das Letras" })).toBeVisible();
});

test("diagnóstico mostra API ok e informa a verdade sobre a voz (no ar, com as letras que reconhece)", async ({ page }) => {
  await page.goto("/diagnostico");
  await expect(page.getByTestId("check-api")).toHaveAttribute("data-state", "ok");
  // O serviço de voz (Vosk) está no ar: o diagnóstico diz as letras que ele realmente reconhece
  await expect(page.getByTestId("check-speech")).toHaveAttribute("data-state", "ok");
  await expect(page.getByTestId("check-speech")).toContainText("A B C D E H I J K L M Q S T U V Y");
  await expect(page.getByTestId("check-https")).toHaveAttribute("data-state", "ok");
});

test("botão 'Verificar de novo' executa a verificação", async ({ page }) => {
  await page.goto("/diagnostico");
  await expect(page.getByTestId("check-api")).toBeVisible();
  await page.getByRole("button", { name: "Verificar de novo" }).click();
  await expect(page.getByTestId("check-api")).toBeVisible();
});

test("funciona OFFLINE depois do primeiro carregamento", async ({ page, context }) => {
  await page.goto("/");
  // espera o service worker assumir o controle da página
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Meu Mundo das Letras" })).toBeVisible();

  // abrir outra rota (SPA) sem rede também funciona
  await page.goto("/diagnostico");
  await expect(page.getByRole("heading", { name: "Diagnóstico do aparelho" })).toBeVisible();
  // e, sem rede, o diagnóstico reporta o servidor como indisponível (aviso, não erro fatal)
  await expect(page.getByTestId("check-api")).toHaveAttribute("data-state", "warn");
  await context.setOffline(false);
});
