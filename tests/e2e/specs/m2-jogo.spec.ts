import { expect, test, type Page } from "@playwright/test";
import { abrirApp, cadastrar, irParaNivel, jogarNivel, liberarMundos, lerLog, limparLog, semear } from "./jogo.helpers";

const FRASES_ERRO = ["Vamos tentar novamente?", "Você está aprendendo!", "Vou te ajudar!", "Vamos ouvir mais uma vez?", "Quase! Escute com atenção."];
const PROIBIDAS = /errad|errou|péssim|ruim|burr|fracass/i;

async function semOverflow(page: Page, onde: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw, `rolagem horizontal em ${onde}`).toBeLessThanOrEqual(iw);
}

/** Alvos de toque da atividade têm tamanho mínimo confortável para o dedo de uma criança. */
async function alvosGrandes(page: Page, onde: string) {
  const seletores = ['[data-testid^="opcao-"]', '[data-testid^="carta-"]', '[data-testid^="celula-"]', '[data-testid^="bolha-"]', '[data-testid^="peca-"]', '[data-testid^="numero-"]', '[data-testid^="item-"]', '[data-testid^="vogal-"]', '[data-testid="juntar"]'];
  for (const sel of seletores) {
    const caixas = await page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    for (const [w, h] of caixas) expect(Math.min(w, h), `${sel} em ${onde}: ${w}x${h}`).toBeGreaterThanOrEqual(56);
  }
}

test.describe("começo: nome, mapa e persistência", () => {
  test("cadastra o nome, mostra o mapa e lembra de tudo ao recarregar", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page, "Maria Clara");
    await expect(page.getByTestId("scrish")).toHaveText("⭐ 0");
    await semOverflow(page, "mapa");

    await page.reload();
    await expect(page.getByTestId("saudacao")).toHaveText("Oi, Maria Clara!"); // direto no mapa
  });

  test("a Lia cumprimenta com áudio e texto no balão", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    await expect(page.getByTestId("lia-fala")).toBeVisible();
    const texto = await page.getByTestId("lia-fala").innerText();
    expect(texto.length).toBeGreaterThan(5);
    expect((await lerLog(page)).some((id) => id.startsWith("fala-oi-"))).toBe(true);
  });

  test("mapa: 12 mundos; só o 1 livre; 2–4 travados; 5–12 'em breve'", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    await expect(page.locator('[data-testid^="mundo-"]')).toHaveCount(12);
    await expect(page.getByTestId("mundo-1")).toHaveAttribute("data-estado", "livre");
    for (const m of [2, 3, 4]) await expect(page.getByTestId(`mundo-${m}`)).toHaveAttribute("data-estado", "travado");
    for (const m of [5, 6, 7, 8, 9, 10, 11, 12]) await expect(page.getByTestId(`mundo-${m}`)).toHaveAttribute("data-estado", "embreve");
    await expect(page.getByTestId("mundo-1")).toContainText("Reino das Letras");
  });

  test("não dá para pular fases pela URL: fase travada volta para a trilha", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    await page.goto("/jogar/m1-g1-formas");
    await expect(page).toHaveURL(/\/mundo\/1$/);
    await page.goto("/jogar/m3-fam-bc");
    await expect(page).toHaveURL(/\/mapa$/); // mundo 3 ainda travado
    await page.goto("/mundo/4");
    await expect(page).toHaveURL(/\/mapa$/);
  });
});

