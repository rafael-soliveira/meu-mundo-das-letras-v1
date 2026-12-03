import type { Indexed } from "@/content/loader";
import { amostrar, embaralhar, type Rng } from "./rng";
import {
  distratores, letrasParecidas, palavrasDistratoras, palavrasDoNivel, rApresentar, rApresentarPalavras, rBolhas, rCacar,
  rCompletar, rContar, rEscolherOuvindo, rEscolherVendo, rMemoria, rMontar, silabasDaFamilia, silabasVizinhas,
} from "./rodadas";
import type { MundoDef, NivelDef, Rodada, Visao } from "./tipos";
import {
  visaoEnc, visaoLetra, visaoLetraComExemplo, visaoPalavraImagem, visaoSilaba, visaoVogal,
} from "./visao";
import { GENERATED } from "@/content/loader";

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

/* --------------------------------- MUNDO 1 --------------------------------- */

function nivelLetrasConhecer(c: Indexed, k: number, ids: string[]): NivelDef {
  return {
    id: `m1-g${k}-conhecer`, mundo: 1, icone: "👀", titulo: `Conhecer ${ids[0].toUpperCase()}–${ids[ids.length - 1].toUpperCase()}`,
    gerar: (rng) => [
      rApresentar(ids.map((id) => visaoLetraComExemplo(c, id))),
      ...embaralhar(ids, rng).map((id) =>
        rEscolherOuvindo(rng, visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(ids, id, 2, rng, letrasParecidas(c, id))), "texto", "toque-letra"),
      ),
    ],
  };
}

function nivelLetrasFormas(c: Indexed, k: number, ids: string[]): NivelDef {
  return {
    id: `m1-g${k}-formas`, mundo: 1, icone: "🔠", titulo: `Grandes e pequenas ${ids[0].toUpperCase()}–${ids[ids.length - 1].toUpperCase()}`,
    gerar: (rng) => {
      const tres = amostrar(ids, 3, rng);
      const duas = amostrar(ids, 2, rng);
      const quatro = amostrar(ids, Math.min(4, ids.length), rng);
      const rodadas: Rodada[] = [
        ...tres.map((id) => {
          const grande = visaoLetra(c, id, "maiuscula");
          const outras = distratores(ids, id, 2, rng).map((o) => visaoLetra(c, o, "minuscula"));
          return rEscolherVendo(rng, { texto: grande.texto, rotulo: `letra ${grande.texto}` }, visaoLetra(c, id, "minuscula"), outras, "texto", "letra-minuscula");
        }),
        ...duas.map((id) => rCacar(c, rng, id, "ambas", distratores(alfabeto(c), id, 6, rng, letrasParecidas(c, id)))),
        rMemoria(quatro.map((id) => ({ id: `letra:${id}`, skill: `letra:${id}`, a: visaoLetra(c, id, "maiuscula"), b: visaoLetra(c, id, "minuscula") })), "ache-par"),
      ];
      return rodadas;
    },
  };
}

function nivelLetrasPalavras(c: Indexed, k: number, ids: string[]): NivelDef {
  return {
    id: `m1-g${k}-palavras`, mundo: 1, icone: "🖼️", titulo: `Letra inicial ${ids[0].toUpperCase()}–${ids[ids.length - 1].toUpperCase()}`,
    gerar: (rng) => {
      const escolhas = embaralhar(ids, rng).map((id) => {
        const ex = c.palavraPorId.get(c.letraPorId.get(id)!.exemplo)!;
        const p = { audio: ex.audio, imagem: `${GENERATED}/${ex.imagem}`, rotulo: ex.texto };
        return rEscolherVendo(rng, p, visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(ids, id, 2, rng)), "texto", "letra-inicial");
      });
      const pares = amostrar(ids, Math.min(4, ids.length), rng).map((id) => {
        const ex = c.letraPorId.get(id)!.exemplo;
        return { id: `letra:${id}`, skill: `letra:${id}`, a: visaoPalavraImagem(c, ex), b: visaoLetra(c, id, "maiuscula") };
      });
      return [...escolhas, rMemoria(pares, "ache-par")];
    },
  };
}

