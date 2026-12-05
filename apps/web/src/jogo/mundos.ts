import type { Indexed } from "@/content/loader";
import { amostrar, embaralhar, type Rng } from "./rng";
import {
  distratores, letrasParecidas, palavrasComParceiraInicial, palavrasComRima, palavrasDistratoras, palavrasDoNivel,
  palavrasTerminadasEmVogal, promptPalavra, rApresentar, rApresentarPalavras, rBolhas, rCacar, rCacarSilaba, rCompletar,
  rContar, rEscolherOuvindo, rEscolherVendo, rExplicar, rFalar, rLeiaEscolha, rLetraFinal, rMemoria, rMemoriaPalavras,
  rLetraFalta, rMesmoSom, rMontar, rRima, silabasDaFamilia, silabasVizinhas,
} from "./rodadas";
import type { GerarOpts, MundoDef, NivelDef, Rodada, Visao } from "./tipos";
import { visaoEnc, visaoLetra, visaoLetraComExemplo, visaoPalavraImagem, visaoSilaba, visaoVogal } from "./visao";

const GRUPOS_LETRAS = [
  ["a", "b", "c", "d", "e"],
  ["f", "g", "h", "i", "j"],
  ["k", "l", "m", "n", "o"],
  ["p", "q", "r", "s", "t"],
  ["u", "v", "w", "x", "y", "z"],
];
const FAMILIAS = ["B", "C", "D", "F", "G", "J", "L", "M", "N", "P", "R", "S", "T", "V", "X", "Z"];
const EMOJI_CATEGORIA: Record<string, string> = {
  animais: "🐶", frutas: "🍎", alimentos: "🍞", brinquedos: "🧸", casa: "🏠", familia: "👨‍👩‍👧", corpo: "👁️",
  cores: "🎨", natureza: "🌳", escola: "🎒", profissoes: "👩‍🚒", transportes: "🚗", roupas: "👕",
};
const NOMES_CATEGORIA: Record<string, string> = {
  animais: "Animais", frutas: "Frutas e legumes", alimentos: "Alimentos", brinquedos: "Brinquedos", casa: "Casa",
  familia: "Família", corpo: "Corpo", cores: "Cores", natureza: "Natureza", escola: "Escola", profissoes: "Profissões",
  transportes: "Transportes", roupas: "Roupas",
};

const alfabeto = (c: Indexed) => c.bundle.letras.map((l) => l.id);
const letrasM = (c: Indexed, ids: string[]): Visao[] => ids.map((id) => visaoLetra(c, id, "maiuscula"));
const letrasMin = (c: Indexed, ids: string[]): Visao[] => ids.map((id) => visaoLetra(c, id, "minuscula"));
const idDaSkill = (skill: string) => skill.slice(skill.indexOf(":") + 1);

/** Atividades de FALAR no microfone: só com as letras que o serviço de voz reconhece de forma
 *  confiável e que os responsáveis autorizaram (`opts.voz`). Sem isso, nenhuma é criada. */
function rodadasDeFala(c: Indexed, rng: Rng, o: GerarOpts | undefined, ids: string[], n: number): Rodada[] {
  const faladas = ids.filter((id) => o?.voz?.includes(id));
  return amostrar(faladas, n, rng).map((id) => rFalar(c, id));
}

/** Uma rodada de bolhas: cada alvo aparece com `vizinhos(alvo)` como bolhas erradas. */
function rBolhasDe(rng: Rng, alvos: Visao[], vizinhos: (alvo: Visao) => Visao[]): Rodada {
  return rBolhas(alvos.map((alvo) => ({ alvo, opcoes: embaralhar([alvo, ...vizinhos(alvo)], rng), correta: alvo.chave })));
}

/**
 * Evita atividades iguais em sequência: reordena de forma estável para que dois tipos iguais
 * não fiquem lado a lado sempre que houver alternativa. As lições que ENSINAM (apresentar,
 * explicar) ficam no início e as de FALAR no fim.
 */
