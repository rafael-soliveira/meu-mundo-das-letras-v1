import { useEffect } from "react";
import { registerSW } from "virtual:pwa-register";

/**
 * Atualização do app sem interromper a criança: o service worker novo fica esperando e só
 * é ativado (com recarga da página) quando a criança está no mapa, nunca numa atividade.
 */
let atualizar: ((recarregar?: boolean) => Promise<void>) | null = null;
let pendente = false;
const ouvintes = new Set<() => void>();

export function iniciarServiceWorker() {
  atualizar = registerSW({
    immediate: true,
    onNeedRefresh() {
      pendente = true;
      ouvintes.forEach((f) => f());
    },
  });
}

export const haAtualizacaoPendente = () => pendente;

export function aplicarAtualizacao() {
  if (pendente && atualizar) {
    pendente = false;
    void atualizar(true);
  }
}

/** Use SOMENTE em telas seguras (mapa/menus): aplica a atualização assim que houver uma. */
export function useAplicarAtualizacaoAqui() {
  useEffect(() => {
    aplicarAtualizacao();
    ouvintes.add(aplicarAtualizacao);
    return () => {
      ouvintes.delete(aplicarAtualizacao);
    };
  }, []);
}
