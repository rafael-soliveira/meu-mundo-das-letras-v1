const CHAVE = "mdl-liberar-tudo";

/** Os RESPONSÁVEIS podem liberar todos os mundos e fases de uma vez (para conferir o conteúdo, ou
 *  se a criança já domina tudo). Por padrão: desligado — a criança avança jogando. */
export function todasLiberadas(): boolean {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

export function definirTodasLiberadas(v: boolean) {
  try {
    localStorage.setItem(CHAVE, v ? "1" : "0");
  } catch {
    /* sem armazenamento: continua desligado */
  }
}
