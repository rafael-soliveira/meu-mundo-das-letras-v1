import { useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { acertou, errou, useAbertura } from "../feedback";
import type { Cacar } from "../tipos";
import { ehTarefaDeLetra } from "../rodadas";
import { Botao, COR_DESTAQUE, TextoGrande, type MotorProps } from "./comum";

/** Tamanho da letra proporcional à ALTURA da tela (cabe em celular baixo) e ao tamanho do texto
 *  (sílabas de 2-3 letras ficam menores para caber na casa). */
const tamanhoDaCasa = (texto: string): React.CSSProperties => {
  const fator = texto.length <= 1 ? 1 : texto.length === 2 ? 0.8 : 0.65;
  return { fontSize: `clamp(${(1.75 * fator).toFixed(2)}rem, ${(7.5 * fator).toFixed(2)}dvh, ${(3.5 * fator).toFixed(2)}rem)` };
};

/** Caça às letras (ou sílabas): toque em todas as iguais à pedida. A pedida aparece em destaque,
 *  em outra cor, para a criança comparar com a grade. */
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
        // letra: só "Muito bem!" (sem repetir a letra); sílaba: repete o som
        await acertou(bundle, ehTarefaDeLetra(rodada.instrucao) ? { muitoBem: true } : { audios: [rodada.alvo.audio] });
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
    <div className="flex min-h-full flex-col items-center justify-center gap-3" data-motor="cacar" data-total={total}>
      <Botao
        aria-label="Ouvir o que procurar"
        data-testid="alvo"
        onClick={() => void tocar(rodada.alvo.audio)}
        className="flex shrink-0 items-center gap-3 bg-fuchsia-50 px-5 py-2 ring-4 ring-fuchsia-300"
      >
        <span className="text-3xl">🔊</span>
        <TextoGrande texto={rodada.alvo.texto ?? ""} tamanho="" cor={COR_DESTAQUE} estilo={{ fontSize: "clamp(2.75rem, 9dvh, 4.5rem)" }} />
        <span className="ml-1 rounded-full bg-white px-3 py-1 text-lg text-fuchsia-700">{achadas.length}/{total}</span>
      </Botao>
      <ul className="grid w-full max-w-3xl grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
        {rodada.celulas.map((c) => {
          const achada = achadas.includes(c.chave);
          return (
            <li key={c.chave}>
              <Botao
                data-testid={`celula-${c.chave}`}
                data-alvo={c.ehAlvo}
                disabled={achada}
                aria-label={c.texto}
                onClick={() => void tocarCelula(c.chave, c.ehAlvo)}
                style={{ height: "clamp(3.75rem, 10.5dvh, 6.5rem)" }}
                className={`flex w-full items-center justify-center ${achada ? "bg-emerald-200 text-emerald-700" : "bg-white"} ${tremendo === c.chave ? "tremer" : ""}`}
              >
                {achada ? <span className="text-4xl">⭐</span> : <TextoGrande texto={c.texto} tamanho="" estilo={tamanhoDaCasa(c.texto)} />}
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
