import { useMemo, useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { acertou, useAbertura } from "../feedback";
import { embaralhar, rngAleatorio } from "../rng";
import type { Memoria, Visao } from "../tipos";
import { Botao, Figura, TextoGrande, type MotorProps } from "./comum";

interface Carta {
  id: string;
  par: string;
  visao: Visao;
}

/** Jogo da memória: vira duas cartas; se não combinam, desvira sem nenhuma penalidade. */
export default function MemoriaMotor({ rodada, bundle, onFim }: MotorProps<Memoria>) {
  const cartas = useMemo<Carta[]>(
    () => embaralhar(rodada.pares.flatMap((p) => [{ id: `${p.id}|a`, par: p.id, visao: p.a }, { id: `${p.id}|b`, par: p.id, visao: p.b }]), rngAleatorio),
    [rodada],
  );
  const [viradas, setViradas] = useState<string[]>([]);
  const [achados, setAchados] = useState<string[]>([]);
  const errosPar = useRef<Record<string, number>>({});
  const trocas = useRef(0);
  const bloqueado = useRef(false);

  useAbertura(rodada.instrucao);

  async function virar(c: Carta) {
    if (bloqueado.current || achados.includes(c.par) || viradas.includes(c.id)) return;
    sfx.virar();
    void tocar(c.visao.audio);
    const novas = [...viradas, c.id];
    setViradas(novas);
    if (novas.length < 2) return;

    bloqueado.current = true;
    const [a, b] = novas.map((id) => cartas.find((x) => x.id === id)!);
    if (a.par === b.par) {
      const todos = [...achados, a.par];
      setAchados(todos);
      setViradas([]);
      sfx.par();
      confeteMini();
      if (todos.length === rodada.pares.length) {
        // pares de LETRAS: só "Muito bem!" (sem repetir a letra)
        await acertou(bundle, rodada.pares.every((p) => p.skill.startsWith("letra:")) ? { muitoBem: true } : {});
        onFim({
          itens: rodada.pares.map((p) => ({ skill: p.skill, acertouPrimeira: !errosPar.current[p.id], chute: 0.5 })),
          erros: trocas.current,
        });
        return;
      }
      bloqueado.current = false;
    } else {
      trocas.current++;
      errosPar.current[a.par] = (errosPar.current[a.par] ?? 0) + 1;
      errosPar.current[b.par] = (errosPar.current[b.par] ?? 0) + 1;
      setTimeout(() => {
        setViradas([]);
        bloqueado.current = false;
      }, 1200);
    }
  }

  const colunas = cartas.length <= 6 ? "grid-cols-3" : "grid-cols-4";
  return (
    <div className="flex min-h-full items-center justify-center" data-motor="memoria" data-pares={JSON.stringify(rodada.pares.map((p) => [`${p.id}|a`, `${p.id}|b`]))}>
      <ul className={`grid w-full max-w-3xl gap-3 ${colunas}`}>
        {cartas.map((c) => {
          const aberta = viradas.includes(c.id) || achados.includes(c.par);
          return (
            <li key={c.id}>
              <Botao
                data-testid={`carta-${c.id}`}
                data-par={c.par}
                data-aberta={aberta}
                aria-label={aberta ? c.visao.rotulo : "carta virada para baixo"}
                onClick={() => void virar(c)}
                className={`flex aspect-square w-full items-center justify-center p-1 ${aberta ? "bg-white" : "bg-gradient-to-br from-violet-400 to-fuchsia-500 text-5xl text-white"} ${achados.includes(c.par) ? "ring-4 ring-emerald-400" : ""}`}
              >
                {aberta ? (
                  c.visao.imagem ? <Figura visao={c.visao} className="h-full max-h-28 w-full" /> : <TextoGrande texto={c.visao.texto ?? ""} tamanho={(c.visao.texto?.length ?? 0) > 3 ? "text-3xl" : "text-5xl"} />
                ) : (
                  "?"
                )}
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
