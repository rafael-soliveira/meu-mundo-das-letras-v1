import { useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { acertou, errou, useAbertura } from "../feedback";
import type { Escolher, Visao } from "../tipos";
import { Botao, Figura, TextoGrande, type MotorProps } from "./comum";

/** Escute/veja e escolha. Erro = dica gentil (opção apagada, som repetido); 2 erros destacam a certa. */
export default function EscolherMotor({ rodada, bundle, onFim }: MotorProps<Escolher>) {
  const [erradas, setErradas] = useState<string[]>([]);
  const [certa, setCerta] = useState(false);
  const erros = useRef(0);
  const ocupado = useRef(false);

  useAbertura(rodada.instrucao, () => (rodada.prompt.audio ? tocar(rodada.prompt.audio) : undefined));

  async function escolher(op: Visao) {
    if (certa || ocupado.current || erradas.includes(op.chave)) return;
    ocupado.current = true;
    if (op.chave === rodada.correta) {
      setCerta(true);
      void acertou(bundle);
      await tocar(op.audio);
      await new Promise((r) => setTimeout(r, 350));
      onFim({ itens: [{ skill: rodada.skill, acertouPrimeira: erros.current === 0, chute: rodada.chute }], erros: erros.current });
      return;
    }
    erros.current++;
    setErradas((e) => [...e, op.chave]);
    await tocar(op.audio); // "isto é o D" — mostra o som do que foi tocado
    await errou(bundle);
    if (rodada.prompt.audio) await tocar(rodada.prompt.audio);
    ocupado.current = false;
  }

  const dica = erradas.length >= 2;
  const n = rodada.opcoes.length;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5" data-motor="escolher" data-correta={rodada.correta}>
      <div className="flex min-h-28 items-center justify-center">
        {rodada.prompt.imagem ? (
          <Botao aria-label={`Ouvir ${rodada.prompt.rotulo}`} onClick={() => rodada.prompt.audio && void tocar(rodada.prompt.audio)} className="bg-white p-3">
            <Figura visao={{ imagem: rodada.prompt.imagem, rotulo: rodada.prompt.rotulo }} className="h-28 w-28 sm:h-36 sm:w-36" />
          </Botao>
        ) : rodada.prompt.texto ? (
          <Botao aria-label={`Ouvir ${rodada.prompt.rotulo}`} onClick={() => rodada.prompt.audio && void tocar(rodada.prompt.audio)} className="bg-white px-8 py-4">
            <TextoGrande texto={rodada.prompt.texto} tamanho="text-7xl" />
          </Botao>
        ) : (
          <Botao data-testid="ouvir-de-novo" aria-label="Ouvir de novo" onClick={() => rodada.prompt.audio && void tocar(rodada.prompt.audio)} className="bg-violet-500 px-8 py-5 text-5xl text-white">
            🔊
          </Botao>
        )}
      </div>

      <ul className={`grid w-full max-w-3xl gap-4 ${n >= 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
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
                className={`flex aspect-square w-full items-center justify-center bg-white p-2 ${errada ? "opacity-30" : ""} ${certa && ehCerta ? "bg-emerald-100 ring-8 ring-emerald-400" : ""} ${dica && ehCerta && !certa ? "animate-pulse ring-8 ring-amber-300" : ""}`}
              >
                {rodada.modoOpcoes === "imagem" ? <Figura visao={op} className="h-full max-h-40 w-full" /> : <TextoGrande texto={op.texto ?? ""} tamanho={(op.texto?.length ?? 0) > 3 ? "text-4xl" : "text-6xl"} />}
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
