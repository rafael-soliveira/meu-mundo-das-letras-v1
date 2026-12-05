import { useState, type ReactNode } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import type { Bundle } from "@/content/types";
import type { ResultadoRodada, Visao } from "../tipos";

export interface MotorProps<R> {
  rodada: R;
  bundle: Bundle;
  onFim: (r: ResultadoRodada) => void;
}

/** Figura (emoji 3D). Se falhar ao carregar (rede/cache), mostra o texto da palavra em vez de
 *  um ícone quebrado: nunca fica um buraco na tela. */
export function Figura({ visao, className = "h-24 w-24" }: { visao: Pick<Visao, "imagem" | "rotulo" | "imagemRotulo">; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!visao.imagem) return null;
  const nome = visao.imagemRotulo ?? visao.rotulo; // o que a figura REPRESENTA (ex.: "ABACAXI")
  if (falhou) {
    return (
      <span role="img" aria-label={nome} className={`${className} flex select-none items-center justify-center rounded-2xl bg-violet-100 p-1 text-center text-lg font-extrabold leading-tight text-violet-700`}>
        {nome}
      </span>
    );
  }
  return <img src={visao.imagem} alt={nome} draggable={false} onError={() => setFalhou(true)} className={`${className} select-none object-contain`} />;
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
export function TextoGrande({ texto, tamanho = "text-6xl", cor = "", estilo }: { texto: string; tamanho?: string; cor?: string; estilo?: React.CSSProperties }) {
  return <span style={estilo} className={`${tamanho} ${cor} font-extrabold leading-none tracking-wide`}>{texto}</span>;
}

/** Cor de destaque (rosa) usada para o que a criança deve OBSERVAR: letra-alvo, palavra-legenda. */
export const COR_DESTAQUE = "text-fuchsia-600";
