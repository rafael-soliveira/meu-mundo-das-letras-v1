import type { Indexed } from "@/content/loader";
import type { Silaba } from "@/content/types";
import { amostrar, embaralhar, type Rng } from "./rng";
import type { Apresentar, Bolhas, Cacar, Completar, Contar, Escolher, Memoria, Montar, Visao } from "./tipos";
import { visaoPalavraCompleta, visaoPalavraImagem, visaoSilaba, type Caixa } from "./visao";

/* ---------------------------- escolha de distratores ---------------------------- */

/** n ids distintos de `pool` (sem o alvo), dando preferência aos de `preferir`. */
export function distratores(pool: readonly string[], alvo: string, n: number, rng: Rng, preferir: readonly string[] = []): string[] {
  const pref = embaralhar(preferir.filter((x) => x !== alvo && pool.includes(x)), rng);
  const resto = embaralhar(pool.filter((x) => x !== alvo && !pref.includes(x)), rng);
  return [...pref, ...resto].slice(0, n);
}

export function letrasParecidas(c: Indexed, id: string): string[] {
  return c.letraPorId.get(id)?.parecidas ?? [];
}

/** Sílabas "vizinhas": mesma consoante (BA/BE) e mesma vogal (BA/DA). Só famílias simples. */
export function silabasVizinhas(c: Indexed, id: string, n: number, rng: Rng): string[] {
  const s = c.silabaPorId.get(id)!;
  const simples = c.bundle.silabas.filter((x) => x.grupo === "simples" || x.grupo === "qugu");
  const vogal = s.texto.slice(-1);
  const mesmaFamilia = simples.filter((x) => x.familia === s.familia && x.id !== id).map((x) => x.id);
  const mesmaVogal = simples.filter((x) => x.texto.slice(-1) === vogal && x.id !== id).map((x) => x.id);
  const a = amostrar(mesmaFamilia, Math.ceil(n / 2), rng);
  const b = amostrar(mesmaVogal.filter((x) => !a.includes(x)), n, rng);
  const todos = [...a, ...b];
  if (todos.length < n) todos.push(...amostrar(simples.map((x) => x.id).filter((x) => x !== id && !todos.includes(x)), n - todos.length, rng));
  return todos.slice(0, n);
}

export function palavrasDoNivel(c: Indexed, nivel: number): string[] {
  return c.bundle.palavras.filter((p) => !p.estrangeira && p.nivel === nivel).map((p) => p.id);
}

/** Palavras que NÃO começam com a mesma letra do alvo (evita opções ambíguas). */
export function palavrasDistratoras(c: Indexed, alvo: string, n: number, rng: Rng): string[] {
  const inicial = alvo[0];
  const pool = c.bundle.palavras.filter((p) => p.id !== alvo && p.id[0] !== inicial).map((p) => p.id);
  return amostrar(pool, n, rng);
}

/* ---------------------------------- rodadas ---------------------------------- */

export function rApresentar(itens: Visao[], instrucao = "toque-ouvir"): Apresentar {
  return { motor: "apresentar", instrucao, itens };
}

/** Apresenta palavras mostrando as sílabas (BO + LA = BOLA). */
export function rApresentarPalavras(c: Indexed, ids: string[]): Apresentar {
  return {
    motor: "apresentar",
    instrucao: "toque-ouvir",
    itens: ids.map((id) => visaoPalavraCompleta(c, id)),
    silabas: ids.map((id) => {
      const p = c.palavraPorId.get(id)!;
      return { chave: `pal:${id}`, textos: p.silabasTexto, audios: p.silabas.map((s) => c.silabaPorId.get(s)!.audio) };
    }),
  };
}

export function rEscolherOuvindo(rng: Rng, alvo: Visao, outros: Visao[], modoOpcoes: "texto" | "imagem", instrucao: string): Escolher {
  const opcoes = embaralhar([alvo, ...outros], rng);
  return {
    motor: "escolher", instrucao, modoOpcoes, opcoes, correta: alvo.chave, skill: alvo.skill,
    chute: 1 / opcoes.length, prompt: { audio: alvo.audio, rotulo: "ouça" },
  };
}

export function rEscolherVendo(
  rng: Rng, prompt: Escolher["prompt"], alvo: Visao, outros: Visao[], modoOpcoes: "texto" | "imagem", instrucao: string,
): Escolher {
  const opcoes = embaralhar([alvo, ...outros], rng);
  return { motor: "escolher", instrucao, modoOpcoes, opcoes, correta: alvo.chave, skill: alvo.skill, chute: 1 / opcoes.length, prompt };
}

export function rMemoria(pares: Memoria["pares"], instrucao = "ache-par"): Memoria {
  return { motor: "memoria", instrucao, pares };
}