export function intercalar(rodadas: Rodada[]): Rodada[] {
  const resto = [...rodadas];
  const inicio: Rodada[] = [];
  const fim: Rodada[] = [];
  while (resto.length && (resto[0].motor === "apresentar" || resto[0].motor === "explicar")) inicio.push(resto.shift()!);
  while (resto.length && resto[resto.length - 1].motor === "falar") fim.unshift(resto.pop()!);
  const meio: Rodada[] = [];
  let ultimo = inicio[inicio.length - 1]?.motor;
  while (resto.length) {
    // Entre os tipos diferentes do anterior, escolhe o MAIS FREQUENTE que ainda resta (empate: o
    // primeiro da fila). É a estratégia que atinge o mínimo teórico de repetições seguidas.
    const falta = new Map<string, number>();
    for (const r of resto) falta.set(r.motor, (falta.get(r.motor) ?? 0) + 1);
    let i = -1;
    for (let j = 0; j < resto.length; j++) {
      if (resto[j].motor === ultimo) continue;
      if (i < 0 || falta.get(resto[j].motor)! > falta.get(resto[i].motor)!) i = j;
    }
    if (i < 0) i = 0;
    const [r] = resto.splice(i, 1);
    meio.push(r);
    ultimo = r.motor;
  }
  return [...inicio, ...meio, ...fim];
}

/* --------------------------------- MUNDO 1 --------------------------------- */

/** Três "receitas" por tipo de fase, alternadas entre os grupos de letras: cada grupo tem outra cara.
 *  Regra: no máximo 2 atividades iguais por fase, e fases curtas (5-7 rodadas). */
function nivelLetrasConhecer(c: Indexed, k: number, ids: string[]): NivelDef {
  const receita = (k - 1) % 3;
  return {
    id: `m1-g${k}-conhecer`, mundo: 1, icone: "👀", titulo: `Conhecer ${ids[0].toUpperCase()}–${ids[ids.length - 1].toUpperCase()}`,
    gerar: (rng, o) => {
      const toque = (n: number) => amostrar(ids, n, rng).map((id) =>
        rEscolherOuvindo(rng, visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(ids, id, 2, rng, letrasParecidas(c, id))), "texto", "toque-letra"));
      const bolhas = () => rBolhasDe(rng, amostrar(ids, 3, rng).map((id) => visaoLetra(c, id, "maiuscula")), (a) => letrasM(c, distratores(ids, idDaSkill(a.skill), 2, rng)));
      const caca = () => { const id = amostrar(ids, 1, rng)[0]; return rCacar(c, rng, id, "maiuscula", distratores(alfabeto(c), id, 6, rng, letrasParecidas(c, id))); };
      const falta = () => rLetraFalta(c, rng, ids);
      const fala = rodadasDeFala(c, rng, o, ids, 1); // só com autorização dos responsáveis e serviço de voz no ar
      const intro = rApresentar(ids.map((id) => visaoLetraComExemplo(c, id)));
      if (receita === 0) return [intro, ...toque(2), bolhas(), caca(), ...fala];
      if (receita === 1) return [intro, ...toque(1), caca(), falta(), bolhas(), ...fala];
      return [intro, ...toque(2), falta(), bolhas(), ...fala];
    },
  };
}

function nivelLetrasFormas(c: Indexed, k: number, ids: string[]): NivelDef {
  const receita = (k - 1) % 3;
  return {
    id: `m1-g${k}-formas`, mundo: 1, icone: "🔠", titulo: `Maiúsculas e minúsculas ${ids[0].toUpperCase()}–${ids[ids.length - 1].toUpperCase()}`,
    gerar: (rng) => {
      const [a, b, d] = amostrar(ids, 3, rng);
      // Vendo a maiúscula (em cor de destaque), encontre a minúscula...
      const minuscula = (id: string) => {
        const grande = visaoLetra(c, id, "maiuscula");
        return rEscolherVendo(rng, { texto: grande.texto, rotulo: `letra ${grande.texto}` }, visaoLetra(c, id, "minuscula"),
          letrasMin(c, distratores(ids, id, 2, rng)), "texto", "letra-minuscula");
      };
      // ...e vendo a minúscula, encontre a maiúscula.
      const maiuscula = (id: string) => {
        const pequena = visaoLetra(c, id, "minuscula");
        return rEscolherVendo(rng, { texto: pequena.texto, rotulo: `letra ${pequena.texto}` }, visaoLetra(c, id, "maiuscula"),
          letrasM(c, distratores(ids, id, 2, rng)), "texto", "letra-maiuscula");
      };
      const caca = (id: string) => rCacar(c, rng, id, "ambas", distratores(alfabeto(c), id, 6, rng, letrasParecidas(c, id)));
      const memoria = () => rMemoria(
        amostrar(ids, Math.min(4, ids.length), rng).map((id) => ({ id: `letra:${id}`, skill: `letra:${id}`, a: visaoLetra(c, id, "maiuscula"), b: visaoLetra(c, id, "minuscula") })),
        "ache-par");
      const bolhasMin = () => rBolhasDe(rng, amostrar(ids, 3, rng).map((id) => visaoLetra(c, id, "minuscula")),
        (v) => letrasMin(c, distratores(ids, idDaSkill(v.skill), 2, rng)));
      if (receita === 0) return [minuscula(a), maiuscula(b), caca(d), memoria()];
      if (receita === 1) return [minuscula(a), maiuscula(b), bolhasMin(), memoria()];
      return [maiuscula(a), caca(b), rEscolherOuvindo(rng, visaoLetra(c, d, "minuscula"), letrasMin(c, distratores(ids, d, 2, rng)), "texto", "toque-letra"), memoria()];
    },
  };
}

