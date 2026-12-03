/** Tipos do motor de jogos. Cada Rodada é DADO puro: quem a desenha é um motor (componente). */

/** Algo que aparece na tela e tem áudio: uma letra, sílaba, palavra ou figura. */
export interface Visao {
  chave: string; // único dentro da rodada (e entre opções)
  skill: string; // habilidade avaliada: "letra:b", "sil:ba", "pal:bola", "vogal:a", "enc:ai"
  texto?: string;
  imagem?: string; // URL
  audio: string; // id do áudio principal
  audioLento?: string;
  rotulo: string; // texto de acessibilidade
}

export interface ResultadoItem {
  skill: string;
  acertouPrimeira: boolean;
  chute: number; // chance de acertar por acaso (usada pelo motor adaptativo)
}
export interface ResultadoRodada {
  itens: ResultadoItem[];
  erros: number;
}

interface Base {
  /** id do áudio da instrução (instr-…); também aparece escrito na tela. */
  instrucao: string;
}

export interface Apresentar extends Base {
  motor: "apresentar";
  itens: Visao[];
  /** palavras: mostra as sílabas e permite "ouvir por sílabas" */
  silabas?: { chave: string; textos: string[]; audios: string[] }[];
}

export interface Escolher extends Base {
  motor: "escolher";
  /** o que a criança vê/ouve para decidir */
  prompt: { audio?: string; texto?: string; imagem?: string; rotulo: string };
  opcoes: Visao[];
  modoOpcoes: "texto" | "imagem";
  correta: string; // chave da opção correta
  skill: string;
  chute: number;
}

export interface Memoria extends Base {
  motor: "memoria";
  pares: { id: string; skill: string; a: Visao; b: Visao }[];
}

export interface Cacar extends Base {
  motor: "cacar";
  skill: string;
  alvo: Visao; // o que a Lia pede (áudio do nome da letra)
  celulas: { chave: string; texto: string; ehAlvo: boolean }[];
}

export interface Montar extends Base {
  motor: "montar";
  palavra: Visao; // figura + áudio da palavra
  pecas: Visao[]; // embaralhadas
  ordem: string[]; // chaves das peças na ordem certa
  modo: "silabas" | "letras";
  skills: string[];
}

export interface Completar extends Base {
  motor: "completar";
  palavra: Visao;
  partes: { texto: string; lacuna: boolean }[];
  opcoes: Visao[];
  correta: string;
  skill: string;
  chute: number;
}

export interface Bolhas extends Base {
  motor: "bolhas";
  passos: { alvo: Visao; opcoes: Visao[]; correta: string }[];
}

export interface Contar extends Base {
  motor: "contar";
  palavra: Visao;
  silabas: Visao[];
  correta: number;
  opcoes: number[];
  skill: string;
}

export type Rodada = Apresentar | Escolher | Memoria | Cacar | Montar | Completar | Bolhas | Contar;
export type Motor = Rodada["motor"];

export interface NivelDef {
  id: string;
  mundo: number;
  titulo: string;
  icone: string;
  desafio?: boolean;
  gerar: (rng: import("./rng").Rng) => Rodada[];
}

export interface MundoDef {
  id: number;
  nome: string;
  descricao: string;
  emoji: string;
  cor: string; // classes tailwind do gradiente
  disponivel: boolean; // false: "em breve"
  niveis: NivelDef[];
}
