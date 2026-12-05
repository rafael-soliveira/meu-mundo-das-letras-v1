import { expect, test, type Page } from "@playwright/test";
import { abrirApp, cadastrar, irParaNivel, jogarNivel, lerLog, liberarMundos, limparLog, resolver, semear } from "./jogo.helpers";

/** Joga as rodadas (acertando) até chegar à que tem `motor` (e `instrucao`, se pedida). Não resolve a alvo. */
async function avancarAte(page: Page, alvo: { motor: string; instrucao?: string }) {
  const sessao = page.getByTestId("sessao");
  for (let g = 0; g < 30; g++) {
    await expect(sessao).toBeVisible();
    const motor = await sessao.getAttribute("data-motor-atual");
    const instr = await sessao.getAttribute("data-instrucao");
    if (motor === alvo.motor && (!alvo.instrucao || instr === alvo.instrucao)) {
      await page.waitForTimeout(300);
      return;
    }
    const idx = await sessao.getAttribute("data-rodada");
    await resolver(page, motor!, false);
    await expect
      .poll(async () => ((await page.getByTestId("resultado").count()) ? "fim" : (await sessao.count()) ? await sessao.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao") : "transicao"), { timeout: 20_000 })
      .not.toBe(idx);
  }
  throw new Error(`não achei a rodada ${JSON.stringify(alvo)}`);
}

const cor = (loc: ReturnType<Page["locator"]>) => loc.first().evaluate((e) => getComputedStyle(e).color);

async function novoJogo(page: Page, semeados: string[] = []) {
  await abrirApp(page);
  await cadastrar(page);
  if (semeados.length) await semear(page, semeados);
}

test.describe("layout: nada fica escondido nem quebrado", () => {
  for (const tela of [{ w: 320, h: 568 }, { w: 360, h: 740 }, { w: 412, h: 915 }]) {
    test(`'Toque para ouvir' (letras) em ${tela.w}x${tela.h}: figuras do topo inteiras e carregadas`, async ({ page }) => {
      await page.setViewportSize({ width: tela.w, height: tela.h });
      await novoJogo(page);
      await irParaNivel(page, 1, "m1-g1-conhecer");
      await expect(page.locator('[data-motor="apresentar"]')).toBeVisible();

      const instrucao = (await page.getByTestId("instrucao").boundingBox())!;
      const itens = page.locator('[data-testid^="item-"]');
      expect(await itens.count()).toBe(5);

      // o TOPO do primeiro cartão (onde ficam as 2 primeiras figuras) fica ABAIXO da instrução: não é coberto
      const primeiro = (await itens.first().boundingBox())!;
      expect(primeiro.y, "o 1º cartão não pode ficar atrás da barra da instrução").toBeGreaterThanOrEqual(instrucao.y + instrucao.height - 1);

      // todas as figuras carregaram de verdade (não há ícone quebrado) e estão inteiras
      const imgs = page.locator('[data-motor="apresentar"] img');
      expect(await imgs.count()).toBe(5);
      const estado = await imgs.evaluateAll((els) => els.map((e) => { const i = e as HTMLImageElement; return { ok: i.complete && i.naturalWidth === 256, w: i.getBoundingClientRect().width, h: i.getBoundingClientRect().height }; }));
      for (const [i, s] of estado.entries()) {
        expect(s.ok, `figura ${i} quebrada`).toBe(true);
        expect(s.w, `figura ${i} comprimida`).toBeGreaterThan(40);
      }

      // e o botão "Continuar" é alcançável (rola se for preciso)
      for (let i = 0; i < 5; i++) await itens.nth(i).click();
      await page.getByTestId("continuar").scrollIntoViewIfNeeded();
      await expect(page.getByTestId("continuar")).toBeEnabled();
    });
  }

  test("se uma figura não carregar, aparece o texto (nunca um ícone quebrado)", async ({ page }) => {
    await abrirApp(page);
    await page.route("**/generated/images/abacaxi.webp", (r) => r.abort());
    await cadastrar(page);
    await irParaNivel(page, 1, "m1-g1-conhecer");
    await expect(page.locator('[data-motor="apresentar"]')).toBeVisible();
    const quebradas = await page.locator('[data-motor="apresentar"] img').evaluateAll((els) => els.filter((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth === 0).length);
    expect(quebradas, "nenhum <img> quebrado visível").toBe(0);
    await expect(page.locator('[data-testid="item-letra:a:ambas"] [role="img"]')).toContainText(/abacaxi/i);
  });

  for (const tela of [{ w: 320, h: 568 }, { w: 360, h: 740 }, { w: 412, h: 915 }]) {
    test(`bolhas em movimento NÃO transbordam em ${tela.w}x${tela.h}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: tela.w, height: tela.h });
      await novoJogo(page);
      await irParaNivel(page, 1, "m1-g1-conhecer");
      await avancarAte(page, { motor: "bolhas" });
      await page.emulateMedia({ reducedMotion: "no-preference" }); // movimento LIGADO, como no celular

      const campo = (await page.getByTestId("campo-bolhas").boundingBox())!;
      const bolhas = page.locator('[data-testid^="bolha-"]');
      expect(await bolhas.count()).toBeGreaterThanOrEqual(3);
      for (let amostra = 0; amostra < 6; amostra++) {
        const caixas = await bolhas.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width }; }));
        for (const c of caixas) {
          expect(c.l, `bolha passou da borda esquerda (${tela.w}px)`).toBeGreaterThanOrEqual(campo.x - 1);
          expect(c.r, `bolha passou da borda direita (${tela.w}px)`).toBeLessThanOrEqual(campo.x + campo.width + 1);
          expect(c.r, "bolha fora da tela").toBeLessThanOrEqual(tela.w);
          expect(c.w, "bolha pequena demais para o dedo").toBeGreaterThanOrEqual(60);
        }
        await page.waitForTimeout(900); // as bolhas sobem: confere em vários momentos do movimento
      }
      const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      expect(sw, "rolagem horizontal").toBeLessThanOrEqual(iw);
    });
  }
});

test.describe("cores de destaque e redação das atividades", () => {
  test("'Com qual letra a palavra começa?': a palavra vem ESCRITA ao lado da figura, em outra cor", async ({ page }) => {
    test.setTimeout(120_000);
    await novoJogo(page, ["m1-g1-conhecer", "m1-g1-formas"]);
    await irParaNivel(page, 1, "m1-g1-palavras");
    await avancarAte(page, { motor: "escolher", instrucao: "letra-inicial" });

    const legenda = page.getByTestId("legenda");
    await expect(legenda).toBeVisible();
    const palavra = (await legenda.innerText()).trim();
    expect(palavra).toMatch(/^[A-ZÀ-Ú]{3,}$/); // a palavra escrita (ex.: CASA)
    const figura = page.locator('[data-testid="prompt"] img');
    await expect(figura).toHaveAttribute("alt", palavra); // a figura é exatamente a palavra escrita

    // ao lado (mesma linha), não empilhada longe da figura
    const f = (await figura.boundingBox())!, l = (await legenda.boundingBox())!;
    expect(Math.abs(f.y + f.height / 2 - (l.y + l.height / 2))).toBeLessThan(f.height / 2);
    expect(l.x).toBeGreaterThanOrEqual(f.x + f.width - 1);

    // cor DIFERENTE da das letras-resposta
    const corLegenda = await cor(legenda);
    const corOpcao = await cor(page.locator('[data-testid^="opcao-"] span.font-extrabold'));
    expect(corLegenda).not.toBe(corOpcao);
  });

  test("'Encontre a letra igual': a letra pedida aparece em destaque, em outra cor", async ({ page }) => {
    await novoJogo(page);
    await irParaNivel(page, 1, "m1-g1-conhecer");
    await avancarAte(page, { motor: "cacar" });
    const corAlvo = await cor(page.locator('[data-testid="alvo"] span.font-extrabold'));
    const corCelula = await cor(page.locator('[data-testid^="celula-"] span.font-extrabold'));
    expect(corAlvo).not.toBe(corCelula);
    await expect(page.getByTestId("instrucao")).toHaveText("Encontre a letra igual.");
  });

  test("minúscula/maiúscula: nova redação, letra do prompt em outra cor, nos dois sentidos", async ({ page }) => {
    test.setTimeout(120_000);
    await novoJogo(page, ["m1-g1-conhecer"]);
    await irParaNivel(page, 1, "m1-g1-formas");

    await avancarAte(page, { motor: "escolher", instrucao: "letra-minuscula" });
    await expect(page.getByTestId("instrucao")).toHaveText("Encontre a letra minúscula.");
    const mostrada = (await page.locator('[data-testid="prompt"] span.font-extrabold').innerText()).trim();
    expect(mostrada).toBe(mostrada.toUpperCase()); // vê a maiúscula...
    expect(await cor(page.locator('[data-testid="prompt"] span.font-extrabold'))).not.toBe(await cor(page.locator('[data-testid^="opcao-"] span.font-extrabold')));
    for (const t of await page.locator('[data-testid^="opcao-"]').allInnerTexts()) expect(t.trim()).toBe(t.trim().toLowerCase()); // ...e acha entre minúsculas

    const sessao = page.getByTestId("sessao");
    await resolver(page, "escolher", false);
    await expect.poll(async () => await sessao.getAttribute("data-rodada")).not.toBe("0");
    await avancarAte(page, { motor: "escolher", instrucao: "letra-maiuscula" });
    await expect(page.getByTestId("instrucao")).toHaveText("Encontre a letra maiúscula.");
    for (const t of await page.locator('[data-testid^="opcao-"]').allInnerTexts()) expect(t.trim()).toBe(t.trim().toUpperCase());
  });

  test("a instrução FALADA também diz 'minúscula' (áudio novo, não o antigo)", async ({ page }) => {
    await novoJogo(page, ["m1-g1-conhecer"]);
    await irParaNivel(page, 1, "m1-g1-formas");
    await avancarAte(page, { motor: "escolher", instrucao: "letra-minuscula" });
    expect(await lerLog(page)).toContain("instr-letra-minuscula");
    const tamanho = await page.evaluate(async () => (await (await fetch("/generated/audio/instr-letra-minuscula.mp3")).arrayBuffer()).byteLength);
    const antigo = await page.evaluate(async () => (await (await fetch("/generated/audio/instr-letra-maiuscula.mp3")).arrayBuffer()).byteLength);
    expect(tamanho).toBeGreaterThan(2000);
    expect(antigo).toBeGreaterThan(2000);
  });
});

test.describe("lição preliminar do encontro vocálico", () => {
  test("a lição vem ANTES das práticas e as práticas só abrem depois dela", async ({ page }) => {
    await abrirApp(page);
    await cadastrar(page);
    const todos = await liberarMundos(page, ["m2-enc-intro", "m2-enc-1", "m2-enc-2", "m2-enc-3"]);
    const ids = todos[2];
    expect(ids.indexOf("m2-enc-intro")).toBeGreaterThan(-1);
    expect(ids.indexOf("m2-enc-intro")).toBeLessThan(ids.indexOf("m2-enc-1"));

    await page.goto("/mundo/2");
    await expect(page.getByTestId("nivel-m2-enc-intro")).toHaveAttribute("data-estado", "livre");
    await expect(page.getByTestId("nivel-m2-enc-1")).toHaveAttribute("data-estado", "travado"); // só depois da lição
  });

  test("ensina: toca as duas vogais, junta, ouve o som novo e vê a palavra com o encontro destacado", async ({ page }) => {
    test.setTimeout(150_000);
    await abrirApp(page);
    await cadastrar(page);
    await liberarMundos(page, ["m2-enc-intro"]);
    await irParaNivel(page, 2, "m2-enc-intro");

    const lição = page.locator('[data-motor="explicar"]');
    await expect(lição).toBeVisible();
    await expect(page.getByTestId("instrucao")).toContainText("duas vogais ficam juntas");
    // a explicação e o pedido para tocar são FALADOS
    await expect.poll(async () => (await lerLog(page)).slice(0, 2)).toEqual(["instr-encontro-explica", "instr-encontro-junte"]);

    const juntar = page.getByTestId("juntar");
    await expect(juntar).toBeDisabled(); // não dá para juntar sem ter ouvido as duas
    await page.getByTestId("vogal-a").click();
    await expect(juntar).toBeDisabled();
    await page.getByTestId("vogal-b").click();
    await expect(juntar).toBeEnabled();

    await limparLog(page);
    await juntar.click();
    await expect(page.getByTestId("juntas")).toContainText("AI");
    await expect(page.getByTestId("vogais")).toHaveCount(0); // as duas viraram uma só

    // o encontro aparece destacado dentro da palavra de exemplo (PAPAI)
    const palavra = page.getByTestId("palavra-destacada");
    await expect(palavra).toHaveText("PAPAI");
    const destacadas = await palavra.locator("span").evaluateAll((els) => els.filter((e) => e.className.includes("underline")).map((e) => e.textContent).join(""));
    expect(destacadas).toBe("AI");
    expect(await cor(palavra.locator("span").nth(3))).not.toBe(await cor(palavra.locator("span").nth(0))); // AI em outra cor que PAP

    // o som novo e depois a palavra são falados, nesta ordem
    await expect.poll(async () => await lerLog(page)).toEqual(["enc-ai", "pal-papai"]);

    await page.getByTestId("continuar").click();
    await expect(lição).toHaveAttribute("data-passo", /.*/);
  });

  test("a lição NÃO vale estrela: o nível termina com as estrelas só das perguntas de conferência", async ({ page }) => {
    test.setTimeout(150_000);
    await abrirApp(page);
    await cadastrar(page);
    await liberarMundos(page, ["m2-enc-intro"]);
    await irParaNivel(page, 2, "m2-enc-intro");
    const { motores } = await jogarNivel(page);
    const primeiraPergunta = motores.indexOf("escolher");
    expect(primeiraPergunta).toBeGreaterThan(0); // começa ENSINANDO...
    expect(motores.slice(0, primeiraPergunta).every((m) => m === "explicar")).toBe(true);
    // ...e só depois confere: 2 perguntas de escolha + 1 rodada de bolhas (nada de explicar de novo)
    const conferencia = motores.slice(primeiraPergunta);
    expect(conferencia.every((m) => m === "escolher" || m === "bolhas")).toBe(true);
    expect(conferencia.filter((m) => m === "escolher")).toHaveLength(2);
    expect(conferencia.filter((m) => m === "bolhas")).toHaveLength(1);
    await expect(page.getByTestId("resultado")).toHaveAttribute("data-estrelas", "3");
    const total = await page.getByText(/de primeira/).innerText();
    expect(total).toMatch(/^3 de 3 de primeira/); // 3 perguntas pontuadas; as lições não entram na conta
  });
});

/** Id do áudio da letra/vogal/sílaba pela chave da opção ("letra:b:maiuscula" -> "letra-nome-b"). */
const audioDaOpcao = (chave: string) => {
  const [tipo, id] = chave.split(":");
  return tipo === "letra" ? `letra-nome-${id}` : tipo === "vogal" ? `vogal-${id}` : tipo === "enc" ? `enc-${id}` : `sil-${id}`;
};

/** Registra todo texto que passa pelo balão de fala da Lia (o "Muito bem!" dura milissegundos). */
async function vigiarBalaoDaLia(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __balao: string[] };
    w.__balao = [];
    new MutationObserver(() => {
      const t = document.querySelector('[data-testid="lia-fala"]')?.textContent;
      if (t && w.__balao[w.__balao.length - 1] !== t) w.__balao.push(t);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}
const balao = (page: Page) => page.evaluate(() => (window as unknown as { __balao: string[] }).__balao);

const rodadaAtual = async (page: Page) => {
  if (await page.getByTestId("resultado").count()) return "fim";
  const s = page.getByTestId("sessao");
  if (!(await s.count())) return "transicao";
  const r = await s.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao");
  const passo = page.locator('[data-motor="bolhas"]');
  return `${r}/${(await passo.count()) ? await passo.getAttribute("data-passo", { timeout: 1000 }).catch(() => "-") : "-"}`;
};

test.describe('"Muito bem!" ao acertar: nada de repetir a letra', () => {
  test("'Toque na letra que você ouviu': acertar toca SÓ 'Muito bem!' e a letra não é repetida", async ({ page }) => {
    await novoJogo(page);
    await irParaNivel(page, 1, "m1-g1-conhecer");
    await avancarAte(page, { motor: "escolher", instrucao: "toque-letra" });
    await vigiarBalaoDaLia(page);

    const antes = await rodadaAtual(page);
    const correta = (await page.locator('[data-motor="escolher"]').getAttribute("data-correta"))!;
    await limparLog(page);
    await page.locator(`[data-chave="${correta}"]`).click();
    await expect.poll(() => rodadaAtual(page), { timeout: 15_000 }).not.toBe(antes);

    const log = await lerLog(page);
    const inicioDaProxima = log.findIndex((id) => id.startsWith("instr-"));
    const doAcerto = inicioDaProxima >= 0 ? log.slice(0, inicioDaProxima) : log;
    expect(doAcerto, "entre o acerto e a próxima atividade toca só o 'Muito bem!'").toEqual(["fala-ac-8"]);
    expect(doAcerto).not.toContain(audioDaOpcao(correta)); // a letra NÃO é repetida
    expect(await balao(page)).toContain("Muito bem!"); // e o balão da Lia mostra o texto
  });

  test("Bolhas: CADA bolha certa toca só 'Muito bem!' e a letra não é repetida", async ({ page }) => {
    test.setTimeout(90_000);
    await novoJogo(page);
    await irParaNivel(page, 1, "m1-g1-conhecer");
    await avancarAte(page, { motor: "bolhas" });
    await vigiarBalaoDaLia(page);

    const raiz = page.locator('[data-motor="bolhas"]');
    let passos = 0;
    for (let k = 0; k < 6 && (await raiz.count()); k++) {
      const antes = await rodadaAtual(page);
      const correta = (await raiz.getAttribute("data-correta"))!;
      await limparLog(page);
      await raiz.locator(`[data-chave="${correta}"]`).click();
      await expect.poll(() => rodadaAtual(page), { timeout: 15_000 }).not.toBe(antes);
      passos++;

      const log = await lerLog(page);
      // só o trecho do ACERTO: a próxima atividade pode perguntar a mesma letra e isso não conta
      const inicioDaProxima = log.findIndex((id) => id.startsWith("instr-"));
      const doAcerto = inicioDaProxima >= 0 ? log.slice(0, inicioDaProxima) : log;
      expect(doAcerto[0], `passo ${k}: a 1ª fala depois de acertar é o 'Muito bem!'`).toBe("fala-ac-8");
      expect(doAcerto, `passo ${k}: a letra certa não é repetida`).not.toContain(audioDaOpcao(correta));
    }
    expect(passos).toBeGreaterThanOrEqual(3);
    expect(await balao(page)).toContain("Muito bem!");
  });

  test("'Com qual letra a palavra começa?' e 'letra minúscula/maiúscula' também: só 'Muito bem!'", async ({ page }) => {
    test.setTimeout(150_000);
    await novoJogo(page, ["m1-g1-conhecer", "m1-g1-formas"]);
    for (const [nivel, instrucao] of [["m1-g1-formas", "letra-minuscula"], ["m1-g1-formas", "letra-maiuscula"], ["m1-g1-palavras", "letra-inicial"]] as const) {
      await irParaNivel(page, 1, nivel);
      await avancarAte(page, { motor: "escolher", instrucao });
      const antes = await rodadaAtual(page);
      const correta = (await page.locator('[data-motor="escolher"]').getAttribute("data-correta"))!;
      await limparLog(page);
      await page.locator(`[data-chave="${correta}"]`).click();
      await expect.poll(() => rodadaAtual(page), { timeout: 15_000 }).not.toBe(antes);
      const log = await lerLog(page);
      const inicioDaProxima = log.findIndex((id) => id.startsWith("instr-"));
      const doAcerto = inicioDaProxima >= 0 ? log.slice(0, inicioDaProxima) : log;
      expect(doAcerto, `${instrucao}: só o 'Muito bem!'`).toEqual(["fala-ac-8"]);
      expect(doAcerto, `${instrucao}: a letra não é repetida`).not.toContain(audioDaOpcao(correta));
      await page.goto("/mapa");
    }
  });

  test("'Encontre a letra igual': ao achar a última, só 'Muito bem!' (a letra não é repetida)", async ({ page }) => {
    test.setTimeout(90_000);
    await novoJogo(page);
    await irParaNivel(page, 1, "m1-g1-conhecer");
    await avancarAte(page, { motor: "cacar" });
    const antes = await rodadaAtual(page);
    const alvos = page.locator('[data-testid^="celula-"][data-alvo="true"]');
    const n = await alvos.count();
    expect(n).toBeGreaterThanOrEqual(3);
    for (let k = 0; k < n - 1; k++) await alvos.nth(k).click(); // as primeiras (cada toque é só festa)
    await limparLog(page);
    await alvos.nth(n - 1).click();
    await expect.poll(() => rodadaAtual(page), { timeout: 15_000 }).not.toBe(antes);
    const log = await lerLog(page);
    // a caça é a ÚLTIMA rodada: depois do acerto vem a fala de conquista da fase ("fala-cq-*"), que não conta
    const fim = log.findIndex((id) => id.startsWith("instr-") || id.startsWith("fala-cq"));
    const doAcerto = fim >= 0 ? log.slice(0, fim) : log;
    expect(doAcerto).toEqual(["fala-ac-8"]);
  });

  test("'Qual letra está faltando?': card com o alfabeto completo no topo e só 'Muito bem!' ao acertar", async ({ page }) => {
    test.setTimeout(120_000);
    await novoJogo(page, ["m1-g1-conhecer", "m1-g1-formas", "m1-g1-palavras"]);
    await irParaNivel(page, 1, "m1-g2-conhecer");
    await avancarAte(page, { motor: "escolher", instrucao: "letra-falta" });

    const card = page.getByTestId("alfabeto");
    await expect(card).toBeVisible();
    await expect(card.locator("li")).toHaveText("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
    // o card fica NO TOPO da atividade, acima da pergunta e das opções
    const caixaCard = (await card.boundingBox())!;
    expect(caixaCard.y).toBeLessThan((await page.getByTestId("prompt").boundingBox())!.y);
    expect(caixaCard.y + caixaCard.height).toBeLessThanOrEqual((await page.locator('[data-testid^="opcao-"]').first().boundingBox())!.y);
    // as duas letras do enunciado ("B _ D") aparecem destacadas no alfabeto
    const enunciado = (await page.getByTestId("prompt").innerText()).trim().split(/\s+/);
    const destacadas = await card.locator("li.text-fuchsia-600").allInnerTexts();
    expect(destacadas).toEqual([enunciado[0], enunciado[2]]);
    // sem rolagem lateral e sem rolagem vertical (cabe na tela)
    expect(await page.locator("main").first().evaluate((m) => m.scrollHeight - m.clientHeight)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    const antes = await rodadaAtual(page);
    const correta = (await page.locator('[data-motor="escolher"]').getAttribute("data-correta"))!;
    await limparLog(page);
    await page.locator(`[data-chave="${correta}"]`).click();
    await expect.poll(() => rodadaAtual(page), { timeout: 15_000 }).not.toBe(antes);
    const log = await lerLog(page);
    const inicioDaProxima = log.findIndex((id) => id.startsWith("instr-"));
    const doAcerto = inicioDaProxima >= 0 ? log.slice(0, inicioDaProxima) : log;
    expect(doAcerto).toEqual(["fala-ac-8"]);
  });

  test("sílabas continuam repetindo o som (só as tarefas de LETRA mudaram)", async ({ page }) => {
    test.setTimeout(120_000);
    await novoJogo(page);
    await liberarMundos(page, ["m3-fam-bc"]);
    await irParaNivel(page, 3, "m3-fam-bc");
    await avancarAte(page, { motor: "escolher", instrucao: "toque-silaba" });
    const antes = await rodadaAtual(page);
    const correta = (await page.locator('[data-motor="escolher"]').getAttribute("data-correta"))!;
    await limparLog(page);
    await page.locator(`[data-chave="${correta}"]`).click();
    await expect.poll(() => rodadaAtual(page), { timeout: 15_000 }).not.toBe(antes);
    const log = await lerLog(page);
    const inicioDaProxima = log.findIndex((id) => id.startsWith("instr-"));
    const doAcerto = inicioDaProxima >= 0 ? log.slice(0, inicioDaProxima) : log;
    expect(doAcerto[0]).toBe(audioDaOpcao(correta)); // a sílaba é repetida primeiro
  });
});

test.describe("sem autorização, nada de microfone", () => {
  test("por padrão nenhuma atividade de falar aparece (os responsáveis precisam ligar)", async ({ page }) => {
    await novoJogo(page);
    await irParaNivel(page, 1, "m1-g1-conhecer");
    const { motores } = await jogarNivel(page);
    expect(motores).not.toContain("falar");
    expect(await page.evaluate(() => localStorage.getItem("mdl-voz"))).not.toBe("1");
  });
});