function nivelLetrasPalavras(c: Indexed, k: number, ids: string[]): NivelDef {
  const receita = (k - 1) % 3;
  const exemplo = (id: string) => c.letraPorId.get(id)!.exemplo;
  return {
    id: `m1-g${k}-palavras`, mundo: 1, icone: "🖼️", titulo: `Letra inicial ${ids[0].toUpperCase()}–${ids[ids.length - 1].toUpperCase()}`,
    gerar: (rng) => {
      // Figura + a palavra ESCRITA ao lado (em outra cor): "com qual letra a palavra começa?"
      const inicial = (n: number) => amostrar(ids, Math.min(n, ids.length), rng).map((id) =>
        rEscolherVendo(rng, promptPalavra(c, exemplo(id)), visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(ids, id, 2, rng)), "texto", "letra-inicial"));
      const memoria = () => rMemoria(
        amostrar(ids, Math.min(4, ids.length), rng).map((id) => ({ id: `letra:${id}`, skill: `letra:${id}`, a: visaoPalavraImagem(c, exemplo(id)), b: visaoLetra(c, id, "maiuscula") })),
        "ache-par");
      const figura = () => amostrar(ids, 1, rng).map((id) =>
        rEscolherOuvindo(rng, visaoPalavraImagem(c, exemplo(id)), palavrasDistratoras(c, exemplo(id), 2, rng).map((o) => visaoPalavraImagem(c, o)), "imagem", "toque-figura"));
      const caca = () => { const id = amostrar(ids, 1, rng)[0]; return rCacar(c, rng, id, "maiuscula", distratores(alfabeto(c), id, 6, rng)); };
      const bolhas = () => rBolhasDe(rng, amostrar(ids, 3, rng).map((id) => visaoLetra(c, id, "maiuscula")), (a) => letrasM(c, distratores(ids, idDaSkill(a.skill), 2, rng)));
      if (receita === 0) return [...inicial(2), memoria(), ...figura(), caca()];
      if (receita === 1) return [...inicial(2), ...figura(), bolhas(), memoria()];
      return [...inicial(1), memoria(), ...figura(), caca(), bolhas()];
    },
  };
}

function mundo1(c: Indexed): NivelDef[] {
  const niveis = GRUPOS_LETRAS.flatMap((ids, i) => [
    nivelLetrasConhecer(c, i + 1, ids), nivelLetrasFormas(c, i + 1, ids), nivelLetrasPalavras(c, i + 1, ids),
  ]);
  niveis.push({
    id: "m1-desafio", mundo: 1, icone: "🏆", desafio: true, titulo: "Desafio do Reino das Letras",
    gerar: (rng, o) => {
      const confusas = amostrar(["b", "d", "p", "q", "m", "n", "u", "v", "f", "t", "g", "s", "z"], 4, rng);
      return [
        ...confusas.slice(0, 2).map((id) =>
          rEscolherOuvindo(rng, visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(alfabeto(c), id, 3, rng, letrasParecidas(c, id))), "texto", "toque-letra")),
        rCacar(c, rng, confusas[2], "ambas", distratores(alfabeto(c), confusas[2], 6, rng, letrasParecidas(c, confusas[2]))),
        ...amostrar(alfabeto(c), 2, rng).map((id) =>
          rEscolherVendo(rng, promptPalavra(c, c.letraPorId.get(id)!.exemplo), visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(alfabeto(c), id, 3, rng)), "texto", "letra-inicial")),
        ...amostrar(alfabeto(c), 1, rng).map((id) => {
          const m = visaoLetra(c, id, "minuscula");
          return rEscolherVendo(rng, { texto: m.texto, rotulo: `letra ${m.texto}` }, visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(alfabeto(c), id, 3, rng, letrasParecidas(c, id))), "texto", "letra-maiuscula");
        }),
        rLetraFalta(c, rng, alfabeto(c)),
        rBolhasDe(rng, [confusas[3], ...amostrar(alfabeto(c).filter((x) => x !== confusas[3]), 2, rng)].map((id) => visaoLetra(c, id, "maiuscula")),
          (a) => letrasM(c, distratores(alfabeto(c), idDaSkill(a.skill), 2, rng))),
        ...rodadasDeFala(c, rng, o, alfabeto(c), 2),
      ];
    },
  });
  return niveis;
}

