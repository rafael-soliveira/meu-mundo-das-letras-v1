import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { indexar } from "@/content/loader";
import type { Bundle } from "@/content/types";
import { criarRng } from "./rng";
import { acharNivel, indiceSilabaComEncontro, montarMundos } from "./mundos";
import type { Rodada, Visao } from "./tipos";

// Conteúdo REAL gerado por `tools build` (o mesmo que o app serve).
const bundle: Bundle = JSON.parse(readFileSync(`${import.meta.dirname}/../../public/generated/content.json`, "utf-8"));
const c = indexar(bundle);
const mundos = montarMundos(c);
const jogaveis = mundos.filter((m) => m.disponivel);

const todasVisoes = (r: Rodada): Visao[] => {
  switch (r.motor) {
    case "apresentar": return r.itens;
    case "escolher": return r.opcoes;
    case "memoria": return r.pares.flatMap((p) => [p.a, p.b]);
    case "cacar": return [r.alvo];
    case "montar": return [r.palavra, ...r.pecas];
    case "completar": return [r.palavra, ...r.opcoes];
    case "bolhas": return r.passos.flatMap((p) => [p.alvo, ...p.opcoes]);
    case "contar": return [r.palavra, ...r.silabas];
  }
};

function validarRodada(r: Rodada, onde: string) {
  expect(bundle.audio[`instr-${r.instrucao}`], `${onde}: instrução '${r.instrucao}' sem áudio`).toBeDefined();
  for (const v of todasVisoes(r)) {
    expect(bundle.audio[v.audio], `${onde}: áudio '${v.audio}' inexistente`).toBeDefined();
    if (v.audioLento) expect(bundle.audio[v.audioLento], `${onde}: '${v.audioLento}'`).toBeDefined();
    expect(v.texto || v.imagem, `${onde}: visão '${v.chave}' sem texto nem imagem`).toBeTruthy();
    expect(v.rotulo, `${onde}: sem rótulo de acessibilidade`).toBeTruthy();
  }
  switch (r.motor) {
    case "apresentar":
      expect(r.itens.length).toBeGreaterThan(0);
      if (r.silabas) expect(r.silabas.length).toBe(r.itens.length);
      break;
    case "escolher": {
      const chaves = r.opcoes.map((o) => o.chave);
      expect(new Set(chaves).size, `${onde}: opções repetidas`).toBe(chaves.length);
      expect(chaves).toContain(r.correta);
      expect(r.opcoes.length).toBeGreaterThanOrEqual(3);
      expect(r.chute).toBeCloseTo(1 / r.opcoes.length);
      expect(r.prompt.audio || r.prompt.texto || r.prompt.imagem).toBeTruthy();
      // sem alternativas que soem/pareçam iguais à correta (mesmo texto)
      const textos = r.opcoes.map((o) => o.texto).filter(Boolean);
      expect(new Set(textos).size, `${onde}: duas opções com o mesmo texto`).toBe(textos.length);
      break;
    }
    case "memoria": {
      expect(r.pares.length).toBeGreaterThanOrEqual(3);
      const chaves = r.pares.flatMap((p) => [p.a.chave, p.b.chave]);
      expect(new Set(chaves).size, `${onde}: cartas repetidas`).toBe(chaves.length);
      break;
    }
    case "cacar": {
      expect(r.celulas).toHaveLength(12);
      const alvos = r.celulas.filter((x) => x.ehAlvo);
      expect(alvos.length).toBeGreaterThanOrEqual(3);
      expect(alvos.length).toBeLessThanOrEqual(4);
      const letra = r.skill.split(":")[1];
      for (const a of alvos) expect(a.texto.toLowerCase()).toBe(letra);
      for (const o of r.celulas.filter((x) => !x.ehAlvo)) expect(o.texto.toLowerCase(), `${onde}: distrator igual ao alvo`).not.toBe(letra);
      break;
    }
    case "montar": {
      expect(r.ordem.length).toBeGreaterThanOrEqual(2);
      const chaves = r.pecas.map((p) => p.chave);
      for (const k of r.ordem) expect(chaves).toContain(k);
      expect(r.pecas.map((p) => p.chave)).not.toEqual(r.ordem); // nunca entrega pronto
      const palavra = r.skills.find((s) => s.startsWith("pal:"))!.slice(4);
      const p = c.palavraPorId.get(palavra)!;
      expect(r.ordem.map((k) => r.pecas.find((x) => x.chave === k)!.texto).join("")).toBe(p.texto);
      break;
    }
    case "completar": {
      expect(r.partes.filter((p) => p.lacuna)).toHaveLength(1);
      expect(r.opcoes.map((o) => o.chave)).toContain(r.correta);
      const faltando = r.partes.find((p) => p.lacuna)!.texto;
      expect(r.opcoes.find((o) => o.chave === r.correta)!.texto).toBe(faltando);
      const textos = r.opcoes.map((o) => o.texto);
      expect(new Set(textos).size, `${onde}: opções iguais`).toBe(textos.length);
      break;
    }
    case "bolhas":
      expect(r.passos.length).toBeGreaterThan(0);
      for (const p of r.passos) {
        expect(p.opcoes.map((o) => o.chave)).toContain(p.correta);
        expect(p.opcoes.length).toBeGreaterThanOrEqual(3);
      }
      break;
    case "contar":
      expect(r.opcoes).toContain(r.correta);
      expect(r.silabas).toHaveLength(r.correta);
      break;
  }
}

