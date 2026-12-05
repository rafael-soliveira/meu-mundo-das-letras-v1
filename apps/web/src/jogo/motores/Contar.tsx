import { useRef, useState } from "react";
import { tocar, tocarSequencia } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { acertou, ATRASO_REPETIR_MS, errou, esperar, useAbertura } from "../feedback";
import type { Contar } from "../tipos";
import { Botao, Figura, TextoGrande, type MotorProps } from "./comum";

/** Quantas sílabas tem a palavra? Ao errar, a Lia conta junto, sílaba por sílaba. */
export default function ContarMotor({ rodada, bundle, onFim }: MotorProps<Contar>) {
  const [mostrar, setMostrar] = useState(false);
  const [destaque, setDestaque] = useState<number | null>(null);
  const [erradas, setErradas] = useState<number[]>([]);
  const [certa, setCerta] = useState(false);
  const erros = useRef(0);
  const ocupado = useRef(false);

  useAbertura(rodada.instrucao, () => tocar(rodada.palavra.audio));

  const contarJunto = async () => {
    setMostrar(true);
    await tocarSequencia(rodada.silabas.map((s) => s.audio), (i) => {
      setDestaque(i);
      sfx.toque();
    });
    setDestaque(null);
  };

  async function escolher(n: number) {
    if (certa || ocupado.current || erradas.includes(n)) return;
    ocupado.current = true;
    if (n === rodada.correta) {
      setCerta(true);
      await acertou(bundle, { elogiar: false }); // festa visual e som de acerto
      await esperar(ATRASO_REPETIR_MS); // pausa: a criança vê que acertou antes de contarmos juntas
      await contarJunto();
      await tocar(rodada.palavra.audio);
      onFim({ itens: [{ skill: rodada.skill, acertouPrimeira: erros.current === 0, chute: 1 / rodada.opcoes.length }], erros: erros.current });
      return;
    }
    erros.current++;
    setErradas((e) => [...e, n]);
    await errou(bundle);
    await contarJunto(); // andaime: conta junto com a criança
    ocupado.current = false;
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5" data-motor="contar" data-correta={rodada.correta}>
      <Botao aria-label={`Ouvir ${rodada.palavra.rotulo}`} onClick={() => void tocar(rodada.palavra.audio)} className="flex flex-col items-center bg-white p-3">
        <Figura visao={rodada.palavra} className="h-28 w-28 sm:h-36 sm:w-36" />
        <TextoGrande texto={rodada.palavra.texto ?? ""} tamanho="text-4xl" />
      </Botao>

      <div className="flex min-h-16 items-center gap-2" data-testid="silabas-contadas">
        {mostrar &&
          rodada.silabas.map((s, i) => (
            <span key={s.chave} className={`rounded-xl px-4 py-2 text-3xl font-extrabold ${destaque === i ? "scale-110 bg-amber-300" : "bg-violet-100"}`}>
              {s.texto}
            </span>
          ))}
      </div>

      <ul className="flex flex-wrap justify-center gap-4">
        {rodada.opcoes.map((n) => (
          <li key={n}>
            <Botao
              data-testid={`numero-${n}`}
              aria-label={`${n} sílaba${n > 1 ? "s" : ""}`}
              disabled={erradas.includes(n) || certa}
              onClick={() => void escolher(n)}
              className={`flex min-w-28 flex-col items-center bg-white px-6 py-4 ${erradas.includes(n) ? "opacity-30" : ""} ${certa && n === rodada.correta ? "ring-8 ring-emerald-400" : ""}`}
            >
              <TextoGrande texto={String(n)} tamanho="text-6xl" />
              <span className="text-2xl tracking-widest text-violet-500">{"●".repeat(n)}</span>
            </Botao>
          </li>
        ))}
      </ul>
    </div>
  );
}