/* --------------------------------- MUNDO 2 --------------------------------- */

const VOGAIS = ["a", "e", "i", "o", "u"];

function palavrasComVogalInicial(c: Indexed, v: string): string[] {
  return c.bundle.palavras.filter((p) => !p.estrangeira && p.id[0] === v).map((p) => p.id);
}

const foldTexto = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Índice da sílaba da palavra que contém o encontro (ex.: PAPAI contém AI -> 1), ou -1. */
export function indiceSilabaComEncontro(c: Indexed, encId: string): { palavra: string; indice: number } | null {
  const e = c.encPorId.get(encId)!;
  const alvo = foldTexto(e.texto);
  const p = c.palavraPorId.get(e.exemplo);
  if (!p || p.estrangeira) return null;
  const i = p.silabasTexto.findIndex((s) => foldTexto(s).includes(alvo));
  return i >= 0 ? { palavra: p.id, indice: i } : null;
}

function rodadaCompletarEncontro(c: Indexed, rng: Rng, encId: string): Rodada | null {
  const achado = indiceSilabaComEncontro(c, encId);
  if (!achado) return null;
  const p = c.palavraPorId.get(achado.palavra)!;
  const certa = p.silabas[achado.indice];
  const outras = amostrar(c.bundle.silabas.filter((s) => s.grupo === "simples" && s.id !== certa).map((s) => s.id), 2, rng);
  return rCompletar(c, rng, achado.palavra, achado.indice, outras);
}

function nivelEncontros(c: Indexed, k: number, ids: string[]): NivelDef {
  const todos = c.bundle.encontros.map((e) => e.id);
  return {
    id: `m2-enc-${k}`, mundo: 2, icone: "🌈", titulo: `Encontros ${ids.map((i) => c.encPorId.get(i)!.texto).join(" ")}`,
    gerar: (rng) => [
      rApresentar(ids.map((id) => visaoEnc(c, id))),
      ...amostrar(ids, Math.min(2, ids.length), rng).map((id) =>
        rEscolherOuvindo(rng, visaoEnc(c, id), distratores(todos, id, 2, rng, ids).map((o) => visaoEnc(c, o)), "texto", "toque-silaba")),
      rBolhasDe(rng, amostrar(ids, Math.min(3, ids.length), rng).map((id) => visaoEnc(c, id)), (a) => distratores(todos, idDaSkill(a.skill), 2, rng, ids).map((o) => visaoEnc(c, o))),
      ...embaralhar(ids, rng).map((id) => rodadaCompletarEncontro(c, rng, id)).filter((r): r is Rodada => r !== null).slice(0, 2),
    ],
  };
}

