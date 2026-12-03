import { useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { acertou, errou, useAbertura } from "../feedback";
import type { Cacar } from "../tipos";
import { Botao, TextoGrande, type MotorProps } from "./comum";

/** Caça às letras: toque em todas as letras iguais à pedida (grandes e pequenas). */
export default function CacarMotor({ rodada, bundle, onFim }: MotorProps<Cacar>) {
  const [achadas, setAchadas] = useState<string[]>([]);
  const [tremendo, setTremendo] = useState<string | null>(null);
  const erros = useRef(0);
  const total = rodada.celulas.filter((c) => c.ehAlvo).length;

  useAbertura(rodada.instrucao, () => tocar(rodada.alvo.audio));

  async function tocarCelula(chave: string, ehAlvo: boolean) {
    if (achadas.includes(chave)) return;
    if (ehAlvo) {
      const novas = [...achadas, chave];
      setAchadas(novas);
      sfx.estouro();
      confeteMini();
      if (novas.length === total) {
        await acertou(bundle);
        onFim({ itens: [{ skill: rodada.skill, acertouPrimeira: erros.current === 0, chute: 0.15 }], erros: erros.current });
      }
      return;
    }
    erros.current++;
    setTremendo(chave);
    setTimeout(() => setTremendo(null), 500);
    await errou(bundle);
    await tocar(rodada.alvo.audio);
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4" data-motor="cacar" data-total={total}>
      <Botao aria-label="Ouvir a letra" onClick={() => void tocar(rodada.alvo.audio)} className="flex items-center gap-3 bg-white px-6 py-3">
        <span className="text-4xl">🔊</span>
        <TextoGrande texto={rodada.alvo.texto ?? ""} tamanho="text-5xl" />
        <span className="ml-2 rounded-full bg-violet-100 px-3 py-1 text-lg">{achadas.length}/{total}</span>
      </Botao>
      <ul className="grid w-full max-w-3xl grid-cols-3 gap-3 sm:grid-cols-4">
        {rodada.celulas.map((c) => {
          const achada = achadas.includes(c.chave);
          return (
            <li key={c.chave}>
              <Botao
                data-testid={`celula-${c.chave}`}
                data-alvo={c.ehAlvo}
                disabled={achada}
                aria-label={`letra ${c.texto}`}
                onClick={() => void tocarCelula(c.chave, c.ehAlvo)}
                className={`flex aspect-[4/3] w-full items-center justify-center ${achada ? "bg-emerald-200 text-emerald-700" : "bg-white"} ${tremendo === c.chave ? "tremer" : ""}`}
              >
                {achada ? <span className="text-5xl">⭐</span> : <TextoGrande texto={c.texto} tamanho="text-6xl" />}
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
