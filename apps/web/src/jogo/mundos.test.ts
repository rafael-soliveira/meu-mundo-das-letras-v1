import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { indexar } from "@/content/loader";
import type { Bundle } from "@/content/types";
import { criarRng } from "./rng";
import { acharNivel, indiceSilabaComEncontro, intercalar, montarMundos } from "./mundos";
import { rCacar, rLetraFalta } from "./rodadas";
import type { Rodada, Visao } from "./tipos";

// Conteúdo REAL gerado por `tools build` (o mesmo que o app serve).
const bundle: Bundle = JSON.parse(readFileSync(`${import.meta.dirname}/../../public/generated/content.json`, "utf-8"));
const c = indexar(bundle);
const mundos = montarMundos(c);
const jogaveis = mundos.filter((m) => m.disponivel);
const alfabeto = () => bundle.letras.map((l) => l.id);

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
    case "explicar": return r.passos.flatMap((p) => [p.a, p.b, p.juntas, p.exemplo]);
    case "falar": return [r.letra];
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
      expect(["repetir-som", "muito-bem"]).toContain(r.aoAcertar);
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
    case "explicar":
      expect(r.passos.length).toBeGreaterThan(0);
      for (const p of r.passos) {
        // o som novo é formado pelas duas vogais, e o exemplo realmente contém o encontro destacado
        expect(fold(p.juntas.texto!)).toBe(fold(p.a.texto!) + fold(p.b.texto!));
        const [ini, tam] = p.destaque;
        expect(ini, `${onde}: encontro ${p.juntas.texto} não achado em ${p.exemplo.texto}`).toBeGreaterThanOrEqual(0);
        expect(fold(p.exemplo.texto!).slice(ini, ini + tam)).toBe(fold(p.juntas.texto!));
      }
      break;
    case "falar":
      expect(r.esperado).toMatch(/^[a-z]$/);
      expect(r.letra.skill).toBe(`letra:${r.esperado}`);
      break;
  }
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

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
    expect(mundos[1].niveis).toHaveLength(8); // inclui a lição preliminar do encontro vocálico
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
    // sem voz autorizada, "falar" NUNCA aparece; todos os outros tipos aparecem
    const todos = new Set(jogaveis.flatMap((m) => m.niveis.flatMap((n) => n.gerar(criarRng(3)).map((r) => r.motor))));
    expect([...todos].sort()).toEqual(["apresentar", "bolhas", "cacar", "completar", "contar", "escolher", "explicar", "memoria", "montar"]);
  });

  it("atividades iguais só ficam em sequência quando é MATEMATICAMENTE inevitável", () => {
    let total = 0, inevitaveis = 0;
    for (const m of jogaveis) {
      for (const n of m.niveis) {
        for (let seed = 1; seed <= 5; seed++) {
          const ms = n.gerar(criarRng(seed * 31)).map((r) => r.motor);
          // só o "miolo": as lições que ensinam (início) e o falar (fim) ficam fora do embaralhamento
          let ini = 0;
          while (ini < ms.length && (ms[ini] === "apresentar" || ms[ini] === "explicar")) ini++;
          let fim = ms.length;
          while (fim > ini && ms[fim - 1] === "falar") fim--;
          const meio = ms.slice(ini, fim);
          const cont = new Map<string, number>();
          for (const x of meio) cont.set(x, (cont.get(x) ?? 0) + 1);
          const maior = Math.max(...cont.values());
          const minimo = Math.max(0, maior - (meio.length - maior + 1)); // mínimo teórico de repetições seguidas
          let reais = 0;
          for (let i = 1; i < meio.length; i++) if (meio[i] === meio[i - 1]) reais++;
          expect(reais, `${n.id} seed ${seed}: ${meio.join(",")}`).toBeLessThanOrEqual(minimo);
          total += meio.length - 1;
          inevitaveis += minimo;
        }
      }
    }
    console.log(`repetições seguidas: no mínimo teórico (${inevitaveis} de ${total} pares)`);
  });

  it("intercalar mantém as lições que ENSINAM no início e FALAR no fim", () => {
    const r = (motor: string) => ({ motor }) as unknown as Rodada;
    const saida = intercalar([r("explicar"), r("escolher"), r("escolher"), r("cacar"), r("falar")]).map((x) => x.motor);
    expect(saida[0]).toBe("explicar");
    expect(saida[saida.length - 1]).toBe("falar");
    expect(saida).toEqual(["explicar", "escolher", "cacar", "escolher", "falar"]);
  });

  it("'Com qual letra a palavra começa?': a palavra vem ESCRITA ao lado da figura", () => {
    let vistas = 0;
    for (const m of jogaveis) {
      for (const n of m.niveis) {
        for (const r of n.gerar(criarRng(9))) {
          if (r.motor === "escolher" && (r.instrucao === "letra-inicial" || r.instrucao === "silaba-inicial" || r.instrucao === "letra-final")) {
            vistas++;
            expect(r.prompt.imagem, `${n.id}: figura`).toBeTruthy();
            expect(r.prompt.legenda, `${n.id}: palavra escrita ao lado da figura`).toBeTruthy();
            expect(r.prompt.legenda).toBe(r.prompt.rotulo);
          }
        }
      }
    }
    expect(vistas).toBeGreaterThan(10);
  });

  it("maiúscula/minúscula: os dois sentidos existem e a letra do prompt vem do lado oposto", () => {
    const instrs = new Set<string>();
    for (const n of mundos[0].niveis) {
      for (const r of n.gerar(criarRng(4))) {
        if (r.motor !== "escolher" || !["letra-minuscula", "letra-maiuscula"].includes(r.instrucao)) continue;
        instrs.add(r.instrucao);
        const alvo = r.opcoes.find((o) => o.chave === r.correta)!.texto!;
        const mostrada = r.prompt.texto!;
        expect(mostrada.toLowerCase()).toBe(alvo.toLowerCase()); // a mesma letra...
        expect(mostrada).not.toBe(alvo); // ...na outra caixa
        if (r.instrucao === "letra-minuscula") expect(alvo).toBe(alvo.toLowerCase());
        else expect(alvo).toBe(alvo.toUpperCase());
      }
    }
    expect([...instrs].sort()).toEqual(["letra-maiuscula", "letra-minuscula"]);
  });

  it("toda tarefa de LETRA acerta com 'Muito bem!' (sem repetir a letra); sílabas e figuras repetem o som", () => {
    let letras = 0, outras = 0;
    for (const m of jogaveis) {
      for (const n of m.niveis) {
        for (const r of n.gerar(criarRng(21))) {
          if (r.motor !== "escolher") continue;
          if (["toque-letra", "letra-minuscula", "letra-maiuscula", "letra-inicial", "letra-final", "letra-falta"].includes(r.instrucao)) {
            letras++;
            expect(r.aoAcertar, `${n.id}: ${r.instrucao}`).toBe("muito-bem");
          } else {
            outras++;
            expect(r.aoAcertar, `${n.id}: ${r.instrucao}`).toBe("repetir-som");
          }
        }
      }
    }
    expect(letras).toBeGreaterThan(20);
    expect(outras).toBeGreaterThan(10);
  });

  it("'Muito bem!' existe no conteúdo falado (ac-8)", () => {
    const f = bundle.falas.acerto.find((x) => x.id === "ac-8")!;
    expect(f.texto).toBe("Muito bem!");
    expect(bundle.audio[f.audio]).toBeDefined();
  });

  it("instruções faladas dizem 'minúscula' e 'maiúscula' (não 'pequena'/'grande')", () => {
    const t = Object.fromEntries(bundle.instrucoes.map((i) => [i.id, i.texto]));
    expect(t["letra-minuscula"]).toBe("Encontre a letra minúscula.");
    expect(t["letra-maiuscula"]).toBe("Encontre a letra maiúscula.");
  });

  it("antes do encontro vocálico há uma lição que ENSINA, e ela vem antes das práticas", () => {
    const ids = mundos[1].niveis.map((n) => n.id);
    expect(ids.indexOf("m2-enc-intro")).toBeGreaterThan(-1);
    expect(ids.indexOf("m2-enc-intro")).toBeLessThan(ids.indexOf("m2-enc-1"));
    const rodadas = mundos[1].niveis[ids.indexOf("m2-enc-intro")].gerar(criarRng(1));
    expect(rodadas[0].motor).toBe("explicar"); // começa explicando, antes de perguntar
    expect(rodadas.filter((r) => r.motor === "explicar").length).toBeGreaterThanOrEqual(2);
    expect(rodadas.some((r) => r.motor === "escolher")).toBe(true); // e depois confere
  });

  describe("voz (microfone)", () => {
    const comVoz = (voz: string[]) => jogaveis.flatMap((m) => m.niveis.flatMap((n) => n.gerar(criarRng(11), { voz })));

    it("sem autorização/serviço nenhuma atividade de falar é criada", () => {
      expect(comVoz([]).some((r) => r.motor === "falar")).toBe(false);
      const todos = jogaveis.flatMap((m) => m.niveis.flatMap((n) => n.gerar(criarRng(11))));
      expect(todos.some((r) => r.motor === "falar")).toBe(false);
    });

    it("com voz, só pede as letras que o reconhecedor realmente reconhece", () => {
      const reconhecidas = ["a", "b", "c", "d", "e", "h", "i", "j", "k", "l", "m", "q", "s", "t", "u", "v", "y"];
      const falas = comVoz(reconhecidas).filter((r) => r.motor === "falar");
      expect(falas.length).toBeGreaterThan(3);
      for (const f of falas) if (f.motor === "falar") expect(reconhecidas).toContain(f.esperado);
      // nunca pede F, G, N, W (o modelo não as conhece), nem O, P, R, X, Z (medidas como não confiáveis)
      for (const f of falas) if (f.motor === "falar") expect("fgnwoprxz").not.toContain(f.esperado);
    });

    it("rodadas de voz vêm no fim do nível e são válidas", () => {
      for (const n of mundos[0].niveis.filter((x) => x.id.endsWith("conhecer"))) {
        const rodadas = n.gerar(criarRng(2), { voz: ["a", "b", "c", "d", "e", "h", "i", "j", "k", "l", "m", "q", "s", "t", "u", "v", "y"] });
        const idx = rodadas.map((r, i) => (r.motor === "falar" ? i : -1)).filter((i) => i >= 0);
        if (idx.length) expect(idx[idx.length - 1]).toBe(rodadas.length - 1);
        rodadas.forEach((r, i) => validarRodada(r, `${n.id}[${i}]`));
      }
    });
  });

  it("caça às letras: nenhuma casa errada tem o MESMO desenho de uma casa certa (I x l)", () => {
    // desenho idêntico em muitas fontes: o "I" maiúsculo e o "l" minúsculo
    const igual = (a: string, b: string) => a === b || ("Il".includes(a) && "Il".includes(b) && a.length === 1 && b.length === 1);
    let cacasVistas = 0;
    for (const id of ["i", "l"]) {
      for (const caixa of ["maiuscula", "minuscula", "ambas"] as const) {
        for (let seed = 1; seed <= 40; seed++) {
          const r = rCacar(c, criarRng(seed * 101), id, caixa, alfabeto());
          cacasVistas++;
          expect(r.celulas).toHaveLength(12);
          const alvos = r.celulas.filter((x) => x.ehAlvo).map((x) => x.texto);
          for (const errada of r.celulas.filter((x) => !x.ehAlvo)) {
            for (const a of alvos) expect(igual(errada.texto, a), `${id}/${caixa}/${seed}: "${errada.texto}" parece "${a}"`).toBe(false);
          }
        }
      }
    }
    expect(cacasVistas).toBe(240);
  });

  it("letra faltando: a sequência é a do alfabeto e a resposta certa é a letra do meio", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = rLetraFalta(c, criarRng(seed), ["b", "c", "d", "e"]);
      expect(r.instrucao).toBe("letra-falta");
      const [antes, , depois] = r.prompt.texto!.split(" ");
      const alfa = bundle.letras.map((l) => l.maiuscula);
      const certa = r.opcoes.find((o) => o.chave === r.correta)!;
      expect(alfa.indexOf(certa.texto!) - 1).toBe(alfa.indexOf(antes));
      expect(alfa.indexOf(certa.texto!) + 1).toBe(alfa.indexOf(depois));
      expect(r.opcoes.map((o) => o.texto)).not.toContain(antes);
      expect(r.opcoes.map((o) => o.texto)).not.toContain(depois);
    }
  });

  it("fases curtas e variadas: no máximo 2 rodadas com a MESMA atividade e instrução", () => {
    for (const m of jogaveis) {
      for (const n of m.niveis) {
        for (let seed = 1; seed <= 8; seed++) {
          const rodadas = n.gerar(criarRng(seed * 977), { voz: ["a", "b", "c", "d", "e", "h", "i", "j", "k", "l", "m", "q", "s", "t", "u", "v", "y"] });
          expect(rodadas.length, `${n.id} seed ${seed}`).toBeLessThanOrEqual(n.desafio ? 11 : 8);
          const cont = new Map<string, number>();
          for (const r of rodadas) {
            if (r.motor === "apresentar" || r.motor === "explicar") continue; // lições que ensinam
            const chave = `${r.motor}:${"instrucao" in r ? r.instrucao : ""}`;
            cont.set(chave, (cont.get(chave) ?? 0) + 1);
          }
          for (const [chave, n2] of cont) expect(n2, `${n.id} seed ${seed}: "${chave}" repetida ${n2}x`).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it("variedade entre fases do mesmo mundo: as 5 fases 'Conhecer' do Mundo 1 não têm todas a mesma receita", () => {
    const receitas = new Set(
      mundos[0].niveis.filter((n) => n.id.endsWith("conhecer")).map((n) =>
        n.gerar(criarRng(11)).map((r) => (r.motor === "escolher" ? r.instrucao : r.motor)).sort().join(",")),
    );
    expect(receitas.size).toBeGreaterThanOrEqual(3);
  });

  it("acharNivel localiza níveis", () => {
    expect(acharNivel(mundos, "m1-desafio")?.mundo.id).toBe(1);
    expect(acharNivel(mundos, "inexistente")).toBeNull();
  });
});
