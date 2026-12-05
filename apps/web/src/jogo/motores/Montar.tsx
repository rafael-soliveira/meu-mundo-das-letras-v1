import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { tocar, tocarSequencia } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { liaDiz } from "@/mascote/falar";
import { acertou, ATRASO_APOS_REPETIR_MS, ATRASO_REPETIR_MS, errou, esperar, useAbertura } from "../feedback";
import type { Montar, Visao } from "../tipos";
import { Botao, Figura, TextoGrande, type MotorProps } from "./comum";

function Peca({ v, onTap, bloqueada, dentro }: { v: Visao; onTap: () => void; bloqueada: boolean; dentro?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: v.chave, disabled: bloqueada });
  return (
    <button
      ref={setNodeRef}
      type="button"
      data-testid={`peca-${v.chave}`}
      data-chave={v.chave}
      aria-label={v.rotulo}
      onClick={onTap}
      {...listeners}
      {...attributes}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, zIndex: isDragging ? 50 : undefined, touchAction: "none" }}
      className={`min-h-20 min-w-20 rounded-2xl px-5 py-3 font-extrabold shadow-md ${dentro ? "bg-violet-100" : "bg-amber-200"} ${isDragging ? "scale-110 shadow-2xl" : ""}`}
    >
      <TextoGrande texto={v.texto ?? ""} tamanho="text-5xl" />
    </button>
  );
}

function Casa({ i, children, destaque, errada }: { i: number; children?: ReactNode; destaque: boolean; errada: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `casa-${i}` });
  return (
    <div
      ref={setNodeRef}
      data-testid={`casa-${i}`}
      data-casa={i}
      className={`flex min-h-24 min-w-24 items-center justify-center rounded-2xl border-4 border-dashed ${isOver ? "border-emerald-500 bg-emerald-50" : "border-violet-300 bg-white/60"} ${destaque ? "bg-amber-200" : ""} ${errada ? "tremer border-rose-300" : ""}`}
    >
      {children}
    </div>
  );
}

/** Monte a palavra: arraste as sílabas (ou só toque nelas) para as casinhas. */
export default function MontarMotor({ rodada, bundle, onFim }: MotorProps<Montar>) {
  const n = rodada.ordem.length;
  const [casas, setCasas] = useState<(string | null)[]>(() => Array(n).fill(null));
  const [destaque, setDestaque] = useState<number | null>(null);
  const [erradas, setErradas] = useState<number[]>([]);
  const [concluido, setConcluido] = useState(false);
  const erros = useRef(0);
  const verificando = useRef(false);
  const porChave = useMemo(() => new Map(rodada.pecas.map((p) => [p.chave, p])), [rodada]);
  const esperado = useMemo(() => rodada.ordem.map((k) => porChave.get(k)!.skill), [rodada, porChave]);
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  useAbertura(rodada.instrucao, () => tocar(rodada.palavra.audio));

  const colocar = (chave: string, indice: number) => {
    if (concluido || verificando.current) return;
    void tocar(porChave.get(chave)!.audio);
    sfx.toque();
    setErradas([]);
    setCasas((prev) => {
      const novo = [...prev];
      const antigo = novo.indexOf(chave);
      if (antigo >= 0) novo[antigo] = null;
      novo[indice] = chave;
      return novo;
    });
  };
  const devolver = (indice: number) => {
    if (concluido || verificando.current) return;
    setCasas((prev) => prev.map((k, i) => (i === indice ? null : k)));
  };
  const tocarPeca = (chave: string) => {
    const vazia = casas.indexOf(null);
    if (vazia >= 0) colocar(chave, vazia);
  };

  const aoSoltar = (e: DragEndEvent) => {
    const alvo = e.over?.id;
    if (typeof alvo === "string" && alvo.startsWith("casa-")) colocar(String(e.active.id), Number(alvo.slice(5)));
  };

  useEffect(() => {
    if (casas.some((k) => k === null) || verificando.current || concluido) return;
    verificando.current = true;
    void (async () => {
      const atuais = casas.map((k) => porChave.get(k!)!);
      const erradasAgora = atuais.map((p, i) => (p.skill === esperado[i] ? -1 : i)).filter((i) => i >= 0);
      if (erradasAgora.length === 0) {
        setConcluido(true);
        await acertou(bundle, { elogiar: false }); // festa visual e som de acerto
        await esperar(ATRASO_REPETIR_MS); // pausa antes de a professora falar BO… LA… BOLA
        await tocarSequencia([...atuais.map((p) => p.audio), rodada.palavra.audio], (i) => setDestaque(i < atuais.length ? i : null));
        setDestaque(null);
        await esperar(ATRASO_APOS_REPETIR_MS);
        await liaDiz(bundle, "acerto", "feliz"); // montar a palavra é uma conquista: sempre elogia
        onFim({ itens: rodada.skills.map((skill) => ({ skill, acertouPrimeira: erros.current === 0, chute: 0.05 })), erros: erros.current });
        return;
      }
      erros.current++;
      setErradas(erradasAgora);
      await errou(bundle);
      await tocar(rodada.palavra.audio);
      // As peças certas ficam; as erradas voltam para a bandeja. Depois de 2 erros, a Lia ajuda colocando uma.
      setCasas((prev) => {
        const novo = prev.map((k, i) => (erradasAgora.includes(i) ? null : k));
        if (erros.current >= 2) {
          const i = novo.indexOf(null);
          const peca = rodada.pecas.find((p) => p.skill === esperado[i] && !novo.includes(p.chave));
          if (peca) novo[i] = peca.chave;
        }
        return novo;
      });
      setErradas([]);
      verificando.current = false;
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casas]);

  const naBandeja = rodada.pecas.filter((p) => !casas.includes(p.chave));
  return (
    <DndContext sensors={sensores} onDragEnd={aoSoltar}>
      <div className="flex min-h-full flex-col items-center justify-center gap-5" data-motor="montar" data-ordem={rodada.ordem.join("|")}>
        <Botao aria-label={`Ouvir ${rodada.palavra.rotulo}`} onClick={() => void tocar(rodada.palavra.audio)} className="bg-white p-3">
          <Figura visao={rodada.palavra} className="h-28 w-28 sm:h-40 sm:w-40" />
        </Botao>

        <div className="flex items-center gap-2" data-testid="casas">
          {casas.map((k, i) => (
            <Casa key={i} i={i} destaque={destaque === i} errada={erradas.includes(i)}>
              {k && <Peca v={porChave.get(k)!} dentro bloqueada={concluido} onTap={() => devolver(i)} />}
            </Casa>
          ))}
        </div>

        <div className="flex min-h-24 flex-wrap items-center justify-center gap-3" data-testid="bandeja">
          {naBandeja.map((p) => (
            <Peca key={p.chave} v={p} bloqueada={concluido} onTap={() => tocarPeca(p.chave)} />
          ))}
        </div>
      </div>
    </DndContext>
  );
}
