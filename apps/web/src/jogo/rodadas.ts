import { GENERATED, type Indexed } from "@/content/loader";
import type { Silaba } from "@/content/types";
import { amostrar, embaralhar, type Rng } from "./rng";
import type { Apresentar, Bolhas, Cacar, Completar, Contar, Escolher, Explicar, Falar, Memoria, Montar, Visao } from "./tipos";
import {
  visaoEnc, visaoLetra, visaoPalavraCompleta, visaoPalavraImagem, visaoPalavraTexto, visaoSilaba, visaoVogal, type Caixa,
} from "./visao";

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/* ---------------------------- escolha de distratores ---------------------------- */

/** Letras que, em muitas fontes, têm o MESMO desenho: "I" (i maiúsculo) e "l" (L minúsculo).
 *  Nunca podem aparecer juntas como alvo e distrator: a criança não teria como distinguir. */
const GLIFOS_IGUAIS = ["Il"];
export function glifosIguais(a: string, b: string): boolean {
  if (a === b) return true;
  return a.length === 1 && b.length === 1 && GLIFOS_IGUAIS.some((g) => g.includes(a) && g.includes(b));
}

/** Ids de letras cujo desenho (na `caixa` dada) NÃO é igual ao `glifo` proibido. */
export function letrasSemGlifoIgual(c: Indexed, ids: readonly string[], caixa: "maiuscula" | "minuscula", glifo: string): string[] {
  return ids.filter((id) => !glifosIguais(c.letraPorId.get(id)![caixa], glifo));
}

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

/** Instruções em que a criança TOCA EM UMA LETRA. Ao acertar, a professora diz sempre só
 *  "Muito bem!" e NUNCA repete a letra. (Sílabas e figuras seguem repetindo o som, após uma pausa.) */
const INSTRUCOES_DE_LETRA = new Set(["toque-letra", "letra-minuscula", "letra-maiuscula", "letra-inicial", "letra-final", "letra-falta", "letra-igual"]);
export const ehTarefaDeLetra = (instrucao: string) => INSTRUCOES_DE_LETRA.has(instrucao);
const aoAcertarDe = (instrucao: string): Escolher["aoAcertar"] => (ehTarefaDeLetra(instrucao) ? "muito-bem" : "repetir-som");

export function rEscolherOuvindo(rng: Rng, alvo: Visao, outros: Visao[], modoOpcoes: "texto" | "imagem", instrucao: string): Escolher {
  const opcoes = embaralhar([alvo, ...outros], rng);
  return {
    motor: "escolher", instrucao, modoOpcoes, opcoes, correta: alvo.chave, skill: alvo.skill,
    chute: 1 / opcoes.length, prompt: { audio: alvo.audio, rotulo: "ouça" }, aoAcertar: aoAcertarDe(instrucao),
  };
}

export function rEscolherVendo(
  rng: Rng, prompt: Escolher["prompt"], alvo: Visao, outros: Visao[], modoOpcoes: "texto" | "imagem", instrucao: string,
): Escolher {
  const opcoes = embaralhar([alvo, ...outros], rng);
  return { motor: "escolher", instrucao, modoOpcoes, opcoes, correta: alvo.chave, skill: alvo.skill, chute: 1 / opcoes.length, prompt, aoAcertar: aoAcertarDe(instrucao) };
}

export function rMemoria(pares: Memoria["pares"], instrucao = "ache-par"): Memoria {
  return { motor: "memoria", instrucao, pares };
}

/** Caça às letras: 12 casas, 3-4 delas são a letra pedida (nas caixas indicadas). Nenhuma casa
 *  errada tem o MESMO desenho de uma casa certa (ex.: alvo "l" nunca aparece junto de "I"). */
