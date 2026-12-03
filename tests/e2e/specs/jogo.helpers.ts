import { expect, type Page } from "@playwright/test";

/** Abre o app do zero. `rapido`: os áudios não esperam terminar (lógica idêntica), só para testes longos. */
export async function abrirApp(page: Page, { rapido = true }: { rapido?: boolean } = {}) {
  if (rapido) await page.addInitScript(() => localStorage.setItem("mdl-rapido", "1"));
  await page.goto("/");
}

export async function cadastrar(page: Page, nome = "Maria") {
  await page.getByTestId("jogar").click();
  await page.getByTestId("nome").fill(nome);
  await page.getByTestId("comecar").click();
  await expect(page.getByTestId("saudacao")).toHaveText(`Oi, ${nome}!`);
}

/** Marca níveis como concluídos direto no IndexedDB (atalho de teste para chegar a um nível). */
export async function semear(page: Page, ids: string[], estrelas = 3) {
  await page.evaluate(
    async ({ ids, estrelas }) => {
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open("mundo-das-letras");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      const tx = db.transaction("niveis", "readwrite");
      for (const id of ids) tx.objectStore("niveis").put({ id, concluido: true, melhorEstrelas: estrelas, tentativas: 1, ultimaVez: Date.now() });
      await new Promise<void>((res) => (tx.oncomplete = () => res()));
      db.close();
    },
    { ids, estrelas },
  );
}

