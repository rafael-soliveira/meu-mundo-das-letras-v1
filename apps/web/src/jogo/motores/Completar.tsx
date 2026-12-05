import { useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { acertou, errou, esperar, useAbertura } from "../feedback";
import type { Completar, Visao } from "../tipos";
import { Botao, Figura, TextoGrande, type MotorProps } from "./comum";

/** Complete a palavra: qual sílaba está faltando? */
export default function CompletarMotor({ rodada, bundle, onFim }: MotorProps<Completar>) {
  const [erradas, setErradas] = useState<string[]>([]);
  const [certa, setCerta] = useState(false);
  const erros = useRef(0);
  const ocupado = useRef(false);

  useAbertura(rodada.instrucao, () => tocar(rodada.palavra.audio));

  async function escolher(op: Visao) {
    if (certa || ocupado.current || erradas.includes(op.chave)) return;
    ocupado.current = true;
    if (op.chave === rodada.correta) {
      setCerta(true);
      // festa → pausa → a sílaba que faltava → a palavra completa → (elogio alternado)
      await acertou(bundle, { audios: [op.audio, rodada.palavra.audio] });
      await esperar(250);
      onFim({ itens: [{ skill: rodada.skill, acertouPrimeira: erros.current === 0, chute: rodada.chute }], erros: erros.current });
      return;
    }
    erros.current++;
    setErradas((e) => [...e, op.chave]);
    await tocar(op.audio);
    await errou(bundle);
    await tocar(rodada.palavra.audio);
    ocupado.current = false;
  }

  const dica = erradas.length >= 2;
  const correta = rodada.opcoes.find((o) => o.chave === rodada.correta)!;
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5" data-motor="completar" data-correta={rodada.correta}>
      <Botao aria-label={`Ouvir ${rodada.palavra.rotulo}`} onClick={() => void tocar(rodada.palavra.audio)} className="bg-white p-3">
        <Figura visao={rodada.palavra} className="h-28 w-28 sm:h-36 sm:w-36" />
      </Botao>

      <div className="flex items-center gap-2" aria-label="palavra com uma sílaba faltando">
        {rodada.partes.map((p, i) =>
          p.lacuna ? (
            <span key={i} data-testid="lacuna" className={`flex min-h-20 min-w-24 items-center justify-center rounded-2xl border-4 border-dashed px-3 ${certa ? "border-emerald-400 bg-emerald-100" : "border-violet-400 bg-violet-50"}`}>
              <TextoGrande texto={certa ? correta.texto ?? "" : "?"} tamanho="text-5xl" />
            </span>
          ) : (
            <span key={i} className="rounded-2xl bg-white px-4 py-3 shadow">
              <TextoGrande texto={p.texto} tamanho="text-5xl" />
            </span>
          ),
        )}
      </div>

      <ul className="flex flex-wrap items-center justify-center gap-4">
        {rodada.opcoes.map((op) => {
          const errada = erradas.includes(op.chave);
          const ehCerta = op.chave === rodada.correta;
          return (
            <li key={op.chave}>
              <Botao
                data-testid={`opcao-${op.chave}`}
                data-chave={op.chave}
                aria-label={op.rotulo}
                disabled={errada || certa}
                onClick={() => void escolher(op)}
                className={`min-w-28 bg-white px-6 py-5 ${errada ? "opacity-30" : ""} ${dica && ehCerta && !certa ? "animate-pulse ring-8 ring-amber-300" : ""}`}
              >
                <TextoGrande texto={op.texto ?? ""} tamanho="text-5xl" />
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