export function rCacar(c: Indexed, rng: Rng, letraId: string, caixa: Caixa, outras: string[]): Cacar {
  const l = c.letraPorId.get(letraId)!;
  const nAlvos = 3 + (rng() < 0.5 ? 1 : 0);
  const alvos = Array.from({ length: nAlvos }, (_, i) => {
    const cx = caixa === "ambas" ? (i % 2 === 0 ? "maiuscula" : "minuscula") : caixa;
    return cx === "maiuscula" ? l.maiuscula : l.minuscula;
  });
  const distrs: string[] = [];
  for (let t = 0; distrs.length < 12 - nAlvos && t < 200; t++) {
    const o = c.letraPorId.get(outras[t % outras.length])!;
    const cx = caixa === "ambas" ? (rng() < 0.5 ? "maiuscula" : "minuscula") : caixa;
    const texto = cx === "maiuscula" ? o.maiuscula : o.minuscula;
    if (alvos.some((a) => glifosIguais(a, texto))) continue; // desenho igual ao de um alvo: pula
    distrs.push(texto);
  }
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

/** "Qual letra está faltando?" na ordem do alfabeto: "B _ D" => C. Ensina a ordem das letras.
 *  `preferidas`: letras já estudadas no nível (a faltante sai delas, se der). */
export function rLetraFalta(c: Indexed, rng: Rng, preferidas: readonly string[]): Escolher {
  const alfabeto = c.bundle.letras.map((x) => x.id);
  const comVizinhas = (id: string) => alfabeto.indexOf(id) > 0 && alfabeto.indexOf(id) < alfabeto.length - 1;
  const candidatas = preferidas.filter(comVizinhas);
  const id = amostrar(candidatas.length ? candidatas : alfabeto.filter(comVizinhas), 1, rng)[0];
  const i = alfabeto.indexOf(id);
  const antes = c.letraPorId.get(alfabeto[i - 1])!, depois = c.letraPorId.get(alfabeto[i + 1])!;
  const sequencia = `${antes.maiuscula} _ ${depois.maiuscula}`;
  const erradas = distratores(alfabeto, id, 2, rng).filter((x) => x !== alfabeto[i - 1] && x !== alfabeto[i + 1]);
  const mais = distratores(alfabeto.filter((x) => ![alfabeto[i - 1], alfabeto[i + 1], id, ...erradas].includes(x)), id, 2 - erradas.length, rng);
  return rEscolherVendo(
    rng, { texto: sequencia, rotulo: `${antes.maiuscula}, uma letra que falta, ${depois.maiuscula}` },
    visaoLetra(c, id, "maiuscula"), [...erradas, ...mais].map((x) => visaoLetra(c, x, "maiuscula")), "texto", "letra-falta",
  );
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

/* --------------------- atividades novas (variedade e ensino) --------------------- */

/** Figura da palavra + a palavra ESCRITA ao lado, em outra cor (liga imagem e texto). */
export function promptPalavra(c: Indexed, palavraId: string): NonNullable<Escolher["prompt"]> {
  const p = c.palavraPorId.get(palavraId)!;
  return { audio: p.audio, imagem: `${GENERATED}/${p.imagem}`, rotulo: p.texto, legenda: p.texto };
}

/** Caça às sílabas: encontre todas as iguais à pedida entre sílabas parecidas. */
export function rCacarSilaba(c: Indexed, rng: Rng, silabaId: string): Cacar {
  const s = c.silabaPorId.get(silabaId)!;
  const nAlvos = 3 + (rng() < 0.5 ? 1 : 0);
  const outras = silabasVizinhas(c, silabaId, 6, rng).map((id) => c.silabaPorId.get(id)!.texto);
  const celulas = embaralhar(
    [
      ...Array.from({ length: nAlvos }, () => ({ texto: s.texto, ehAlvo: true })),
      ...Array.from({ length: 12 - nAlvos }, (_, i) => ({ texto: outras[i % outras.length], ehAlvo: false })),
    ],
    rng,
  ).map((x, i) => ({ chave: `c${i}`, ...x }));
  return { motor: "cacar", instrucao: "silaba-igual", skill: `sil:${silabaId}`, alvo: visaoSilaba(c, silabaId), celulas };
}

/** Lição preliminar: duas vogais juntas formam um som novo. Não pontua. */
export function rExplicar(c: Indexed, encIds: string[]): Explicar {
  return {
    motor: "explicar",
    instrucao: "encontro-explica",
    passos: encIds.map((id) => {
      const e = c.encPorId.get(id)!;
      const letras = fold(e.texto);
      const ex = c.palavraPorId.get(e.exemplo)!;
      return {
        a: visaoVogal(c, letras[0]),
        b: visaoVogal(c, letras[1]),
        juntas: visaoEnc(c, id),
        exemplo: visaoPalavraCompleta(c, e.exemplo),
        destaque: [fold(ex.texto).indexOf(letras), letras.length] as [number, number],
      };
    }),
  };
}

/** Falar o nome da letra no microfone. */
export function rFalar(c: Indexed, letraId: string): Falar {
  return { motor: "falar", instrucao: "fale-letra", letra: visaoLetra(c, letraId, "ambas"), esperado: letraId };
}

/** Memória: a palavra escrita combina com a figura. */
export function rMemoriaPalavras(c: Indexed, ids: string[]): Memoria {
  return rMemoria(ids.map((id) => ({ id: `pal:${id}`, skill: `pal:${id}`, a: visaoPalavraImagem(c, id), b: visaoPalavraTexto(c, id) })), "ache-par");
}

/** "Leia e escolha": a palavra aparece escrita e SEM áudio; a criança lê e escolhe a figura. */
export function rLeiaEscolha(c: Indexed, rng: Rng, palavraId: string): Escolher {
  const p = c.palavraPorId.get(palavraId)!;
  return rEscolherVendo(
    rng, { texto: p.texto, rotulo: p.texto }, visaoPalavraImagem(c, palavraId),
    palavrasDistratoras(c, palavraId, 2, rng).map((o) => visaoPalavraImagem(c, o)), "imagem", "leia-escolha",
  );
}

/** Primeira sílaba -> palavras que começam com ela (só grupos com 2+ palavras). */
function gruposPorPrimeiraSilaba(c: Indexed): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const p of c.bundle.palavras) if (!p.estrangeira && p.silabas.length > 1) m.set(p.silabas[0], [...(m.get(p.silabas[0]) ?? []), p.id]);
  for (const [k, v] of m) if (v.length < 2) m.delete(k);
  return m;
}
function gruposPorUltimaSilaba(c: Indexed): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const p of c.bundle.palavras) if (!p.estrangeira && p.silabas.length > 1) m.set(p.silabas[p.silabas.length - 1], [...(m.get(p.silabas[p.silabas.length - 1]) ?? []), p.id]);
  for (const [k, v] of m) if (v.length < 2) m.delete(k);
  return m;
}