/** Descobre os ids de todos os níveis dos mundos 1-4 e os libera (exceto os de `manter`). */
export async function liberarMundos(page: Page, manter: string[] = []): Promise<Record<number, string[]>> {
  const todos: Record<number, string[]> = {};
  for (const m of [1, 2, 3, 4]) {
    await page.goto(`/mundo/${m}`);
    await expect(page.locator('[data-testid^="nivel-"]').first()).toBeVisible();
    const ids = await page.locator('[data-testid^="nivel-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.slice(6)));
    todos[m] = ids;
    await semear(page, ids.filter((id) => !manter.includes(id)));
  }
  return todos;
}

export const lerLog = (page: Page) => page.evaluate(() => ((window as unknown as { __audioLog?: string[] }).__audioLog ?? []).slice());
/** Zera o registro de áudios. Chame ANTES de entrar numa fase (a 1ª instrução toca na hora). */
export const limparLog = (page: Page) => page.evaluate(() => void ((window as unknown as { __audioLog?: string[] }).__audioLog = []));

interface Opcoes {
  /** erra de propósito uma vez em cada rodada (para testar dicas e reforço) */
  errar?: boolean;
  /** chamado no início de cada rodada */
  aoRodada?: (info: { motor: string; indice: number; instrucao: string; reforco: boolean }) => Promise<void>;
}

async function esperar(page: Page, ms = 350) {
  await page.waitForTimeout(ms);
}

async function resolver(page: Page, motor: string, errar: boolean) {
  const raiz = page.locator(`[data-motor="${motor}"]`);
  switch (motor) {
    case "apresentar": {
      const itens = page.locator('[data-testid^="item-"]');
      const n = await itens.count();
      for (let i = 0; i < n; i++) await itens.nth(i).click();
      await page.getByTestId("continuar").click();
      return;
    }
    case "escolher":
    case "completar": {
      const correta = (await raiz.getAttribute("data-correta"))!;
      if (errar) {
        await raiz.locator(`[data-chave]:not([data-chave="${correta}"])`).first().click();
        await esperar(page);
      }
      await raiz.locator(`[data-chave="${correta}"]`).click();
      return;
    }
    case "contar": {
      const correta = (await raiz.getAttribute("data-correta"))!;
      if (errar) {
        await raiz.locator(`[data-testid^="numero-"]:not([data-testid="numero-${correta}"])`).first().click();
        await esperar(page, 500);
      }
      await page.getByTestId(`numero-${correta}`).click();
      return;
    }
    case "memoria": {
      const pares: [string, string][] = JSON.parse((await raiz.getAttribute("data-pares"))!);
      if (errar && pares.length >= 2) {
        await page.getByTestId(`carta-${pares[0][0]}`).click();
        await page.getByTestId(`carta-${pares[1][0]}`).click();
        await esperar(page, 1500); // desvira sozinho, sem penalidade
      }
      for (const [a, b] of pares) {
        await page.getByTestId(`carta-${a}`).click();
        await page.getByTestId(`carta-${b}`).click();
        await esperar(page, 120);
      }
      return;
    }
    case "cacar": {
      if (errar) {
        await raiz.locator('[data-alvo="false"]').first().click();
        await esperar(page, 450);
      }
      const alvos = raiz.locator('[data-alvo="true"]');
      const n = await alvos.count();
      for (let i = 0; i < n; i++) await alvos.nth(i).click();
      return;
    }
    case "montar": {
      const ordem = (await raiz.getAttribute("data-ordem"))!.split("|");
      if (errar && ordem.length >= 2) {
        for (const k of [...ordem].reverse()) await raiz.locator(`[data-testid="bandeja"] [data-chave="${k}"]`).click();
        await esperar(page, 600);
      }
      for (const k of ordem) {
        const naBandeja = raiz.locator(`[data-testid="bandeja"] [data-chave="${k}"]`);
        if (await naBandeja.count()) await naBandeja.click();
      }
      return;
    }
    case "bolhas": {
      for (let k = 0; k < 14; k++) {
        if (!(await raiz.count())) return;
        const passo = await raiz.getAttribute("data-passo");
        const correta = (await raiz.getAttribute("data-correta"))!;
        if (errar && k === 0) {
          await raiz.locator(`[data-chave]:not([data-chave="${correta}"])`).first().click();
          await esperar(page);
        }
        await raiz.locator(`[data-chave="${correta}"]`).click();
        await expect.poll(async () => ((await raiz.count()) ? await raiz.getAttribute("data-passo") : "fim"), { timeout: 15_000 }).not.toBe(passo);
      }
      return;
    }
    default:
      throw new Error(`motor desconhecido: ${motor}`);
  }
}

/** Joga um nível inteiro pela interface, até a tela de resultado. */
export async function jogarNivel(page: Page, opts: Opcoes = {}): Promise<{ motores: string[]; rodadas: number }> {
  const sessao = page.getByTestId("sessao");
  const resultado = page.getByTestId("resultado");
  const motores: string[] = [];
  let marcador = 0; // o chamador limpou o log antes de entrar na fase

  for (let guarda = 0; guarda < 40; guarda++) {
    await expect(sessao.or(resultado)).toBeVisible({ timeout: 20_000 });
    if (await resultado.isVisible()) return { motores, rodadas: motores.length };

    const motor = (await sessao.getAttribute("data-motor-atual"))!;
    const indice = (await sessao.getAttribute("data-rodada"))!;
    const instrucao = (await sessao.getAttribute("data-instrucao"))!;
    const reforco = (await sessao.getAttribute("data-reforco")) === "true";
    motores.push(motor);

    // a instrução é FALADA (áudio) em toda atividade, além de escrita na tela
    await expect.poll(async () => (await lerLog(page)).slice(marcador).includes(`instr-${instrucao}`), { timeout: 5000, message: `instrução falada de ${motor}` }).toBe(true);
    await expect(page.getByTestId("instrucao")).not.toBeEmpty();

    // Ponto de partida da PRÓXIMA rodada: medido antes de resolver esta (a instrução desta já foi
    // registrada). Medir depois seria corrida: "Continuar" avança e fala a próxima instrução na hora.
    const proximoMarcador = (await lerLog(page)).length;
    await opts.aoRodada?.({ motor, indice: Number(indice), instrucao, reforco });
    await resolver(page, motor, !!opts.errar && !reforco);
    marcador = proximoMarcador;

    await expect
      .poll(async () => ((await resultado.isVisible()) ? "fim" : (await sessao.getAttribute("data-rodada").catch(() => "fim")) + (await sessao.getAttribute("data-reforco").catch(() => ""))), { timeout: 25_000 })
      .not.toBe(indice + String(reforco));
  }
  throw new Error("o nível não terminou em 40 rodadas");
}

export async function irParaNivel(page: Page, mundo: number, nivelId: string) {
  await page.goto(`/mundo/${mundo}`);
  await expect(page.getByTestId(`nivel-${nivelId}`)).toBeEnabled();
  await limparLog(page);
  await page.getByTestId(`nivel-${nivelId}`).click();
  await expect(page.getByTestId("sessao")).toBeVisible();
}