test.describe("jogar um nível", () => {
  test("nível perfeito: 3 estrelas, Scrish, libera o próximo e tudo persiste", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    await page.getByTestId("mundo-1").click();
    await expect(page.getByTestId("nivel-m1-g1-formas")).toHaveAttribute("data-estado", "travado");
    await limparLog(page);
    await page.getByTestId("nivel-m1-g1-conhecer").click();

    const { motores } = await jogarNivel(page);
    expect(motores).toContain("apresentar");
    // fase curta e variada: poucas perguntas de escolha, misturadas com bolhas e caça
    expect(motores.filter((m) => m === "escolher").length).toBeGreaterThanOrEqual(2);
    expect(motores).toEqual(expect.arrayContaining(["bolhas", "cacar"]));

    await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "3");
    const ganhos = Number((await page.getByTestId("scrish-ganhos").innerText()).match(/\d+/)![0]);
    expect(ganhos).toBeGreaterThan(5);
    await expect(page.getByTestId("proximo")).toBeVisible();

    await page.getByTestId("voltar-mapa").click();
    await expect(page.getByTestId("nivel-m1-g1-conhecer")).toHaveAttribute("data-estrelas", "3");
    await expect(page.getByTestId("nivel-m1-g1-formas")).toHaveAttribute("data-estado", "livre");

    await page.reload(); // persistência
    await expect(page.getByTestId("nivel-m1-g1-conhecer")).toHaveAttribute("data-estrelas", "3");
    await expect(page.getByTestId("nivel-m1-g1-formas")).toHaveAttribute("data-estado", "livre");
    await page.goto("/mapa");
    await expect(page.getByTestId("scrish")).toHaveText(`⭐ ${ganhos}`);
  });

  test("errar é gentil: dica, sem som/frase negativa, reforço no fim; 1 estrela pede mais prática", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    await page.goto("/mundo/1");
    await limparLog(page);
    await page.getByTestId("nivel-m1-g1-conhecer").click();

    // registra tudo o que aparece no balão de fala da Lia durante o nível
    await page.evaluate(() => {
      const w = window as unknown as { __falas: Set<string> };
      w.__falas = new Set();
      setInterval(() => {
        const t = document.querySelector('[data-testid="lia-fala"]')?.textContent;
        if (t) w.__falas.add(t);
      }, 30);
    });
    let viuReforco = false;
    await jogarNivel(page, {
      errar: true,
      aoRodada: async ({ reforco }) => {
        if (reforco) viuReforco = true;
      },
    });
    const falasVistas = await page.evaluate(() => [...(window as unknown as { __falas: Set<string> }).__falas]);

    expect(viuReforco, "o que a criança errou volta no fim (reforço)").toBe(true);
    // todo erro gerou apenas frases do banco de incentivo, nunca nada negativo
    for (const f of falasVistas) expect(f).not.toMatch(PROIBIDAS);
    expect(falasVistas.filter((f) => FRASES_ERRO.includes(f)).length).toBeGreaterThan(0);
    // o log de áudio só tem falas de incentivo (fala-er-*) como reação a erros, nenhum "som de erro"
    const log = await lerLog(page);
    expect(log.filter((id) => id.startsWith("fala-er-")).length).toBeGreaterThan(0);

    // errou tudo de primeira => 1 estrela: NÃO libera o próximo ainda
    await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "1");
    await expect(page.getByTestId("proximo")).toHaveCount(0);
    await expect(page.getByTestId("repetir")).toContainText("praticar");

    // 2ª vez concluída (agora acertando): não prende a criança
    await limparLog(page);
    await page.getByTestId("repetir").click();
    await jogarNivel(page);
    await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "3");
    await page.getByTestId("voltar-mapa").click();
    await expect(page.getByTestId("nivel-m1-g1-formas")).toHaveAttribute("data-estado", "livre");
    // e nunca perde estrelas por ter ido pior antes
    await expect(page.getByTestId("nivel-m1-g1-conhecer")).toHaveAttribute("data-estrelas", "3");
  });

  test("terminar o desafio de um mundo libera o mundo seguinte", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    await page.goto("/mundo/1");
    await expect(page.locator('[data-testid^="nivel-"]').first()).toBeVisible();
    const ids = await page.locator('[data-testid^="nivel-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.slice(6)));
    expect(ids[ids.length - 1]).toBe("m1-desafio");
    await semear(page, ids.slice(0, -1));
    await page.goto("/mapa");
    await expect(page.getByTestId("mundo-2")).toHaveAttribute("data-estado", "travado");

    await irParaNivel(page, 1, "m1-desafio");
    await jogarNivel(page);
    await page.getByTestId("voltar-mapa").click();
    await page.goto("/mapa");
    await expect(page.getByTestId("mundo-2")).toHaveAttribute("data-estado", "livre");
  });
});

