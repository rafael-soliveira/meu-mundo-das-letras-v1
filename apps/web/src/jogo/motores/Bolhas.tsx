import { useEffect, useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { acertou, errou, esperar, useAbertura } from "../feedback";
import { useMovimentoReduzido } from "../movimento";
import type { Bolhas, ResultadoItem, Visao } from "../tipos";
import type { MotorProps } from "./comum";

/** Diâmetro da bolha: proporcional à largura da tela (cabem 4 lado a lado até em celular de 320px). */
const DIAMETRO = "clamp(64px, 21vw, 128px)";

/** Estoure a bolha certa. As bolhas sobem devagar, sem relógio e sem pressa; se o aparelho
 *  pede "reduzir movimento", ficam paradas. A posição horizontal é calculada para a bolha
 *  NUNCA passar da borda, em qualquer largura de tela. */
export default function BolhasMotor({ rodada, bundle, onFim }: MotorProps<Bolhas>) {
  const reduzido = useMovimentoReduzido();
  const [idx, setIdx] = useState(0);
  const [erradas, setErradas] = useState<string[]>([]);
  const [estourada, setEstourada] = useState<string | null>(null);
  const errosPasso = useRef(0);
  const totalErros = useRef(0);
  const resultados = useRef<ResultadoItem[]>([]);
  const ocupado = useRef(false);
  const passo = rodada.passos[idx];

  useAbertura(rodada.instrucao, () => tocar(rodada.passos[0].alvo.audio));
  useEffect(() => {
    if (idx > 0) void tocar(passo.alvo.audio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  async function tocarBolha(op: Visao) {
    if (estourada || ocupado.current || erradas.includes(op.chave)) return;
    ocupado.current = true;
    if (op.chave === passo.correta) {
      setEstourada(op.chave);
      sfx.estouro();
      confeteMini();
      resultados.current.push({ skill: passo.alvo.skill, acertouPrimeira: errosPasso.current === 0, chute: 1 / passo.opcoes.length });
      const ultimo = idx === rodada.passos.length - 1;
      // pausa → a professora repete o som → (no último passo) elogio
      await acertou(bundle, { audios: [op.audio], elogiar: ultimo });
      if (ultimo) {
        onFim({ itens: resultados.current, erros: totalErros.current });
        return;
      }
      await esperar(150);
      setIdx(idx + 1);
      setErradas([]);
      setEstourada(null);
      errosPasso.current = 0;
    } else {
      errosPasso.current++;
      totalErros.current++;
      setErradas((e) => [...e, op.chave]);
      await tocar(op.audio);
      await errou(bundle);
      await tocar(passo.alvo.audio);
    }
    ocupado.current = false;
  }

  const n = passo.opcoes.length;
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3" data-motor="bolhas" data-correta={passo.correta} data-passo={idx}>
      <button type="button" aria-label="Ouvir de novo" onClick={() => void tocar(passo.alvo.audio)} className="rounded-3xl bg-violet-500 px-8 py-3 text-4xl text-white shadow-md active:scale-95">
        🔊 <span className="text-2xl">{idx + 1}/{rodada.passos.length}</span>
      </button>
      <div
        data-testid="campo-bolhas"
        style={{ ["--d" as string]: DIAMETRO }}
        className={`relative w-full max-w-3xl overflow-hidden ${reduzido ? "flex flex-wrap items-center justify-center gap-3 p-2" : "h-[52vh]"}`}
      >
        {passo.opcoes.map((op, i) => {
          const errada = erradas.includes(op.chave);
          const estourou = estourada === op.chave;
          const frac = n > 1 ? i / (n - 1) : 0.5;
          const estilo: React.CSSProperties = {
            width: "var(--d)",
            height: "var(--d)",
            fontSize: "calc(var(--d) * 0.42)",
            ...(reduzido
              ? {}
              : {
                  // 0 .. (largura - diâmetro): a bolha inteira sempre fica dentro do campo
                  left: `calc((100% - var(--d)) * ${frac})`,
                  top: "42%",
                  ["--dur" as string]: `${15 + (i % 3) * 3}s`,
                  ["--atraso" as string]: `${-i * 2.4}s`,
                }),
          };
          return (
            <button
              key={op.chave}
              type="button"
              data-testid={`bolha-${op.chave}`}
              data-chave={op.chave}
              aria-label={op.rotulo}
              disabled={errada || !!estourada}
              onClick={() => void tocarBolha(op)}
              style={estilo}
              className={`${reduzido ? "" : "bolha-subir absolute"} flex shrink-0 items-center justify-center rounded-full border-4 border-white/70 bg-gradient-to-br from-sky-200 to-violet-300 font-extrabold leading-none text-violet-950 shadow-xl transition-all ${errada ? "opacity-30" : ""} ${estourou ? "scale-150 opacity-0" : ""}`}
            >
              {op.texto}
            </button>
          );
        })}
      </div>
    </div>
  );
}
