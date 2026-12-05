import { expect, test, type Page } from "@playwright/test";
import { abrirApp, cadastrar } from "./jogo.helpers";

async function painel(page: Page) {
  await page.goto("/responsaveis");
  await page.locator('[data-certa="true"]').click(); // portão: a conta certa
  await expect(page.getByTestId("painel-responsaveis")).toBeVisible();
}

test.describe("Liberar todas as fases (área dos responsáveis)", () => {
  test("começa travado; ao ligar, abre os mundos e fases; ao desligar, trava de novo", async ({ page }) => {
    test.setTimeout(90_000);
    await abrirApp(page);
    await cadastrar(page);

    // criança nova: só o Mundo 1 está livre, e dentro dele só a primeira fase
    await page.goto("/mapa");
    await expect(page.getByTestId("mundo-2")).toHaveAttribute("data-estado", "travado");
    await page.goto("/mundo/1");
    expect(await page.locator("ol button:disabled").count()).toBeGreaterThan(10);

    await painel(page);
    await expect(page.getByTestId("alternar-liberar")).toHaveAttribute("aria-pressed", "false");
    await page.getByTestId("alternar-liberar").click();
    await expect(page.getByTestId("alternar-liberar")).toHaveAttribute("aria-pressed", "true");

    // mapa: mundos 1-4 livres; mundos "em breve" continuam em breve
    await page.goto("/mapa");
    for (const m of [1, 2, 3, 4]) await expect(page.getByTestId(`mundo-${m}`)).toHaveAttribute("data-estado", "livre");
    await expect(page.getByTestId("mundo-5")).toHaveAttribute("data-estado", "embreve");

    // todas as fases do Mundo 1 destravadas e jogáveis (inclusive o desafio, que é a última)
    await page.goto("/mundo/1");
    expect(await page.locator("ol button:disabled").count()).toBe(0);
    expect(await page.locator("ol button").count()).toBe(16);

    // abrir direto uma fase avançada (antes redirecionava de volta)
    await page.goto("/jogar/m3-fam-bc");
    await expect(page.getByTestId("sessao")).toBeVisible();
    await page.goto("/jogar/m4-desafio");
    await expect(page.getByTestId("sessao")).toBeVisible();

    // sobrevive a recarregar a página
    await page.reload();
    await expect(page.getByTestId("sessao")).toBeVisible();

    // desligar: volta ao normal
    await painel(page);
    await page.getByTestId("alternar-liberar").click();
    await expect(page.getByTestId("alternar-liberar")).toHaveAttribute("aria-pressed", "false");
    await page.goto("/mapa");
    await expect(page.getByTestId("mundo-2")).toHaveAttribute("data-estado", "travado");
    await page.goto("/jogar/m3-fam-bc");
    await expect(page.getByTestId("sessao")).toHaveCount(0); // redireciona para a trilha
  });
});
