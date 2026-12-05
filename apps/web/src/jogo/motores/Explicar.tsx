import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { confeteMini } from "../celebracao";
import { esperar, useAbertura } from "../feedback";
import type { Explicar } from "../tipos";
import { Botao, COR_DESTAQUE, Figura, TextoGrande, type MotorProps } from "./comum";

/** A palavra escrita com o encontro vocálico em destaque colorido (ex.: PAP**AI**). */
function PalavraDestacada({ texto, destaque }: { texto: string; destaque: [number, number] }) {
  const [ini, tam] = destaque;
  return (
    <span className="text-4xl font-extrabold tracking-wide sm:text-5xl" data-testid="palavra-destacada">
      {[...texto].map((ch, i) => (
        <span key={i} className={i >= ini && i < ini + tam ? `${COR_DESTAQUE} underline decoration-4 underline-offset-8` : ""}>
          {ch}
        </span>
      ))}
    </span>
  );
}

/**
 * Lição preliminar (não pontua): duas vogais que ficam juntas fazem um som novo.
 * A criança toca em cada vogal (cada uma fala), toca em "Juntar" e as duas viram um só som;
 * em seguida vê uma palavra de exemplo com o encontro destacado.
 */
export default function ExplicarMotor({ rodada, onFim }: MotorProps<Explicar>) {
  const [passo, setPasso] = useState(0);
  const [tocadas, setTocadas] = useState({ a: false, b: false });
  const [juntou, setJuntou] = useState(false);
  const p = rodada.passos[passo];
  const ultimo = passo === rodada.passos.length - 1;

  // 1ª tela: explica ("Quando duas vogais ficam juntas...") e pede para tocar; as seguintes só pedem para tocar
  useAbertura(rodada.instrucao, () => tocar("instr-encontro-junte"));
  useEffect(() => {
    if (passo > 0) void tocar("instr-encontro-junte");
  }, [passo]);

  const raiz = useRef<HTMLDivElement>(null);
  // Ao juntar, o conteúdo cresce: garante que o topo (o "AI") continue visível em celular pequeno.
  useEffect(() => {
    if (juntou) raiz.current?.scrollIntoView({ block: "start" });
  }, [juntou]);

  async function juntar() {
    setJuntou(true);
    sfx.par();
    confeteMini();
    await tocar(p.juntas.audio); // o som novo: "ái"
    await esperar(500);
    await tocar(p.exemplo.audio); // "papai"
  }

  function continuar() {
    if (ultimo) {
      onFim({ itens: [], erros: 0 });
      return;
    }
    setPasso(passo + 1);
    setTocadas({ a: false, b: false });
    setJuntou(false);
  }

  const pronto = tocadas.a && tocadas.b;
  return (
    <div ref={raiz} className="flex min-h-full flex-col items-center justify-center gap-3" data-motor="explicar" data-passo={passo} data-juntou={juntou}>
      {!juntou ? (
        <div className="flex items-center gap-3" data-testid="vogais">
          <Botao
            data-testid="vogal-a" data-tocada={tocadas.a} aria-label={p.a.rotulo}
            onClick={() => { setTocadas((t) => ({ ...t, a: true })); void tocar(p.a.audio); }}
            className={`px-8 py-6 ${tocadas.a ? "bg-emerald-100 ring-4 ring-emerald-400" : "bg-white"}`}
          >
            <TextoGrande texto={p.a.texto ?? ""} tamanho="text-8xl" />
          </Botao>
          <span className="text-6xl font-extrabold text-violet-400" aria-hidden>+</span>
          <Botao
            data-testid="vogal-b" data-tocada={tocadas.b} aria-label={p.b.rotulo}
            onClick={() => { setTocadas((t) => ({ ...t, b: true })); void tocar(p.b.audio); }}
            className={`px-8 py-6 ${tocadas.b ? "bg-emerald-100 ring-4 ring-emerald-400" : "bg-white"}`}
          >
            <TextoGrande texto={p.b.texto ?? ""} tamanho="text-8xl" />
          </Botao>
        </div>
      ) : (
        <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }}>
          <Botao data-testid="juntas" aria-label={p.juntas.rotulo} onClick={() => void tocar(p.juntas.audio)} className="bg-fuchsia-50 px-10 py-3 ring-8 ring-fuchsia-300">
            <TextoGrande texto={p.juntas.texto ?? ""} tamanho="text-8xl" cor={COR_DESTAQUE} />
          </Botao>
        </motion.div>
      )}

      {!juntou && (
        <Botao
          data-testid="juntar"
          disabled={!pronto}
          onClick={() => void juntar()}
          className={`px-10 py-4 text-3xl ${pronto ? "animate-pulse bg-amber-400 text-violet-900" : "bg-slate-200 text-slate-400"}`}
        >
          🧲 Juntar!
        </Botao>
      )}

      {juntou && (
        <div className="flex flex-col items-center gap-3" data-testid="exemplo">
          <Botao aria-label={`Ouvir ${p.exemplo.rotulo}`} onClick={() => void tocar(p.exemplo.audio)} className="flex flex-wrap items-center justify-center gap-4 bg-white px-6 py-4">
            <Figura visao={p.exemplo} className="h-24 w-24" />
            <PalavraDestacada texto={p.exemplo.texto ?? ""} destaque={p.destaque} />
          </Botao>
          <Botao data-testid="continuar" onClick={continuar} className="bg-emerald-500 px-10 py-4 text-2xl text-white">
            Continuar ➜
          </Botao>
        </div>
      )}
    </div>
  );
}
