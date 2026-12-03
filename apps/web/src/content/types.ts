/** Formato de /generated/content.json (gerado por `tools bundle`). */

export interface Letra {
  id: string;
  maiuscula: string;
  minuscula: string;
  nome: string;
  tipo: "vogal" | "consoante";
  exemplo: string; // id da palavra-exemplo
  parecidas: string[];
  audioNome: string;
  audioSom: string;
}

export interface Vogal {
  id: string;
  texto: string;
  fala: string;
  exemplo: string;
  audio: string;
}

export interface Encontro extends Vogal {}

export interface Silaba {
  id: string;
  texto: string;
  tipo: "V" | "CV" | "CVC" | "DIT" | "NAS" | "DIG" | "CCV";
  dificuldade: 1 | 3 | 4;
  familia: string | null;
  grupo: string;
  mundo: number | null;
  falaAuto: boolean;
  audio: string;
  audioLento: string;
}

export interface Palavra {
  id: string;
  texto: string;
  silabas: string[]; // ids de sílaba (vazio em palavras estrangeiras)
  silabasTexto: string[];
  categoria: string;
  imagem: string; // caminho relativo a /generated/
  estrangeira: boolean;
  nivel: 1 | 2 | 3 | 4 | null;
  audio: string;
  audioLento: string;
}

export interface Instrucao {
  id: string;
  texto: string;
  audio: string;
}

export interface AudioInfo {
  d: number | null; // duração em segundos (null em gravação humana)
  fonte: "tts" | "humana";
  grupo: string;
  revisar: boolean; // pronúncia aproximada: precisa de revisão/gravação humana
}

export interface Bundle {
  versao: number;
  meta: { app: { nome: string; slogan: string }; mascote: { nome: string; especie: string } };
  letras: Letra[];
  vogais: Vogal[];
  encontros: Encontro[];
  silabas: Silaba[];
  palavras: Palavra[];
  instrucoes: Instrucao[];
  falas: Record<string, { id: string; texto: string; audio: string }[]>;
  audio: Record<string, AudioInfo>;
}