test.describe("cada tipo de atividade", () => {
  // Cobrem os 8 motores: apresentar, escolher, memória, caça, bolhas, montar, completar, contar.
  const casos = [
    { mundo: 1, nivel: "m1-g1-formas", motores: ["escolher", "cacar", "memoria"] },
    { mundo: 2, nivel: "m2-vogais-caca", motores: ["cacar", "bolhas"] },
    { mundo: 3, nivel: "m3-fam-bc", motores: ["apresentar", "escolher", "bolhas", "memoria"] },
    { mundo: 4, nivel: "m4-n1-1", motores: ["apresentar", "montar", "completar", "escolher"] },
    { mundo: 4, nivel: "m4-contar", motores: ["contar", "montar"] },
    { mundo: 2, nivel: "m2-enc-intro", motores: ["explicar", "escolher"] },
  ];
  for (const caso of casos) {
    test(`${caso.nivel}: ${caso.motores.join(", ")} (alvos grandes, sem rolagem lateral, instrução falada)`, async ({ page }) => {
      test.setTimeout(180_000);
      await abrirApp(page);
      await cadastrar(page);
      await liberarMundos(page, [caso.nivel]);
      await irParaNivel(page, caso.mundo, caso.nivel);

      const vistos = new Set<string>();
      await jogarNivel(page, {
        aoRodada: async ({ motor }) => {
          vistos.add(motor);
          await semOverflow(page, `${caso.nivel}/${motor}`);
          await alvosGrandes(page, `${caso.nivel}/${motor}`);
          await expect(page.getByTestId("lia")).toBeVisible();
        },
      });
      for (const m of caso.motores) expect(vistos, `${caso.nivel} deveria usar ${m}`).toContain(m);
      await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "3");
    });
  }

  test("montar a palavra: arrastar com o dedo/mouse até a casinha", async ({ page }) => {
    test.setTimeout(120_000);
    await abrirApp(page);
    await cadastrar(page);
    await liberarMundos(page, ["m4-n1-1"]);
    await irParaNivel(page, 4, "m4-n1-1");

    // avança até a primeira atividade de montar
    for (let g = 0; g < 10 && (await page.getByTestId("sessao").getAttribute("data-motor-atual")) !== "montar"; g++) {
      await page.locator('[data-testid^="item-"]').evaluateAll((els) => els.forEach((e) => (e as HTMLElement).click()));
      await page.getByTestId("continuar").click();
      await page.waitForTimeout(200);
    }
    const raiz = page.locator('[data-motor="montar"]');
    await expect(raiz).toBeVisible();
    const ordem = (await raiz.getAttribute("data-ordem"))!.split("|");

    for (let i = 0; i < ordem.length; i++) {
      const peca = raiz.locator(`[data-testid="bandeja"] [data-chave="${ordem[i]}"]`);
      const casa = page.getByTestId(`casa-${i}`);
      const a = (await peca.boundingBox())!, b = (await casa.boundingBox())!;
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 });
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
      await page.mouse.up();
      await expect(page.getByTestId(`casa-${i}`).locator(`[data-chave="${ordem[i]}"]`)).toBeVisible(); // arrastou de verdade
    }
    await expect.poll(async () => (await page.getByTestId("sessao").getAttribute("data-rodada")) !== "1" || (await page.getByTestId("sessao").getAttribute("data-motor-atual")) !== "montar", { timeout: 15_000 }).toBe(true);
  });

  test("bolhas: com movimento ligado as bolhas flutuam; com 'reduzir movimento' ficam paradas", async ({ page }) => {
    test.setTimeout(120_000);
    await abrirApp(page);
    await cadastrar(page);
    await liberarMundos(page, ["m2-vogais-caca"]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await irParaNivel(page, 2, "m2-vogais-caca");
    for (let g = 0; g < 10 && (await page.getByTestId("sessao").getAttribute("data-motor-atual")) !== "bolhas"; g++) {
      const raiz = page.locator('[data-motor="cacar"]');
      const alvos = raiz.locator('[data-alvo="true"]');
      const n = await alvos.count();
      for (let i = 0; i < n; i++) await alvos.nth(i).dispatchEvent("click");
      await page.waitForTimeout(900);
    }
    const bolha = page.locator('[data-testid^="bolha-"]').first();
    await expect(bolha).toBeVisible();
    expect(await bolha.evaluate((e) => getComputedStyle(e).animationName)).toBe("subir");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => bolha.evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  });
});