function mundo1(c: Indexed): NivelDef[] {
  const niveis = GRUPOS_LETRAS.flatMap((ids, i) => [
    nivelLetrasConhecer(c, i + 1, ids), nivelLetrasFormas(c, i + 1, ids), nivelLetrasPalavras(c, i + 1, ids),
  ]);
  niveis.push({
    id: "m1-desafio", mundo: 1, icone: "🏆", desafio: true, titulo: "Desafio do Reino das Letras",
    gerar: (rng) => {
      const confusas = amostrar(["b", "d", "p", "q", "m", "n", "u", "v", "f", "t", "g", "s", "z"], 6, rng);
      return [
        ...confusas.slice(0, 4).map((id) =>
          rEscolherOuvindo(rng, visaoLetra(c, id, "maiuscula"), letrasM(c, distratores(alfabeto(c), id, 3, rng, letrasParecidas(c, id))), "texto", "toque-letra")),
        ...confusas.slice(4, 6).map((id) => rCacar(c, rng, id, "ambas", distratores(alfabeto(c), id, 6, rng, letrasParecidas(c, id)))),
        ...amostrar(alfabeto(c), 2, rng).map((id) => {
          const ex = c.palavraPorId.get(c.letraPorId.get(id)!.exemplo)!;
          return rEscolherVendo(rng, { audio: ex.audio, imagem: `${GENERATED}/${ex.imagem}`, rotulo: ex.texto }, visaoLetra(c, id, "maiuscula"),
            letrasM(c, distratores(alfabeto(c), id, 3, rng)), "texto", "letra-inicial");
        }),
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

/** Índice da sílaba da palavra que contém o encontro (ex.: PAPAI contém AI -> 1), ou -1. */
export function indiceSilabaComEncontro(c: Indexed, encId: string): { palavra: string; indice: number } | null {
  const e = c.encPorId.get(encId)!;
  const alvo = foldTexto(e.texto);
  const p = c.palavraPorId.get(e.exemplo);
  if (!p || p.estrangeira) return null;
  const i = p.silabasTexto.findIndex((s) => foldTexto(s).includes(alvo));
  return i >= 0 ? { palavra: p.id, indice: i } : null;
}
const foldTexto = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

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
      ...embaralhar(ids, rng).map((id) =>
        rEscolherOuvindo(rng, visaoEnc(c, id), distratores(todos, id, 2, rng, ids).map((o) => visaoEnc(c, o)), "texto", "toque-silaba")),
      ...ids.map((id) => rodadaCompletarEncontro(c, rng, id)).filter((r): r is Rodada => r !== null),
    ],
  };
}

function mundo2(c: Indexed): NivelDef[] {
  const todosEnc = c.bundle.encontros.map((e) => e.id);
  return [
    {
      id: "m2-vogais-conhecer", mundo: 2, icone: "🅰️", titulo: "Conhecer as vogais",
      gerar: (rng) => [
        rApresentar(VOGAIS.map((v) => visaoVogal(c, v))),
        ...embaralhar(VOGAIS, rng).map((v) => rEscolherOuvindo(rng, visaoVogal(c, v), distratores(VOGAIS, v, 2, rng).map((o) => visaoVogal(c, o)), "texto", "toque-letra")),
      ],
    },
    {
      id: "m2-vogais-inicial", mundo: 2, icone: "🖼️", titulo: "Vogal que começa a palavra",
      gerar: (rng) =>
        embaralhar(VOGAIS, rng).flatMap((v) => {
          const ps = palavrasComVogalInicial(c, v);
          return amostrar(ps, 1, rng).map((pid) => {
            const p = c.palavraPorId.get(pid)!;
            return rEscolherVendo(rng, { audio: p.audio, imagem: `${GENERATED}/${p.imagem}`, rotulo: p.texto }, visaoVogal(c, v),
              distratores(VOGAIS, v, 2, rng).map((o) => visaoVogal(c, o)), "texto", "letra-inicial");
          });
        }),
    },
    {
      id: "m2-vogais-caca", mundo: 2, icone: "🔍", titulo: "Caça às vogais e bolhas",
      gerar: (rng) => [
        ...amostrar(VOGAIS, 3, rng).map((v) => rCacar(c, rng, v, "ambas", distratores(alfabeto(c).filter((l) => !VOGAIS.includes(l)), v, 6, rng, letrasParecidas(c, v)))),
        rBolhas(amostrar(VOGAIS, 4, rng).map((v) => {
          const alvo = visaoVogal(c, v);
          const outros = distratores(VOGAIS, v, 3, rng).map((o) => visaoVogal(c, o));
          return { alvo, opcoes: embaralhar([alvo, ...outros], rng), correta: alvo.chave };
        })),
      ],
    },
    nivelEncontros(c, 1, ["ai", "ei", "oi", "ui"]),
    nivelEncontros(c, 2, ["au", "eu", "ou"]),
    nivelEncontros(c, 3, ["ia", "io", "ua", "ao", "ae"]),
    {
      id: "m2-desafio", mundo: 2, icone: "🏆", desafio: true, titulo: "Desafio do Jardim das Vogais",
      gerar: (rng) => [
        ...amostrar(VOGAIS, 3, rng).map((v) => rEscolherOuvindo(rng, visaoVogal(c, v), distratores(VOGAIS, v, 3, rng).map((o) => visaoVogal(c, o)), "texto", "toque-letra")),
        ...amostrar(todosEnc, 3, rng).map((e) => rEscolherOuvindo(rng, visaoEnc(c, e), distratores(todosEnc, e, 2, rng).map((o) => visaoEnc(c, o)), "texto", "toque-silaba")),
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

function rodadasDeSilabas(c: Indexed, rng: Rng, sils: string[], opts: { escolher: number; bolhas: number; inicial: number; memoria: number }): Rodada[] {
  const rodadas: Rodada[] = [];
  for (const id of amostrar(sils, opts.escolher, rng)) {
    rodadas.push(rEscolherOuvindo(rng, visaoSilaba(c, id), silabasVizinhas(c, id, 2, rng).map((o) => visaoSilaba(c, o)), "texto", "toque-silaba"));
  }
  if (opts.bolhas > 0) {
    rodadas.push(rBolhas(amostrar(sils, opts.bolhas, rng).map((id) => {
      const alvo = visaoSilaba(c, id);
      const outros = silabasVizinhas(c, id, 3, rng).map((o) => visaoSilaba(c, o));
      return { alvo, opcoes: embaralhar([alvo, ...outros], rng), correta: alvo.chave };
    })));
  }
  const comPalavra = sils.filter((s) => palavrasQueComecamCom(c, s).length > 0);
  for (const id of amostrar(comPalavra, opts.inicial, rng)) {
    const pid = amostrar(palavrasQueComecamCom(c, id), 1, rng)[0];
    const p = c.palavraPorId.get(pid)!;
    rodadas.push(rEscolherVendo(rng, { audio: p.audio, imagem: `${GENERATED}/${p.imagem}`, rotulo: p.texto }, visaoSilaba(c, id),
      silabasVizinhas(c, id, 2, rng).map((o) => visaoSilaba(c, o)), "texto", "silaba-inicial"));
  }
  if (opts.memoria > 0 && comPalavra.length >= 3) {
    const pares = amostrar(comPalavra, Math.min(opts.memoria, comPalavra.length), rng).map((id) => {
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
    niveis.push({
      id: `m3-fam-${fams.map((f) => f.toLowerCase()).join("")}`, mundo: 3, icone: "🏭", titulo: `Famílias ${fams.join(" e ")}`,
      gerar: (rng) => [
        rApresentar(sils.map((id) => visaoSilaba(c, id))),
        ...rodadasDeSilabas(c, rng, sils, { escolher: 4, bolhas: 4, inicial: 2, memoria: 4 }),
      ],
    });
  }
  const qugu = ["QU", "GU"].flatMap((f) => silabasDaFamilia(c, f).map((s) => s.id));
  niveis.push({
    id: "m3-qugu", mundo: 3, icone: "🔑", titulo: "QUE QUI GUE GUI",
    gerar: (rng) => [rApresentar(qugu.map((id) => visaoSilaba(c, id))), ...rodadasDeSilabas(c, rng, qugu, { escolher: 4, bolhas: 4, inicial: 0, memoria: 0 })],
  });
  const todas = c.bundle.silabas.filter((s) => s.grupo === "simples").map((s) => s.id);
  niveis.push({
    id: "m3-desafio", mundo: 3, icone: "🏆", desafio: true, titulo: "Desafio da Fábrica das Sílabas",
    gerar: (rng) => rodadasDeSilabas(c, rng, todas, { escolher: 4, bolhas: 4, inicial: 2, memoria: 0 }),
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

function nivelPalavras(c: Indexed, nivelPal: number, k: number, ids: string[]): NivelDef {
  const cat = c.palavraPorId.get(ids[0])!.categoria;
  const nome = NOMES_CATEGORIA[cat] ?? cat;
  return {
    id: `m4-n${nivelPal}-${k}`, mundo: 4, icone: EMOJI_CATEGORIA[cat] ?? "📖", titulo: `${nome} (${ids.length} palavras)`,
    gerar: (rng) => {
      const ordem = embaralhar(ids, rng);
      const silabasDoGrupo = [...new Set(ids.flatMap((id) => c.palavraPorId.get(id)!.silabas))];
      const montar = ordem.slice(0, 3).map((id) => rMontar(c, rng, id, nivelPal === 1 ? 0 : 1));
      const completar = ordem.slice(3, 5).map((id) => {
        const p = c.palavraPorId.get(id)!;
        const i = Math.floor(rng() * p.silabas.length);
        return rCompletar(c, rng, id, i, amostrar(silabasDoGrupo.filter((s) => s !== p.silabas[i]), 2, rng));
      });
      const ouvir = ordem.slice(-2).map((id) =>
        rEscolherOuvindo(rng, visaoPalavraImagem(c, id), palavrasDistratoras(c, id, 2, rng).map((o) => visaoPalavraImagem(c, o)), "imagem", "toque-figura"));
      return [rApresentarPalavras(c, ids), ...montar, ...completar, ...ouvir];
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
    gerar: (rng) => amostrar(multi, 6, rng).map((id) => rContar(c, rng, id)),
  });
  niveis.push({
    id: "m4-desafio", mundo: 4, icone: "🏆", desafio: true, titulo: "Desafio do Juntando Sílabas",
    gerar: (rng) => {
      const ps = amostrar(multi, 8, rng);
      return [
        ...ps.slice(0, 3).map((id) => rMontar(c, rng, id, 1)),
        ...ps.slice(3, 5).map((id) => {
          const p = c.palavraPorId.get(id)!;
          const i = Math.floor(rng() * p.silabas.length);
          return rCompletar(c, rng, id, i, silabasVizinhas(c, p.silabas[i], 2, rng));
        }),
        ...ps.slice(5, 7).map((id) => rEscolherOuvindo(rng, visaoPalavraImagem(c, id), palavrasDistratoras(c, id, 2, rng).map((o) => visaoPalavraImagem(c, o)), "imagem", "toque-figura")),
        rContar(c, rng, ps[7]),
      ];
    },
  });
  return niveis;
}

/* ---------------------------------- MUNDOS ---------------------------------- */

const SEM_NIVEIS: NivelDef[] = [];

export function montarMundos(c: Indexed): MundoDef[] {
  return [
    { id: 1, nome: "Reino das Letras", emoji: "🏰", cor: "from-pink-400 to-fuchsia-500", disponivel: true, descricao: "Conheça todas as letras", niveis: mundo1(c) },
    { id: 2, nome: "Jardim das Vogais", emoji: "🌷", cor: "from-lime-400 to-emerald-500", disponivel: true, descricao: "A E I O U e seus encontros", niveis: mundo2(c) },
    { id: 3, nome: "Fábrica das Sílabas", emoji: "🏭", cor: "from-amber-400 to-orange-500", disponivel: true, descricao: "BA BE BI BO BU e todas as famílias", niveis: mundo3(c) },
    { id: 4, nome: "Juntando Sílabas", emoji: "🧩", cor: "from-sky-400 to-blue-500", disponivel: true, descricao: "BO + LA = BOLA", niveis: mundo4(c) },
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
