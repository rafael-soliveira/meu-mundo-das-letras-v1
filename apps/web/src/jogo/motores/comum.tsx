import type { ReactNode } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import type { Bundle } from "@/content/types";
import type { ResultadoRodada, Visao } from "../tipos";

export interface MotorProps<R> {
  rodada: R;
  bundle: Bundle;
  onFim: (r: ResultadoRodada) => void;
}

/** Figura (emoji 3D). Se falhar ao carregar, mostra o texto: nunca fica um buraco na tela. */
export function Figura({ visao, className = "h-24 w-24" }: { visao: Pick<Visao, "imagem" | "rotulo" | "texto">; className?: string }) {
  if (!visao.imagem) return null;
  return <img src={visao.imagem} alt={visao.rotulo} draggable={false} className={`${className} select-none object-contain`} />;
}

/** Botão grande e tocável (≥ 64px) com áudio opcional. */
export function Botao({
  children, onClick, className = "", disabled, ...rest
}: { children: ReactNode; onClick?: () => void; className?: string; disabled?: boolean } & Record<string, unknown>) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        sfx.toque();
        onClick?.();
      }}
      className={`min-h-16 min-w-16 rounded-3xl font-extrabold shadow-md transition-transform active:scale-95 disabled:cursor-default ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export const ouvir = (id: string) => void tocar(id);

/** Texto de uma visão (letra/sílaba/palavra) em tamanho de criança, com fonte clara. */
export function TextoGrande({ texto, tamanho = "text-6xl" }: { texto: string; tamanho?: string }) {
  return <span className={`${tamanho} font-extrabold leading-none tracking-wide`}>{texto}</span>;
}