function mundo2(c: Indexed): NivelDef[] {
  const todosEnc = c.bundle.encontros.map((e) => e.id);
  const outrasVogais = (v: string, n: number, rng: Rng) => distratores(VOGAIS, v, n, rng).map((o) => visaoVogal(c, o));
  return [
    {
      id: "m2-vogais-conhecer", mundo: 2, icone: "🅰️", titulo: "Conhecer as vogais",
      gerar: (rng, o) => [
        rApresentar(VOGAIS.map((v) => visaoVogal(c, v))),
        ...amostrar(VOGAIS, 2, rng).map((v) => rEscolherOuvindo(rng, visaoVogal(c, v), outrasVogais(v, 2, rng), "texto", "toque-letra")),
        rBolhasDe(rng, amostrar(VOGAIS, 3, rng).map((v) => visaoVogal(c, v)), (a) => outrasVogais(idDaSkill(a.skill), 2, rng)),
        rMemoria(amostrar(VOGAIS, 4, rng).map((v) => ({ id: `letra:${v}`, skill: `letra:${v}`, a: visaoLetra(c, v, "maiuscula"), b: visaoLetra(c, v, "minuscula") })), "ache-par"),
        ...rodadasDeFala(c, rng, o, VOGAIS, 1),
      ],
    },
    {
      id: "m2-vogais-inicial", mundo: 2, icone: "🖼️", titulo: "Vogal no começo e no fim",
      gerar: (rng) => [
        // começa com... (palavra escrita ao lado da figura)
        ...amostrar(VOGAIS, 2, rng).flatMap((v) =>
          amostrar(palavrasComVogalInicial(c, v), 1, rng).map((pid) =>
            rEscolherVendo(rng, promptPalavra(c, pid), visaoVogal(c, v), outrasVogais(v, 2, rng), "texto", "letra-inicial"))),
        // termina com...
        ...amostrar(palavrasTerminadasEmVogal(c), 2, rng).map((pid) => rLetraFinal(c, rng, pid)),
        // ouvir a palavra e achar a figura
        ...amostrar(VOGAIS, 1, rng).flatMap((v) => amostrar(palavrasComVogalInicial(c, v), 1, rng).map((pid) =>
          rEscolherOuvindo(rng, visaoPalavraImagem(c, pid), palavrasDistratoras(c, pid, 2, rng).map((x) => visaoPalavraImagem(c, x)), "imagem", "toque-figura"))),
      ],
    },
    {
      id: "m2-vogais-caca", mundo: 2, icone: "🔍", titulo: "Caça às vogais e bolhas",
      gerar: (rng) => [
        ...amostrar(VOGAIS, 2, rng).map((v) => rCacar(c, rng, v, "ambas", distratores(alfabeto(c).filter((l) => !VOGAIS.includes(l)), v, 6, rng, letrasParecidas(c, v)))),
        rBolhasDe(rng, amostrar(VOGAIS, 4, rng).map((v) => visaoVogal(c, v)), (a) => outrasVogais(idDaSkill(a.skill), 3, rng)),
        ...amostrar(VOGAIS, 1, rng).map((v) => rEscolherOuvindo(rng, visaoVogal(c, v), outrasVogais(v, 3, rng), "texto", "toque-letra")),
      ],
    },
    {
      // Lição preliminar: ENSINA como duas vogais juntas formam um som novo, antes de praticar.
      id: "m2-enc-intro", mundo: 2, icone: "🤝", titulo: "Como as vogais se juntam",
      gerar: (rng) => [
        rExplicar(c, ["ai"]),
        rExplicar(c, ["ei", "ou"]),
        ...amostrar(["ai", "ei", "ou"], 2, rng).map((id) =>
          rEscolherOuvindo(rng, visaoEnc(c, id), distratores(todosEnc, id, 2, rng, ["ai", "ei", "oi", "ou"]).map((o) => visaoEnc(c, o)), "texto", "toque-silaba")),
        rBolhasDe(rng, amostrar(["ai", "ei", "ou"], 3, rng).map((id) => visaoEnc(c, id)), (a) => distratores(todosEnc, idDaSkill(a.skill), 2, rng, ["ai", "ei", "oi", "ou"]).map((o) => visaoEnc(c, o))),
      ],
    },
    nivelEncontros(c, 1, ["ai", "ei", "oi", "ui"]),
    nivelEncontros(c, 2, ["au", "eu", "ou"]),
    nivelEncontros(c, 3, ["ia", "io", "ua", "ao", "ae"]),
    {
      id: "m2-desafio", mundo: 2, icone: "🏆", desafio: true, titulo: "Desafio do Jardim das Vogais",
      gerar: (rng) => [
        ...amostrar(VOGAIS, 2, rng).map((v) => rEscolherOuvindo(rng, visaoVogal(c, v), outrasVogais(v, 3, rng), "texto", "toque-letra")),
        ...amostrar(todosEnc, 2, rng).map((e) => rEscolherOuvindo(rng, visaoEnc(c, e), distratores(todosEnc, e, 2, rng).map((o) => visaoEnc(c, o)), "texto", "toque-silaba")),
        rBolhasDe(rng, amostrar(todosEnc, 3, rng).map((e) => visaoEnc(c, e)), (a) => distratores(todosEnc, idDaSkill(a.skill), 2, rng).map((o) => visaoEnc(c, o))),
        ...amostrar(todosEnc, 6, rng).map((e) => rodadaCompletarEncontro(c, rng, e)).filter((r): r is Rodada => r !== null).slice(0, 2),
      ],
    },
  ];
}

/* --------------------------------- MUNDO 3 --------------------------------- */

/** Palavras cuja PRIMEIRA sílaba é `silId` (para "sílaba inicial" e memória). */
function palavrasQueComecamCom(c: Indexed, silId: string): string[] {
  return c.bundle.palavras.filter((p) => !p.estrangeira && p.silabas[0] === silId).map((p) => p.id);
}

