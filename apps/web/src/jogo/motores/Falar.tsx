import { useEffect, useRef, useState } from "react";
import { parar, tocar } from "@/audio/AudioService";
import { liaDiz } from "@/mascote/falar";
import { useLia } from "@/mascote/liaStore";
import { ErroGravacao, gravar } from "@/voz/gravar";
import { reconhecer } from "@/voz/servico";
import { acertou, esperar, useAbertura } from "../feedback";
import type { Falar } from "../tipos";
import { Botao, COR_DESTAQUE, TextoGrande, type MotorProps } from "./comum";

const JANELA_MS = 3200;
const MAX_TENTATIVAS = 3;

type Estado = "pronto" | "gravando" | "analisando" | "acertou" | "sem-mic" | "sem-servico";

/**
 * Falar o nome da letra no microfone. O reconhecimento é REAL (serviço de voz do PC).
 * Regras de cuidado com a criança:
 *  - não entendeu (silêncio, volume baixo, ruído) é falha TÉCNICA: a Lia pede para tentar de novo,
 *    nunca trata como erro de pronúncia;
 *  - ouviu outra letra: a Lia diz o modelo e pede mais uma vez; sem punição;
 *  - depois de 3 tentativas a Lia fala a letra junto e seguimos; "Pular" sempre disponível;
 *  - esta atividade não vale estrela e nunca bloqueia o avanço.
 */
export default function FalarMotor({ rodada, bundle, onFim }: MotorProps<Falar>) {
  const [estado, setEstado] = useState<Estado>("pronto");
  const [restante, setRestante] = useState(0);
  const tentativas = useRef(0);
  const erros = useRef(0);
  const vivo = useRef(true);

  useEffect(() => () => void (vivo.current = false), []);
  useAbertura(rodada.instrucao);

  const concluir = (acertouPrimeira: boolean) =>
    onFim({ itens: [{ skill: `fala:${rodada.letra.skill}`, acertouPrimeira, chute: 0.15 }], erros: erros.current });

  async function falar() {
    if (estado !== "pronto") return;
    parar(); // silêncio: o microfone não pode captar a própria professora
    useLia.getState().definir("pensando", null);
    setEstado("gravando");
    const t0 = Date.now();
    const relogio = setInterval(() => setRestante(Math.max(0, Math.ceil((JANELA_MS - (Date.now() - t0)) / 1000))), 200);

    let pcm: Int16Array;
    try {
      pcm = await gravar(JANELA_MS);
    } catch (e) {
      clearInterval(relogio);
      if (vivo.current) setEstado(e instanceof ErroGravacao && (e.tipo === "negado" || e.tipo === "sem-microfone") ? "sem-mic" : "sem-servico");
      return;
    }
    clearInterval(relogio);
    if (!vivo.current) return;
    setEstado("analisando");

    let r;
    try {
      r = await reconhecer(pcm, rodada.esperado);
    } catch {
      if (vivo.current) setEstado("sem-servico");
      return;
    }
    if (!vivo.current) return;
    tentativas.current++;

    if (r.resultado === "correto") {
      setEstado("acertou");
      await acertou(bundle, { audios: [rodada.letra.audio] });
      await esperar(250);
      concluir(tentativas.current === 1);
      return;
    }

    if (r.resultado === "outra") {
      erros.current++;
      await liaDiz(bundle, "erro", "incentivando");
      await tocar(rodada.letra.audio); // o modelo: "esta é a letra bê"
    } else {
      // "não entendi": silêncio/ruído/baixa confiança. NÃO conta como erro da criança.
      await liaDiz(bundle, "voz_nao_entendi", "incentivando");
    }
    if (!vivo.current) return;

    if (tentativas.current >= MAX_TENTATIVAS) {
      await tocar(rodada.letra.audio); // fala a letra junto com a criança e seguimos
      await esperar(400);
      concluir(false);
      return;
    }
    setEstado("pronto");
  }

  const gravando = estado === "gravando";
  const msg: Record<Estado, string> = {
    pronto: tentativas.current === 0 ? "Toque no microfone" : "Vamos tentar de novo?",
    gravando: `Estou ouvindo… ${restante > 0 ? restante : ""}`,
    analisando: "Pensando…",
    acertou: "Muito bem!",
    "sem-mic": "O microfone não está liberado. Peça a um adulto.",
    "sem-servico": "Não consegui ouvir agora. Podemos pular!",
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5" data-motor="falar" data-estado={estado} data-esperado={rodada.esperado}>
      <Botao aria-label="Ouvir como se fala" data-testid="modelo" onClick={() => void tocar(rodada.letra.audio)} className="flex items-center gap-3 bg-fuchsia-50 px-6 py-3 ring-4 ring-fuchsia-300">
        <span className="text-4xl">🔊</span>
        <TextoGrande texto={rodada.letra.texto ?? ""} tamanho="text-8xl" cor={COR_DESTAQUE} />
      </Botao>

      <button
        type="button"
        data-testid="microfone"
        aria-label="Falar o nome da letra"
        disabled={estado !== "pronto"}
        onClick={() => void falar()}
        className={`flex h-36 w-36 items-center justify-center rounded-full text-7xl shadow-xl transition-transform active:scale-95 disabled:cursor-default ${gravando ? "animate-pulse bg-rose-500 text-white ring-8 ring-rose-200" : estado === "pronto" ? "bg-gradient-to-br from-pink-500 to-violet-600 text-white" : "bg-slate-200 text-slate-400"}`}
      >
        🎤
      </button>

      <p data-testid="voz-mensagem" className="min-h-8 text-center text-xl font-extrabold text-violet-800" role="status" aria-live="polite">
        {msg[estado]}
      </p>

      {estado !== "acertou" && (
        <Botao data-testid="pular" onClick={() => concluir(false)} className="bg-white px-6 py-2 text-lg text-violet-700">
          Pular ➜
        </Botao>
      )}
    </div>
  );
}
