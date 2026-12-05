import { beforeEach, describe, expect, it } from "vitest";
import { db, recriarBancoParaTeste, type ProgressoNivel } from "@/db/db";
import { useApp } from "@/db/store";
import { calcularEstrelas, estadoDosNiveis, liberaProximo, nivelDominado, scrishDoNivel } from "./progresso";

const prog = (o: Partial<ProgressoNivel> = {}): ProgressoNivel => ({ id: "x", concluido: true, melhorEstrelas: 2, tentativas: 1, ultimaVez: 0, ...o });

describe("liberar todas as fases (responsáveis)", () => {
  it("com tudo liberado, nenhuma fase fica travada, mesmo sem progresso", () => {
    const niveis = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(estadoDosNiveis(niveis, {}, true, true).map((s) => s.liberado)).toEqual([true, true, true]);
    expect(estadoDosNiveis(niveis, {}, true, false).map((s) => s.liberado)).toEqual([true, false, false]);
    // mundo ainda fechado continua fechado (quem libera mundos é a tela)
    expect(estadoDosNiveis(niveis, {}, false, true).map((s) => s.liberado)).toEqual([false, false, false]);
  });
});

describe("estrelas", () => {
  it("90%+ => 3, 70%+ => 2, senão 1 (concluir sempre dá ao menos 1)", () => {
    expect(calcularEstrelas(10, 10)).toBe(3);
    expect(calcularEstrelas(9, 10)).toBe(3);
    expect(calcularEstrelas(7, 10)).toBe(2);
    expect(calcularEstrelas(6, 10)).toBe(1);
    expect(calcularEstrelas(0, 10)).toBe(1);
  });
  it("nível só de apresentação não pune", () => expect(calcularEstrelas(0, 0)).toBe(3));
});

describe("desbloqueio por domínio (não por dias)", () => {
  it("dominado = concluído com 2+ estrelas", () => {
    expect(nivelDominado(prog({ melhorEstrelas: 2 }))).toBe(true);
    expect(nivelDominado(prog({ melhorEstrelas: 1 }))).toBe(false);
    expect(nivelDominado(undefined)).toBe(false);
  });

  it("libera o próximo com 2+ estrelas", () => expect(liberaProximo(prog({ melhorEstrelas: 3 }))).toBe(true));
  it("com 1 estrela NÃO libera na primeira vez: pede mais prática", () => expect(liberaProximo(prog({ melhorEstrelas: 1, tentativas: 1 }))).toBe(false));
  it("mas não prende a criança: libera na segunda vez concluído", () => expect(liberaProximo(prog({ melhorEstrelas: 1, tentativas: 2 }))).toBe(true));
  it("nível não concluído nunca libera", () => expect(liberaProximo(prog({ concluido: false, melhorEstrelas: 0, tentativas: 0 }))).toBe(false));

  it("trilha: só o 1º nível abre num mundo liberado; os outros dependem do anterior", () => {
    const niveis = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const st = estadoDosNiveis(niveis, { a: prog({ id: "a", melhorEstrelas: 3 }), b: prog({ id: "b", melhorEstrelas: 1, tentativas: 1 }) }, true);
    expect(st.map((s) => s.liberado)).toEqual([true, true, false]);
    expect(estadoDosNiveis(niveis, {}, true).map((s) => s.liberado)).toEqual([true, false, false]);
    expect(estadoDosNiveis(niveis, {}, false).map((s) => s.liberado)).toEqual([false, false, false]);
  });
});

describe("scrish", () => {
  it("1 por acerto de primeira + 3 por estrela, nunca negativo", () => {
    expect(scrishDoNivel(8, 3)).toBe(17);
    expect(scrishDoNivel(0, 1)).toBe(3);
    expect(scrishDoNivel(-5, 1)).toBeGreaterThanOrEqual(0);
  });
});

describe("persistência (IndexedDB)", () => {
  beforeEach(async () => {
    recriarBancoParaTeste(`teste-${Math.random()}`);
    useApp.getState()._reiniciar();
    await useApp.getState().iniciar();
  });

  it("salva o nome limpo e o recupera ao reiniciar o app", async () => {
    await useApp.getState().salvarNome("  Maria   Clara  ");
    expect(useApp.getState().perfil?.nome).toBe("Maria Clara");
    useApp.getState()._reiniciar();
    await useApp.getState().iniciar();
    expect(useApp.getState().perfil?.nome).toBe("Maria Clara");
  });

  it("conclusão grava nível, estrelas, tentativas e Scrish; sobrevive a reiniciar", async () => {
    const r = await useApp.getState().registrarConclusao({ nivelId: "m1-g1-conhecer", estrelas: 2, acertosPrimeira: 5 });
    expect(r.scrishGanhos).toBe(5 + 6);
    useApp.getState()._reiniciar();
    await useApp.getState().iniciar();
    const s = useApp.getState();
    expect(s.niveis["m1-g1-conhecer"]).toMatchObject({ concluido: true, melhorEstrelas: 2, tentativas: 1 });
    expect(s.scrish).toBe(11);
  });

  it("repetir com pior desempenho NÃO reduz as estrelas nem o Scrish", async () => {
    const st = useApp.getState();
    await st.registrarConclusao({ nivelId: "n", estrelas: 3, acertosPrimeira: 8 });
    const antes = useApp.getState().scrish;
    await st.registrarConclusao({ nivelId: "n", estrelas: 1, acertosPrimeira: 2 });
    expect(useApp.getState().niveis.n.melhorEstrelas).toBe(3);
    expect(useApp.getState().niveis.n.tentativas).toBe(2);
    expect(useApp.getState().scrish).toBeGreaterThan(antes); // só soma
    const creditos = await db.ledger.toArray();
    expect(creditos.every((c) => c.valor >= 0)).toBe(true); // o livro-razão só tem créditos
  });

  it("registra cada tentativa para o motor adaptativo", async () => {
    await useApp.getState().registrarTentativas([
      { skill: "sil:ba", acertouPrimeira: true, chute: 0.33, nivelId: "m3-fam-bc", motor: "escolher" },
      { skill: "sil:be", acertouPrimeira: false, chute: 0.33, nivelId: "m3-fam-bc", motor: "escolher" },
    ]);
    const t = await db.tentativas.toArray();
    expect(t).toHaveLength(2);
    expect(t.map((x) => x.skill)).toEqual(["sil:ba", "sil:be"]);
  });

  it("apagar progresso zera tudo menos o nome", async () => {
    await useApp.getState().salvarNome("Ana");
    await useApp.getState().registrarConclusao({ nivelId: "n", estrelas: 3, acertosPrimeira: 8 });
    await useApp.getState().apagarProgresso();
    const s = useApp.getState();
    expect(s.niveis).toEqual({});
    expect(s.scrish).toBe(0);
    expect(s.perfil?.nome).toBe("Ana");
    expect(await db.niveis.count()).toBe(0);
  });
});
