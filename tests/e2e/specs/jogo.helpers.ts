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

/** "rodada/passo" atual: muda a cada passo, mesmo entre rodadas seguidas do mesmo tipo. */
async function posicao(page: Page, raiz: ReturnType<Page["locator"]>): Promise<string> {
  // `getAttribute` ESPERA o elemento aparecer: na troca de tela (fase terminando) a sessão some e
  // a chamada ficaria bloqueada. Por isso só lemos o atributo se o elemento existe agora.
  if (await page.getByTestId("resultado").count()) return "fim";
  const sessao = page.getByTestId("sessao");
  if (!(await sessao.count())) return "transicao";
  const rodada = await sessao.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao");
  const passo = (await raiz.count()) ? await raiz.getAttribute("data-passo", { timeout: 1000 }).catch(() => "-") : "-";
  return `${rodada}/${passo}`;
}

export async function resolver(page: Page, motor: string, errar: boolean) {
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
        const antes = await posicao(page, raiz);
        const correta = (await raiz.getAttribute("data-correta"))!;
        if (errar && k === 0) {
          await raiz.locator(`[data-chave]:not([data-chave="${correta}"])`).first().click();
          await esperar(page);
        }
        await raiz.locator(`[data-chave="${correta}"]`).click();
        try {
          await expect.poll(() => posicao(page, raiz), { timeout: 15_000 }).not.toBe(antes);
        } catch {
          const estado = await page.evaluate(() => ({
            rodada: document.querySelector('[data-testid="sessao"]')?.getAttribute("data-rodada"),
            motorAtual: document.querySelector('[data-testid="sessao"]')?.getAttribute("data-motor-atual"),
            raizBolhas: document.querySelector('[data-motor="bolhas"]')?.getAttribute("data-passo") ?? "ausente",
            audios: ((window as unknown as { __audioLog?: string[] }).__audioLog ?? []).slice(-6),
            bolhas: [...document.querySelectorAll('[data-testid^="bolha-"]')].map((b) => `${b.getAttribute("data-chave")}${(b as HTMLButtonElement).disabled ? "(off)" : ""}`),
            lia: document.querySelector('[data-testid="lia-fala"]')?.textContent ?? "",
            texto: document.body.innerText.replace(/\n+/g, " | ").slice(0, 200),
          }));
          throw new Error(`bolhas travou no passo ${antes} (correta=${correta}, errar=${errar}): ${JSON.stringify(estado)}`);
        }
      }
      return;
    }
    case "explicar": {
      // lição que ENSINA: toca as duas vogais, junta, vê o exemplo e continua (um passo por vez).
      // Resolve só ESTA rodada: se já houver outra lição em seguida, quem chamou a resolve depois.
      const rodada0 = await page.getByTestId("sessao").getAttribute("data-rodada");
      for (let k = 0; k < 8; k++) {
        if (!(await raiz.count()) || (await page.getByTestId("sessao").getAttribute("data-rodada")) !== rodada0) return;
        const antes = await posicao(page, raiz);
        if ((await raiz.getAttribute("data-juntou")) !== "true") {
          await page.getByTestId("vogal-a").click();
          await page.getByTestId("vogal-b").click();
          await page.getByTestId("juntar").click();
        }
        await page.getByTestId("continuar").click();
        await expect.poll(() => posicao(page, raiz), { timeout: 15_000 }).not.toBe(antes);
      }
      return;
    }
    case "falar": {
      await page.getByTestId("pular").click(); // sem microfone nos testes comuns: pular nunca bloqueia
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
    if (await resultado.count()) return { motores, rodadas: motores.length };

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

    try {
      await expect
        .poll(async () => {
          if (await resultado.count()) return "fim";
          if (!(await sessao.count())) return "transicao";
          const r = await sessao.getAttribute("data-rodada", { timeout: 1000 }).catch(() => "transicao");
          const f = await sessao.getAttribute("data-reforco", { timeout: 1000 }).catch(() => "");
          return r + f;
        }, { timeout: 25_000 })
        .not.toBe(indice + String(reforco));
    } catch (e) {
      const estado = await page.evaluate(() => ({
        rodada: document.querySelector('[data-testid="sessao"]')?.getAttribute("data-rodada") ?? "sem-sessao",
        resultado: !!document.querySelector('[data-testid="resultado"]'),
        correta: document.querySelector("[data-correta]")?.getAttribute("data-correta"),
        opcoes: [...document.querySelectorAll("[data-chave]")].map((b) => `${b.getAttribute("data-chave")}${(b as HTMLButtonElement).disabled ? "(off)" : ""}`),
        lia: document.querySelector('[data-testid="lia-fala"]')?.textContent ?? "",
        audios: ((window as unknown as { __audioLog?: string[] }).__audioLog ?? []).slice(-6),
      })).catch(() => ({ erro: "página fechada" }));
      throw new Error(`a rodada ${indice} (${motor}${reforco ? ", reforço" : ""}, instrução '${instrucao}', errar=${!!opts.errar && !reforco}) não avançou em 25 s: ${JSON.stringify(estado)}`);
    }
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
