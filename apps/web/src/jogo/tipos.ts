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
  /** Rótulo da FIGURA em si (leitor de tela e texto de reserva se a imagem não carregar). Em uma
   *  letra com figura de exemplo é a palavra ("ABACAXI"), não "letra A". */
  imagemRotulo?: string;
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
  /** o que a criança vê/ouve para decidir. `legenda`: a palavra ESCRITA ao lado da figura, em
   *  outra cor. Sem `audio`, a criança precisa LER (atividade "leia e escolha"). */
  prompt: { audio?: string; texto?: string; imagem?: string; rotulo: string; legenda?: string };
  opcoes: Visao[];
  modoOpcoes: "texto" | "imagem";
  correta: string; // chave da opção correta
  skill: string;
  chute: number;
  /** O que a professora faz ao acertar: "repetir-som" (pausa, repete a letra/sílaba/palavra) ou
   *  "muito-bem" (diz só "Muito bem!" e NÃO repete o som). */
  aoAcertar: "repetir-som" | "muito-bem";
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

/** Lição que ENSINA (sem pontuar): duas vogais se juntam e formam um som novo (AI, EI, OU...). */
export interface Explicar extends Base {
  motor: "explicar";
  passos: {
    a: Visao; // 1ª vogal
    b: Visao; // 2ª vogal
    juntas: Visao; // o encontro (áudio do som novo)
    exemplo: Visao; // palavra com figura
    destaque: [number, number]; // onde o encontro aparece na palavra: [início, tamanho]
  }[];
}

/** Falar no microfone o nome da letra. Reconhecimento REAL (serviço de voz do PC); nunca pune. */
export interface Falar extends Base {
  motor: "falar";
  letra: Visao; // a letra a falar (o áudio é o nome dela, usado como modelo)
  esperado: string; // id da letra ("b")
}

export type Rodada = Apresentar | Escolher | Memoria | Cacar | Montar | Completar | Bolhas | Contar | Explicar | Falar;
export type Motor = Rodada["motor"];

export interface NivelDef {
  id: string;
  mundo: number;
  titulo: string;
  icone: string;
  desafio?: boolean;
  gerar: (rng: import("./rng").Rng, opts?: GerarOpts) => Rodada[];
}

/** Opções de geração de um nível. */
export interface GerarOpts {
  /** Letras que podem ser FALADAS no microfone agora. Vazio/ausente = sem atividades de voz
   *  (os responsáveis não autorizaram, ou o serviço de voz não está no ar, ou a letra não é
   *  reconhecida de forma confiável). */
  voz?: string[];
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