/** Palavras que têm uma "parceira" (mesma 1ª ou última sílaba): base de "mesmo som" e "rima". */
export const palavrasComParceiraInicial = (c: Indexed) => [...gruposPorPrimeiraSilaba(c).values()].flat();
export const palavrasComRima = (c: Indexed) => [...gruposPorUltimaSilaba(c).values()].flat();

/** "Qual palavra começa com o mesmo som?" (mesma 1ª sílaba: CASA/CAMA, sem ambiguidade de C e G). */
export function rMesmoSom(c: Indexed, rng: Rng, palavraId: string): Escolher | null {
  const p = c.palavraPorId.get(palavraId)!;
  const parceiras = (gruposPorPrimeiraSilaba(c).get(p.silabas[0]) ?? []).filter((x) => x !== palavraId);
  if (parceiras.length === 0) return null;
  const certa = amostrar(parceiras, 1, rng)[0];
  const outras = amostrar(
    c.bundle.palavras.filter((x) => x.id !== palavraId && x.silabas[0] !== p.silabas[0] && x.id[0] !== p.id[0]).map((x) => x.id), 2, rng,
  );
  return rEscolherVendo(rng, promptPalavra(c, palavraId), visaoPalavraImagem(c, certa), outras.map((o) => visaoPalavraImagem(c, o)), "imagem", "mesmo-som");
}

/** "Qual palavra termina com o mesmo som?" (mesma última sílaba: GATO/PATO/RATO). */
export function rRima(c: Indexed, rng: Rng, palavraId: string): Escolher | null {
  const p = c.palavraPorId.get(palavraId)!;
  const ultima = p.silabas[p.silabas.length - 1];
  const parceiras = (gruposPorUltimaSilaba(c).get(ultima) ?? []).filter((x) => x !== palavraId);
  if (parceiras.length === 0) return null;
  const certa = amostrar(parceiras, 1, rng)[0];
  const outras = amostrar(
    c.bundle.palavras.filter((x) => x.id !== palavraId && !x.estrangeira && x.silabas[x.silabas.length - 1] !== ultima).map((x) => x.id), 2, rng,
  );
  return rEscolherVendo(rng, promptPalavra(c, palavraId), visaoPalavraImagem(c, certa), outras.map((o) => visaoPalavraImagem(c, o)), "imagem", "rima");
}

/** "Com qual letra a palavra termina?" — palavras que terminam em vogal. */
export function palavrasTerminadasEmVogal(c: Indexed): string[] {
  // última letra ESCRITA é A, E, I, O ou U (sem acento/til: JACARÉ, ÍMÃ e LEÃO ficam de fora)
  return c.bundle.palavras.filter((p) => !p.estrangeira && p.silabas.length > 0 && "AEIOU".includes(p.texto.slice(-1))).map((p) => p.id);
}
export function rLetraFinal(c: Indexed, rng: Rng, palavraId: string): Escolher {
  const p = c.palavraPorId.get(palavraId)!;
  const ultima = p.texto.slice(-1).toLowerCase();
  const vogais = ["a", "e", "i", "o", "u"];
  return rEscolherVendo(
    rng, promptPalavra(c, palavraId), visaoVogal(c, ultima),
    distratores(vogais, ultima, 2, rng).map((v) => visaoVogal(c, v)), "texto", "letra-final",
  );
}

export const silabasDaFamilia = (c: Indexed, familia: string): Silaba[] =>
  c.bundle.silabas.filter((s) => s.familia === familia && (s.grupo === "simples" || s.grupo === "qugu"));
