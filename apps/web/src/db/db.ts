import Dexie, { type Table } from "dexie";

export interface Perfil {
  id: 1;
  nome: string;
  criadoEm: number;
}

export interface ProgressoNivel {
  id: string; // id do nível, ex.: "m1-g1-conhecer"
  concluido: boolean;
  melhorEstrelas: 0 | 1 | 2 | 3;
  tentativas: number; // quantas vezes foi concluído
  ultimaVez: number;
}

/** Uma resposta da criança a um item, em uma atividade. Base do motor adaptativo (M3). */
export interface Tentativa {
  id?: number;
  skill: string; // "letra:b", "sil:ba", "pal:bola"...
  acertouPrimeira: boolean;
  chute: number; // probabilidade de acertar por acaso (1/nº de opções)
  nivelId: string;
  motor: string;
  ts: number;
}

export interface Carteira {
  id: 1;
  scrish: number; // só aumenta: nunca há débito por erro ou falta de uso
}

/** Cada ganho de Scrish. Só créditos (compras da loja entram no M5). */
export interface Credito {
  id?: number;
  valor: number;
  motivo: string;
  ts: number;
}

export interface Sessao {
  id?: number;
  inicio: number;
  segundos: number; // tempo ativo acumulado
}

export class BancoLetras extends Dexie {
  perfil!: Table<Perfil, number>;
  niveis!: Table<ProgressoNivel, string>;
  tentativas!: Table<Tentativa, number>;
  carteira!: Table<Carteira, number>;
  ledger!: Table<Credito, number>;
  sessoes!: Table<Sessao, number>;

  constructor(nome = "mundo-das-letras") {
    super(nome);
    this.version(1).stores({
      perfil: "id",
      niveis: "id",
      tentativas: "++id, skill, nivelId, ts",
      carteira: "id",
      ledger: "++id, ts",
      sessoes: "++id, inicio",
    });
  }
}

export let db = new BancoLetras();

/** Só para testes: troca o banco por um novo e vazio. */
export function recriarBancoParaTeste(nome: string) {
  db = new BancoLetras(nome);
  return db;
}