test.describe("áreas de adultos e offline", () => {
  test("responsáveis: portão de adulto, som, nome e apagar progresso", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page, "Ana");
    await semear(page, ["m1-g1-conhecer"]);
    await page.getByRole("link", { name: "Área dos responsáveis" }).click();

    await expect(page.getByTestId("portao")).toBeVisible();
    await expect(page.getByTestId("painel-responsaveis")).toHaveCount(0);
    await page.locator('[data-certa="false"]').first().click(); // resposta errada não abre
    await expect(page.getByTestId("painel-responsaveis")).toHaveCount(0);
    await page.locator('[data-certa="true"]').click();
    await expect(page.getByTestId("painel-responsaveis")).toBeVisible();

    await page.getByTestId("nome-edit").fill("Ana Júlia");
    await page.getByTestId("salvar-nome").click();
    await page.getByTestId("alternar-som").click();
    expect(await page.evaluate(() => localStorage.getItem("mdl-mudo"))).toBe("1");

    await page.reload();
    await page.locator('[data-certa="true"]').click();
    await expect(page.getByTestId("nome-edit")).toHaveValue("Ana Júlia");
    await expect(page.getByRole("button", { name: /Desligado/ })).toBeVisible(); // som desligado lembrado? (a preferência persiste)

    await page.getByTestId("apagar").click();
    await page.getByTestId("apagar-confirmar").click();
    await expect(page.getByTestId("resumo-fases")).toHaveText("0");
  });

  test("OFFLINE: o app abre e um nível inteiro pode ser jogado sem rede", async ({ page, context }) => {
    test.setTimeout(180_000);
    await abrirApp(page);
    await cadastrar(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.waitForFunction(
      async () => !!(await caches.match("/generated/audio/pal-zebra.mp3")) && !!(await caches.match("/generated/images/zebra.webp")) && !!(await caches.match("/generated/content.json")),
      undefined, { timeout: 60_000 },
    );

    await context.setOffline(true);
    await page.goto("/mapa");
    await expect(page.getByTestId("saudacao")).toBeVisible();
    await page.getByTestId("mundo-1").click();
    await limparLog(page);
    await page.getByTestId("nivel-m1-g1-conhecer").click();
    await jogarNivel(page);
    await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "3");
    await context.setOffline(false);
  });
});

test.describe("todas as fases dos mundos 1 a 4", () => {
  // Pesado: roda apenas em um tamanho de tela. Prova que NENHUMA fase tem rodada sem saída.
  test("cada fase pode ser concluída pela interface", async ({ page }, info) => {
    test.skip(info.project.name !== "tablet-800x1280", "executado só no tablet retrato");
    test.setTimeout(30 * 60_000);
    await abrirApp(page);
    await cadastrar(page);
    const todos = await liberarMundos(page); // libera tudo para poder abrir qualquer fase
    const ids = Object.values(todos).flat();
    expect(ids.length).toBeGreaterThanOrEqual(45);

    const motoresVistos = new Set<string>();
    for (const id of ids) {
      const mundo = Number(id[1]);
      await irParaNivel(page, mundo, id);
      const { motores } = await jogarNivel(page);
      motores.forEach((m) => motoresVistos.add(m));
      await expect(page.getByTestId("resultado"), id).toHaveAttribute("data-estrelas", "3");
    }
    expect([...motoresVistos].sort()).toEqual(["apresentar", "bolhas", "cacar", "completar", "contar", "escolher", "explicar", "memoria", "montar"]);
  });
});