/** Caça às letras: 12 casas, 3-4 delas são a letra pedida (nas caixas indicadas). */
export function rCacar(c: Indexed, rng: Rng, letraId: string, caixa: Caixa, outras: string[]): Cacar {
  const l = c.letraPorId.get(letraId)!;
  const nAlvos = 3 + (rng() < 0.5 ? 1 : 0);
  const alvos = Array.from({ length: nAlvos }, (_, i) => {
    const cx = caixa === "ambas" ? (i % 2 === 0 ? "maiuscula" : "minuscula") : caixa;
    return cx === "maiuscula" ? l.maiuscula : l.minuscula;
  });
  const distrs = Array.from({ length: 12 - nAlvos }, (_, i) => {
    const o = c.letraPorId.get(outras[i % outras.length])!;
    const cx = caixa === "ambas" ? (rng() < 0.5 ? "maiuscula" : "minuscula") : caixa;
    return cx === "maiuscula" ? o.maiuscula : o.minuscula;
  });
  const celulas = embaralhar(
    [...alvos.map((t) => ({ texto: t, ehAlvo: true })), ...distrs.map((t) => ({ texto: t, ehAlvo: false }))],
    rng,
  ).map((x, i) => ({ chave: `c${i}`, ...x }));
  return {
    motor: "cacar", instrucao: "letra-igual", skill: `letra:${letraId}`,
    alvo: { chave: `letra:${letraId}`, skill: `letra:${letraId}`, texto: l.maiuscula + l.minuscula, audio: l.audioNome, rotulo: l.nome },
    celulas,
  };
}

/** Montar a palavra com as sílabas. `extras` adiciona sílabas que NÃO fazem parte (mais difícil). */
export function rMontar(c: Indexed, rng: Rng, palavraId: string, extras = 0): Montar {
  const p = c.palavraPorId.get(palavraId)!;
  const certas = p.silabas.map((sid, i) => visaoSilaba(c, sid, `${i}:${sid}`));
  const intrusas: Visao[] = distratores(
    c.bundle.silabas.filter((s) => s.grupo === "simples").map((s) => s.id), "", extras + p.silabas.length, rng,
  )
    .filter((id) => !p.silabas.includes(id))
    .slice(0, extras)
    .map((id) => visaoSilaba(c, id, `x:${id}`));
  let pecas = embaralhar([...certas, ...intrusas], rng);
  // não entrega a resposta pronta: se a ordem embaralhada já for a certa, troca duas peças
  if (pecas.length > 1 && certas.every((x, i) => pecas[i]?.chave === x.chave)) [pecas[0], pecas[1]] = [pecas[1], pecas[0]];
  return {
    motor: "montar", instrucao: "monte-palavra", palavra: visaoPalavraImagem(c, palavraId), pecas,
    ordem: certas.map((x) => x.chave), modo: "silabas", skills: [...new Set(certas.map((x) => x.skill)), `pal:${palavraId}`],
  };
}

export function rCompletar(c: Indexed, rng: Rng, palavraId: string, indice: number, outras: string[]): Completar {
  const p = c.palavraPorId.get(palavraId)!;
  const certa = visaoSilaba(c, p.silabas[indice]);
  const opcoes = embaralhar([certa, ...outras.filter((id) => id !== p.silabas[indice]).map((id) => visaoSilaba(c, id))], rng);
  return {
    motor: "completar", instrucao: "silaba-falta", palavra: visaoPalavraImagem(c, palavraId),
    partes: p.silabasTexto.map((t, i) => ({ texto: t, lacuna: i === indice })),
    opcoes, correta: certa.chave, skill: `sil:${p.silabas[indice]}`, chute: 1 / opcoes.length,
  };
}

export function rBolhas(passos: Bolhas["passos"], instrucao = "estoure-bolha"): Bolhas {
  return { motor: "bolhas", instrucao, passos };
}

export function rContar(c: Indexed, rng: Rng, palavraId: string): Contar {
  const p = c.palavraPorId.get(palavraId)!;
  const n = p.silabas.length;
  const todas = [1, 2, 3, 4, 5].filter((x) => x !== n);
  const perto = [n - 1, n + 1].filter((x) => x >= 1 && x <= 5);
  const opcoes = [n, ...amostrar(perto, 1, rng), ...amostrar(todas.filter((x) => !perto.includes(x)), 1, rng)];
  return {
    motor: "contar", instrucao: "conte-silabas", palavra: visaoPalavraCompleta(c, palavraId),
    silabas: p.silabas.map((sid, i) => visaoSilaba(c, sid, `${i}:${sid}`)),
    correta: n, opcoes: [...new Set(opcoes)].sort((a, b) => a - b), skill: `pal:${palavraId}`,
  };
}

export const silabasDaFamilia = (c: Indexed, familia: string): Silaba[] =>
  c.bundle.silabas.filter((s) => s.familia === familia && (s.grupo === "simples" || s.grupo === "qugu"));
