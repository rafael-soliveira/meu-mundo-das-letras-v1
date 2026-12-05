import { useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { acertou, errou, useAbertura } from "../feedback";
import type { Cacar } from "../tipos";
import { Botao, COR_DESTAQUE, TextoGrande, type MotorProps } from "./comum";

const tamanhoDoTexto = (t: string) => (t.length <= 1 ? "text-6xl" : t.length === 2 ? "text-5xl" : "text-4xl");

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
        await acertou(bundle, { audios: [rodada.alvo.audio] });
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
    <div className="flex min-h-full flex-col items-center justify-center gap-4" data-motor="cacar" data-total={total}>
      <Botao aria-label="Ouvir o que procurar" data-testid="alvo" onClick={() => void tocar(rodada.alvo.audio)} className="flex items-center gap-3 bg-fuchsia-50 px-6 py-3 ring-4 ring-fuchsia-300">
        <span className="text-4xl">🔊</span>
        <TextoGrande texto={rodada.alvo.texto ?? ""} tamanho="text-6xl" cor={COR_DESTAQUE} />
        <span className="ml-2 rounded-full bg-white px-3 py-1 text-lg text-fuchsia-700">{achadas.length}/{total}</span>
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
                aria-label={c.texto}
                onClick={() => void tocarCelula(c.chave, c.ehAlvo)}
                className={`flex aspect-[4/3] w-full items-center justify-center ${achada ? "bg-emerald-200 text-emerald-700" : "bg-white"} ${tremendo === c.chave ? "tremer" : ""}`}
              >
                {achada ? <span className="text-5xl">⭐</span> : <TextoGrande texto={c.texto} tamanho={tamanhoDoTexto(c.texto)} />}
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
