import { useEffect, useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { acertou, errou, useAbertura } from "../feedback";
import { useMovimentoReduzido } from "../movimento";
import type { Bolhas, ResultadoItem, Visao } from "../tipos";
import { TextoGrande, type MotorProps } from "./comum";

/** Estoure a bolha certa. As bolhas sobem devagar, sem relógio e sem pressa; se o aparelho
 *  pede "reduzir movimento", ficam paradas. */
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
      await tocar(op.audio);
      if (idx === rodada.passos.length - 1) {
        await acertou(bundle);
        onFim({ itens: resultados.current, erros: totalErros.current });
        return;
      }
      await new Promise((r) => setTimeout(r, 250));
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
    <div className="flex h-full flex-col items-center justify-center gap-3" data-motor="bolhas" data-correta={passo.correta} data-passo={idx}>
      <button type="button" aria-label="Ouvir de novo" onClick={() => void tocar(passo.alvo.audio)} className="rounded-3xl bg-violet-500 px-8 py-3 text-4xl text-white shadow-md active:scale-95">
        🔊 <span className="text-2xl">{idx + 1}/{rodada.passos.length}</span>
      </button>
      <div className={`relative w-full max-w-3xl overflow-hidden ${reduzido ? "flex flex-wrap items-center justify-center gap-6 p-4" : "h-[52vh]"}`}>
        {passo.opcoes.map((op, i) => {
          const errada = erradas.includes(op.chave);
          const estourou = estourada === op.chave;
          const estilo: React.CSSProperties = reduzido
            ? {}
            : { left: `${8 + (i * 74) / Math.max(1, n - 1)}%`, top: "42%", ["--dur" as string]: `${15 + (i % 3) * 3}s`, ["--atraso" as string]: `${-i * 2.4}s` };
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
              className={`${reduzido ? "" : "bolha-subir absolute"} flex h-28 w-28 items-center justify-center rounded-full border-4 border-white/70 bg-gradient-to-br from-sky-200 to-violet-300 shadow-xl transition-all sm:h-32 sm:w-32 ${errada ? "opacity-30" : ""} ${estourou ? "scale-150 opacity-0" : ""}`}
            >
              <TextoGrande texto={op.texto ?? ""} tamanho="text-5xl" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
