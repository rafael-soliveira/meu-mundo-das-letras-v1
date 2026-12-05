import { GENERATED, type Indexed } from "@/content/loader";
import type { Visao } from "./tipos";

export type Caixa = "maiuscula" | "minuscula" | "ambas";

/** Letra para reconhecer: o áudio é o NOME da letra ("bê"). */
export function visaoLetra(c: Indexed, id: string, caixa: Caixa = "ambas"): Visao {
  const l = c.letraPorId.get(id)!;
  const texto = caixa === "maiuscula" ? l.maiuscula : caixa === "minuscula" ? l.minuscula : `${l.maiuscula}${l.minuscula}`;
  return { chave: `letra:${id}:${caixa}`, skill: `letra:${id}`, texto, audio: l.audioNome, rotulo: `letra ${l.maiuscula}` };
}

/** Letra para apresentar: mostra a figura da palavra-exemplo e fala "bê, de bola". */
export function visaoLetraComExemplo(c: Indexed, id: string): Visao {
  const l = c.letraPorId.get(id)!;
  const ex = c.palavraPorId.get(l.exemplo)!;
  return { ...visaoLetra(c, id, "ambas"), audio: l.audioSom, imagem: `${GENERATED}/${ex.imagem}`, imagemRotulo: ex.texto };
}

export function visaoVogal(c: Indexed, id: string): Visao {
  const v = c.vogalPorId.get(id)!;
  return { chave: `vogal:${id}`, skill: `vogal:${id}`, texto: v.texto, audio: v.audio, rotulo: `vogal ${v.texto}` };
}

export function visaoEnc(c: Indexed, id: string): Visao {
  const e = c.encPorId.get(id)!;
  return { chave: `enc:${id}`, skill: `enc:${id}`, texto: e.texto, audio: e.audio, rotulo: `encontro ${e.texto}` };
}

export function visaoSilaba(c: Indexed, id: string, chave?: string): Visao {
  const s = c.silabaPorId.get(id)!;
  return { chave: chave ?? `sil:${id}`, skill: `sil:${id}`, texto: s.texto, audio: s.audio, audioLento: s.audioLento, rotulo: `sílaba ${s.texto}` };
}

export function visaoPalavraTexto(c: Indexed, id: string): Visao {
  const p = c.palavraPorId.get(id)!;
  return { chave: `pal:${id}:t`, skill: `pal:${id}`, texto: p.texto, audio: p.audio, audioLento: p.audioLento, rotulo: p.texto };
}

export function visaoPalavraImagem(c: Indexed, id: string): Visao {
  const p = c.palavraPorId.get(id)!;
  return { chave: `pal:${id}:i`, skill: `pal:${id}`, imagem: `${GENERATED}/${p.imagem}`, audio: p.audio, audioLento: p.audioLento, rotulo: p.texto };
}

export function visaoPalavraCompleta(c: Indexed, id: string): Visao {
  return { ...visaoPalavraImagem(c, id), texto: c.palavraPorId.get(id)!.texto, chave: `pal:${id}` };
}