interface Receita { escolher: number; bolhas: number; bolhasRodadas: number; cacar: number; inicial: number; memoria: number }
/** Três receitas alternadas entre as famílias, para a fase não ter sempre a mesma cara. */
const RECEITAS: Receita[] = [
  { escolher: 2, bolhas: 3, bolhasRodadas: 1, cacar: 0, inicial: 2, memoria: 3 },
  { escolher: 2, bolhas: 0, bolhasRodadas: 0, cacar: 2, inicial: 1, memoria: 3 },
  { escolher: 2, bolhas: 3, bolhasRodadas: 1, cacar: 1, inicial: 2, memoria: 0 },
];

function rodadasDeSilabas(c: Indexed, rng: Rng, sils: string[], r: Receita): Rodada[] {
  const rodadas: Rodada[] = [];
  for (const id of amostrar(sils, r.escolher, rng)) {
    rodadas.push(rEscolherOuvindo(rng, visaoSilaba(c, id), silabasVizinhas(c, id, 2, rng).map((o) => visaoSilaba(c, o)), "texto", "toque-silaba"));
  }
  for (let b = 0; b < r.bolhasRodadas; b++) {
    rodadas.push(rBolhasDe(rng, amostrar(sils, r.bolhas, rng).map((id) => visaoSilaba(c, id)),
      (a) => silabasVizinhas(c, idDaSkill(a.skill), 3, rng).map((o) => visaoSilaba(c, o))));
  }
  for (const id of amostrar(sils, r.cacar, rng)) rodadas.push(rCacarSilaba(c, rng, id));
  const comPalavra = sils.filter((s) => palavrasQueComecamCom(c, s).length > 0);
  for (const id of amostrar(comPalavra, r.inicial, rng)) {
    const pid = amostrar(palavrasQueComecamCom(c, id), 1, rng)[0];
    rodadas.push(rEscolherVendo(rng, promptPalavra(c, pid), visaoSilaba(c, id),
      silabasVizinhas(c, id, 2, rng).map((o) => visaoSilaba(c, o)), "texto", "silaba-inicial"));
  }
  if (r.memoria > 0 && comPalavra.length >= 3) {
    const pares = amostrar(comPalavra, Math.min(r.memoria, comPalavra.length), rng).map((id) => {
      const pid = amostrar(palavrasQueComecamCom(c, id), 1, rng)[0];
      return { id: `sil:${id}`, skill: `sil:${id}`, a: visaoSilaba(c, id), b: visaoPalavraImagem(c, pid) };
    });
    rodadas.push(rMemoria(pares, "ache-par"));
  }
  return rodadas;
}

function mundo3(c: Indexed): NivelDef[] {
  const niveis: NivelDef[] = [];
  for (let i = 0; i < FAMILIAS.length; i += 2) {
    const fams = FAMILIAS.slice(i, i + 2);
    const sils = fams.flatMap((f) => silabasDaFamilia(c, f).map((s) => s.id));
    const receita = RECEITAS[(i / 2) % RECEITAS.length];
    niveis.push({
      id: `m3-fam-${fams.map((f) => f.toLowerCase()).join("")}`, mundo: 3, icone: "🏭", titulo: `Famílias ${fams.join(" e ")}`,
      gerar: (rng) => [rApresentar(sils.map((id) => visaoSilaba(c, id))), ...rodadasDeSilabas(c, rng, sils, receita)],
    });
  }
  const qugu = ["QU", "GU"].flatMap((f) => silabasDaFamilia(c, f).map((s) => s.id));
  niveis.push({
    id: "m3-qugu", mundo: 3, icone: "🔑", titulo: "QUE QUI GUE GUI",
    gerar: (rng) => [
      rApresentar(qugu.map((id) => visaoSilaba(c, id))),
      ...rodadasDeSilabas(c, rng, qugu, { escolher: 2, bolhas: 3, bolhasRodadas: 1, cacar: 2, inicial: 0, memoria: 0 }),
    ],
  });
  const todas = c.bundle.silabas.filter((s) => s.grupo === "simples").map((s) => s.id);
  niveis.push({
    id: "m3-desafio", mundo: 3, icone: "🏆", desafio: true, titulo: "Desafio da Fábrica das Sílabas",
    gerar: (rng) => rodadasDeSilabas(c, rng, todas, { escolher: 2, bolhas: 3, bolhasRodadas: 1, cacar: 1, inicial: 2, memoria: 0 }),
  });
  return niveis;
}

/* --------------------------------- MUNDO 4 --------------------------------- */

/** Palavras do nível com 2+ sílabas (não há o que "montar" numa monossílaba), ordenadas por
 *  categoria e id: a divisão em grupos é estável. */