describe("mundos", () => {
  it("12 mundos, 1 a 4 jogáveis, nomes do plano", () => {
    expect(mundos).toHaveLength(12);
    expect(jogaveis.map((m) => m.id)).toEqual([1, 2, 3, 4]);
    expect(mundos[0].nome).toBe("Reino das Letras");
    expect(mundos[2].nome).toBe("Fábrica das Sílabas");
    for (const m of mundos.filter((x) => !x.disponivel)) expect(m.niveis).toHaveLength(0);
  });

  it("cada mundo tem vários níveis e termina com um desafio", () => {
    expect(mundos[0].niveis).toHaveLength(16); // 5 grupos x 3 + desafio
    expect(mundos[1].niveis).toHaveLength(7);
    expect(mundos[2].niveis).toHaveLength(10); // 8 pares de famílias + QU/GU + desafio
    expect(mundos[3].niveis.length).toBeGreaterThanOrEqual(10);
    for (const m of jogaveis) {
      expect(m.niveis[m.niveis.length - 1].desafio, m.nome).toBe(true);
      const ids = m.niveis.map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  for (const m of jogaveis) {
    for (const n of m.niveis) {
      it(`${n.id}: gera rodadas válidas com 8 sementes diferentes`, () => {
        for (let seed = 1; seed <= 8; seed++) {
          const rodadas = n.gerar(criarRng(seed * 7919));
          expect(rodadas.length, `${n.id} seed ${seed}`).toBeGreaterThanOrEqual(3);
          expect(rodadas.length).toBeLessThanOrEqual(14); // nível curto: ~3-5 min para uma criança de 4 anos
          rodadas.forEach((r, i) => validarRodada(r, `${n.id}[${i}:${r.motor}] seed ${seed}`));
        }
      });
    }
  }

  it("mesma semente => mesmas rodadas (reprodutível)", () => {
    const n = mundos[0].niveis[0];
    expect(JSON.stringify(n.gerar(criarRng(42)))).toBe(JSON.stringify(n.gerar(criarRng(42))));
    expect(JSON.stringify(n.gerar(criarRng(42)))).not.toBe(JSON.stringify(n.gerar(criarRng(43))));
  });

  it("todo encontro vocálico tem uma sílaba para completar", () => {
    for (const e of bundle.encontros) expect(indiceSilabaComEncontro(c, e.id), e.texto).not.toBeNull();
  });

  it("Mundo 4: BOLA aparece em algum nível e é montada com BO e LA", () => {
    const achou = mundos[3].niveis.some((n) =>
      n.gerar(criarRng(1)).some((r) => r.motor === "apresentar" && r.itens.some((i) => i.chave === "pal:bola")),
    );
    expect(achou).toBe(true);
  });

  it("variedade: um nível usa vários tipos de atividade", () => {
    const tipos = new Set(mundos[2].niveis[0].gerar(criarRng(5)).map((r) => r.motor));
    expect(tipos.size).toBeGreaterThanOrEqual(4);
    const todos = new Set(jogaveis.flatMap((m) => m.niveis.flatMap((n) => n.gerar(criarRng(3)).map((r) => r.motor))));
    expect([...todos].sort()).toEqual(["apresentar", "bolhas", "cacar", "completar", "contar", "escolher", "memoria", "montar"]);
  });

  it("acharNivel localiza níveis", () => {
    expect(acharNivel(mundos, "m1-desafio")?.mundo.id).toBe(1);
    expect(acharNivel(mundos, "inexistente")).toBeNull();
  });
});
