import { useState } from "react";
import { tocar, tocarSequencia } from "@/audio/AudioService";
import { useAbertura } from "../feedback";
import type { Apresentar, Visao } from "../tipos";
import { Botao, Figura, TextoGrande, type MotorProps } from "./comum";

/** Clique e escute: a criança toca em cada item para ouvir. Palavras mostram as sílabas. */
export default function ApresentarMotor({ rodada, onFim }: MotorProps<Apresentar>) {
  const [vistos, setVistos] = useState<Set<string>>(new Set());
  const [destaque, setDestaque] = useState<{ chave: string; i: number } | null>(null);
  useAbertura(rodada.instrucao);

  const marcar = (v: Visao) => setVistos((s) => new Set(s).add(v.chave));
  const todos = vistos.size >= rodada.itens.length;
  const n = rodada.itens.length;
  const colunas = n <= 4 ? "grid-cols-2" : n <= 6 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-3 sm:grid-cols-5";

  const porSilabas = (v: Visao) => {
    const s = rodada.silabas?.find((x) => x.chave === v.chave);
    if (!s) return;
    marcar(v);
    void tocarSequencia([...s.audios, v.audio], (i) => setDestaque(i < s.audios.length ? { chave: v.chave, i } : null)).then(() => setDestaque(null));
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4" data-motor="apresentar">
      <ul className={`grid w-full max-w-4xl gap-3 ${colunas}`}>
        {rodada.itens.map((v) => {
          const s = rodada.silabas?.find((x) => x.chave === v.chave);
          const visto = vistos.has(v.chave);
          return (
            <li key={v.chave} className="flex flex-col items-center gap-1">
              <Botao
                data-testid={`item-${v.chave}`}
                data-visto={visto}
                aria-label={v.rotulo}
                onClick={() => {
                  marcar(v);
                  void tocar(v.audio);
                }}
                className={`flex w-full flex-col items-center justify-center gap-1 p-3 ${visto ? "bg-emerald-100 ring-4 ring-emerald-400" : "bg-white"}`}
              >
                <Figura visao={v} className="h-20 w-20 sm:h-24 sm:w-24" />
                {v.texto && <TextoGrande texto={v.texto} tamanho={v.imagem ? "text-3xl" : "text-5xl sm:text-6xl"} />}
              </Botao>
              {s && (
                <div className="flex items-center gap-1">
                  {s.textos.map((t, i) => (
                    <span key={i} className={`rounded-lg px-2 py-1 text-lg font-extrabold ${destaque?.chave === v.chave && destaque.i === i ? "bg-amber-300" : "bg-violet-100"}`}>
                      {t}
                    </span>
                  ))}
                  <Botao data-testid={`silabas-${v.chave}`} aria-label={`Ouvir ${v.rotulo} por sílabas`} onClick={() => porSilabas(v)} className="ml-1 bg-pink-200 px-3 py-1 text-lg">
                    ▶
                  </Botao>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Botao
        data-testid="continuar"
        disabled={!todos}
        onClick={() => onFim({ itens: [], erros: 0 })}
        className={`px-10 py-4 text-2xl ${todos ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-400"}`}
      >
        Continuar ➜
      </Botao>
    </div>
  );
}