function palavrasOrdenadas(c: Indexed, nivel: number): string[] {
  const ids = palavrasDoNivel(c, nivel).filter((id) => c.palavraPorId.get(id)!.silabas.length >= 2);
  return ids.sort((a, b) => {
    const pa = c.palavraPorId.get(a)!, pb = c.palavraPorId.get(b)!;
    return pa.categoria.localeCompare(pb.categoria) || a.localeCompare(b);
  });
}

function dividir<T>(lista: T[], tamanho: number): T[][] {
  const grupos: T[][] = [];
  for (let i = 0; i < lista.length; i += tamanho) grupos.push(lista.slice(i, i + tamanho));
  if (grupos.length > 1 && grupos[grupos.length - 1].length < 4) {
    const resto = grupos.pop()!;
    grupos[grupos.length - 1].push(...resto);
  }
  return grupos;
}

/** Ferramentas de rodada de palavras, compartilhadas pelas receitas do Mundo 4. */
function ferramentasPalavras(c: Indexed, rng: Rng, ids: string[]) {
  const silabasDoGrupo = [...new Set(ids.flatMap((id) => c.palavraPorId.get(id)!.silabas))];
  return {
    montar: (id: string, extras: number) => rMontar(c, rng, id, extras),
    completar: (id: string) => {
      const p = c.palavraPorId.get(id)!;
      const i = Math.floor(rng() * p.silabas.length);
      return rCompletar(c, rng, id, i, amostrar(silabasDoGrupo.filter((s) => s !== p.silabas[i]), 2, rng));
    },
    ouvirFigura: (id: string) =>
      rEscolherOuvindo(rng, visaoPalavraImagem(c, id), palavrasDistratoras(c, id, 2, rng).map((o) => visaoPalavraImagem(c, o)), "imagem", "toque-figura"),
    leia: (id: string) => rLeiaEscolha(c, rng, id),
    /** "mesmo som" e "rima" precisam de uma palavra parceira; sorteia uma que a tenha */
    rima: () => rRima(c, rng, amostrar(palavrasComRima(c), 1, rng)[0]),
    mesmoSom: () => rMesmoSom(c, rng, amostrar(palavrasComParceiraInicial(c), 1, rng)[0]),
  };
}

const sem = <T,>(x: T | null): x is T => x !== null;

function nivelPalavras(c: Indexed, nivelPal: number, k: number, ids: string[]): NivelDef {
  const cat = c.palavraPorId.get(ids[0])!.categoria;
  const nome = NOMES_CATEGORIA[cat] ?? cat;
  const extras = nivelPal === 1 ? 0 : 1;
  return {
    id: `m4-n${nivelPal}-${k}`, mundo: 4, icone: EMOJI_CATEGORIA[cat] ?? "📖", titulo: `${nome} (${ids.length} palavras)`,
    gerar: (rng) => {
      const o = embaralhar(ids, rng);
      const f = ferramentasPalavras(c, rng, ids);
      const intro = rApresentarPalavras(c, ids);
      // três receitas alternadas entre as fases do mundo (fases curtas, no máximo 2 iguais)
      switch ((k - 1) % 3) {
        case 0: // montar em destaque
          return [intro, ...o.slice(0, 2).map((id) => f.montar(id, extras)), f.completar(o[2]), f.ouvirFigura(o[3]), rContar(c, rng, o[4])].filter(sem);
        case 1: // ouvir, contar e rimar
          return [intro, f.ouvirFigura(o[0]), f.montar(o[1], extras), rContar(c, rng, o[2]), f.completar(o[3]), f.rima()].filter(sem);
        default: // LER: leia e escolha, memória palavra↔figura
          return [intro, f.leia(o[0]), f.completar(o[1]), f.montar(o[2], extras), rMemoriaPalavras(c, amostrar(ids, 4, rng)), f.mesmoSom()].filter(sem);
      }
    },
  };
}

function mundo4(c: Indexed): NivelDef[] {
  const niveis: NivelDef[] = [];
  for (const nivelPal of [1, 2]) {
    dividir(palavrasOrdenadas(c, nivelPal), 6).forEach((ids, i) => niveis.push(nivelPalavras(c, nivelPal, i + 1, ids)));
  }
  const multi = [...palavrasOrdenadas(c, 1), ...palavrasOrdenadas(c, 2)];
  niveis.push({
    id: "m4-contar", mundo: 4, icone: "👏", titulo: "Quantas sílabas?",
    gerar: (rng) => {
      const ps = amostrar(multi, 5, rng);
      const f = ferramentasPalavras(c, rng, ps);
      // contar sílabas, montar a palavra e ouvir a figura: não é tudo igual
      return [...ps.slice(0, 2).map((id) => rContar(c, rng, id)), ...ps.slice(2, 4).map((id) => rMontar(c, rng, id, 0)), f.ouvirFigura(ps[4])];
    },
  });
  niveis.push({
    id: "m4-desafio", mundo: 4, icone: "🏆", desafio: true, titulo: "Desafio do Juntando Sílabas",
    gerar: (rng) => {
      const ps = amostrar(multi, 8, rng);
      const f = ferramentasPalavras(c, rng, ps);
      return [
        ...ps.slice(0, 2).map((id) => f.montar(id, 1)),
        f.completar(ps[2]),
        ...ps.slice(3, 5).map(f.leia),
        f.ouvirFigura(ps[5]),
        rContar(c, rng, ps[6]),
        f.rima(),
      ].filter(sem);
    },
  });
  return niveis;
}

/* ---------------------------------- MUNDOS ---------------------------------- */

const SEM_NIVEIS: NivelDef[] = [];

/** Aplica `intercalar` a todas as fases para que atividades iguais não fiquem em sequência. */
function comVariedade(niveis: NivelDef[]): NivelDef[] {
  return niveis.map((n) => ({ ...n, gerar: (rng: Rng, o?: GerarOpts) => intercalar(n.gerar(rng, o)) }));
}

export function montarMundos(c: Indexed): MundoDef[] {
  return [
    { id: 1, nome: "Reino das Letras", emoji: "🏰", cor: "from-pink-400 to-fuchsia-500", disponivel: true, descricao: "Conheça todas as letras", niveis: comVariedade(mundo1(c)) },
    { id: 2, nome: "Jardim das Vogais", emoji: "🌷", cor: "from-lime-400 to-emerald-500", disponivel: true, descricao: "A E I O U e seus encontros", niveis: comVariedade(mundo2(c)) },
    { id: 3, nome: "Fábrica das Sílabas", emoji: "🏭", cor: "from-amber-400 to-orange-500", disponivel: true, descricao: "BA BE BI BO BU e todas as famílias", niveis: comVariedade(mundo3(c)) },
    { id: 4, nome: "Juntando Sílabas", emoji: "🧩", cor: "from-sky-400 to-blue-500", disponivel: true, descricao: "BO + LA = BOLA", niveis: comVariedade(mundo4(c)) },
    { id: 5, nome: "Mundo das Palavras", emoji: "🍎", cor: "from-red-400 to-rose-500", disponivel: false, descricao: "Vocabulário por temas", niveis: SEM_NIVEIS },
    { id: 6, nome: "Sílabas Complexas", emoji: "🧱", cor: "from-violet-400 to-purple-500", disponivel: false, descricao: "BRA, TRE, NHO, LHA…", niveis: SEM_NIVEIS },
    { id: 7, nome: "Escola de Escrita", emoji: "✏️", cor: "from-teal-400 to-cyan-500", disponivel: false, descricao: "Escreva com o dedinho", niveis: SEM_NIVEIS },
    { id: 8, nome: "Minha Voz Mágica", emoji: "🎤", cor: "from-fuchsia-400 to-pink-500", disponivel: false, descricao: "Fale com a Lia", niveis: SEM_NIVEIS },
    { id: 9, nome: "Construindo Frases", emoji: "💬", cor: "from-indigo-400 to-blue-500", disponivel: false, descricao: "Palavras viram frases", niveis: SEM_NIVEIS },
    { id: 10, nome: "Pequena Leitora", emoji: "📖", cor: "from-orange-400 to-amber-500", disponivel: false, descricao: "Pequenos textos", niveis: SEM_NIVEIS },
    { id: 11, nome: "Biblioteca Encantada", emoji: "📚", cor: "from-green-400 to-teal-500", disponivel: false, descricao: "Histórias para ler", niveis: SEM_NIVEIS },
    { id: 12, nome: "Grande Aventura da Leitura", emoji: "🏆", cor: "from-yellow-400 to-amber-500", disponivel: false, descricao: "Leitura independente", niveis: SEM_NIVEIS },
  ];
}

export function acharNivel(mundos: MundoDef[], nivelId: string): { mundo: MundoDef; nivel: NivelDef; indice: number } | null {
  for (const m of mundos) {
    const i = m.niveis.findIndex((n) => n.id === nivelId);
    if (i >= 0) return { mundo: m, nivel: m.niveis[i], indice: i };
  }
  return null;
}
