import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { parar, tocar } from "@/audio/AudioService";
import { sfx } from "@/audio/sfx";
import { useApp } from "@/db/store";
import { confeteGrande } from "@/jogo/celebracao";
import { useJogo } from "@/jogo/contexto";
import { todasLiberadas } from "@/jogo/liberacao";
import { liberaProximo, calcularEstrelas, type Estrelas } from "@/jogo/progresso";
import { criarRng } from "@/jogo/rng";
import { acharNivel } from "@/jogo/mundos";
import type { Rodada, ResultadoRodada } from "@/jogo/tipos";
import ApresentarMotor from "@/jogo/motores/Apresentar";
import BolhasMotor from "@/jogo/motores/Bolhas";
import CacarMotor from "@/jogo/motores/Cacar";
import CompletarMotor from "@/jogo/motores/Completar";
import ContarMotor from "@/jogo/motores/Contar";
import EscolherMotor from "@/jogo/motores/Escolher";
import ExplicarMotor from "@/jogo/motores/Explicar";
import FalarMotor from "@/jogo/motores/Falar";
import MemoriaMotor from "@/jogo/motores/Memoria";
import MontarMotor from "@/jogo/motores/Montar";
import { useLetrasDeVoz } from "@/voz/config";
import { Lia } from "@/mascote/Lia";
import { liaDiz } from "@/mascote/falar";
import { useLia } from "@/mascote/liaStore";
import { mundoLiberado } from "./util";

interface Entrada {
  rodada: Rodada;
  reforco: boolean;
}

export default function Jogar() {
  const { nivelId = "" } = useParams();
  const { mundos } = useJogo();
  const niveis = useApp((s) => s.niveis);
  const letrasVoz = useLetrasDeVoz(); // verifica (≤1,5 s) se há voz autorizada e disponível
  const achado = acharNivel(mundos, nivelId);
  if (!achado) return <Navigate to="/mapa" replace />;

  // Nível ou mundo ainda travado: volta para a trilha (não dá para pular direto pela URL)
  const { mundo, indice } = achado;
  const liberadoMundo = mundoLiberado(mundo.id, mundos, niveis);
  const liberadoNivel = indice === 0 || todasLiberadas() || liberaProximo(niveis[mundo.niveis[indice - 1].id]);
  if (!mundo.disponivel || !liberadoMundo || !liberadoNivel) return <Navigate to={`/mundo/${mundo.id}`} replace />;

  if (letrasVoz === undefined) {
    return (
      <main className="flex min-h-dvh items-center justify-center text-2xl font-bold text-violet-700" role="status">
        Carregando…
      </main>
    );
  }
  return <Sessao key={nivelId} nivelId={nivelId} letrasVoz={letrasVoz} />;
}

function Sessao({ nivelId, letrasVoz }: { nivelId: string; letrasVoz: string[] }) {
  const { c, mundos } = useJogo();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { mundo, nivel, indice } = acharNivel(mundos, nivelId)!;
  const { registrarTentativas, registrarConclusao, scrish } = useApp();
  const bundle = c.bundle;

  // A semente é fixada UMA vez ao abrir o nível (?seed=N a fixa, para testes reproduzíveis).
  const [seedBase] = useState(() => Number(params.get("seed")) || Date.now() >>> 0);
  const gerar = (t: number): Entrada[] =>
    nivel.gerar(criarRng(seedBase + t * 7919), { voz: letrasVoz }).map((rodada) => ({ rodada, reforco: false }));

  const [tentativa, setTentativa] = useState(0);
  const [entradas, setEntradas] = useState<Entrada[]>(() => gerar(0));
  const [i, setI] = useState(0);
  const pontuadas = useRef<boolean[]>([]);
  const [fim, setFim] = useState<{ estrelas: Estrelas; ganhos: number; acertos: number; total: number; libera: boolean } | null>(null);

  const reiniciar = () => {
    const t = tentativa + 1;
    pontuadas.current = [];
    setTentativa(t);
    setEntradas(gerar(t)); // novo sorteio: as perguntas mudam a cada vez
    setI(0);
    setFim(null);
  };

  useEffect(() => () => parar(), []);

  async function concluir() {
    const acertos = pontuadas.current.filter(Boolean).length;
    const total = pontuadas.current.length;
    const estrelas = calcularEstrelas(acertos, total);
    const { scrishGanhos } = await registrarConclusao({ nivelId, estrelas, acertosPrimeira: acertos });
    const p = useApp.getState().niveis[nivelId];
    setFim({ estrelas, ganhos: scrishGanhos, acertos, total, libera: todasLiberadas() || liberaProximo(p) });
    sfx.fanfarra();
    confeteGrande();
    useLia.getState().definir("feliz");
    void liaDiz(bundle, estrelas >= 2 ? "conquista" : "erro", estrelas >= 2 ? "feliz" : "incentivando");
  }

  function aoFimRodada(res: ResultadoRodada) {
    const e = entradas[i];
    void registrarTentativas(res.itens.map((it) => ({ skill: it.skill, acertouPrimeira: it.acertouPrimeira, chute: it.chute, nivelId, motor: e.rodada.motor })));
    let novas = entradas;
    // Falar no microfone NÃO vale estrela e NÃO volta como reforço: fala nunca bloqueia o avanço.
    if (!e.reforco && res.itens.length > 0 && e.rodada.motor !== "falar") {
      pontuadas.current.push(res.itens.every((x) => x.acertouPrimeira));
      // O que errou volta no fim da sessão (uma vez): reforço antes de avançar.
      if (res.erros > 0 && e.rodada.motor !== "memoria") novas = [...entradas, { rodada: e.rodada, reforco: true }];
    }
    if (novas !== entradas) setEntradas(novas);
    if (i + 1 < novas.length) setI(i + 1);
    else void concluir();
  }

  if (fim) {
    const proximo = mundo.niveis[indice + 1];
    return (
      <Resultado
        estrelas={fim.estrelas} ganhos={fim.ganhos} acertos={fim.acertos} total={fim.total}
        onRepetir={reiniciar}
        onProximo={fim.libera && proximo ? () => nav(`/jogar/${proximo.id}`) : undefined}
        onMapa={() => nav(`/mundo/${mundo.id}`)}
      />
    );
  }

  const e = entradas[i];
  const instrucao = bundle.instrucoes.find((x) => x.id === e.rodada.instrucao);
  const props = { rodada: e.rodada, bundle, onFim: aoFimRodada };
  const totalVisivel = entradas.length;
  return (
    <div className="flex h-dvh flex-col" data-testid="sessao" data-nivel={nivelId} data-rodada={i} data-reforco={e.reforco} data-motor-atual={e.rodada.motor} data-instrucao={e.rodada.instrucao}>
      <header className="flex items-center gap-3 p-3 [@media(max-height:600px)]:py-1.5">
        <button type="button" aria-label="Sair para o mapa" onClick={() => nav(`/mundo/${mundo.id}`)} className="h-14 w-14 rounded-full bg-white text-2xl shadow">✕</button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-valuemin={0} aria-valuemax={totalVisivel} aria-valuenow={i}>
          <motion.div className="h-full bg-gradient-to-r from-pink-400 to-violet-500" animate={{ width: `${(i / totalVisivel) * 100}%` }} />
        </div>
        <span className="rounded-full bg-amber-300 px-4 py-2 text-lg font-extrabold shadow" aria-label={`${scrish} Scrish`}>⭐ {scrish}</span>
      </header>

      <div className="flex items-center justify-center gap-2 px-4 pb-1">
        <button type="button" data-testid="repetir-instrucao" aria-label="Repetir a instrução" onClick={() => void tocar(`instr-${e.rodada.instrucao}`)} className="h-12 w-12 shrink-0 rounded-full bg-violet-500 text-xl text-white shadow">🔊</button>
        <p data-testid="instrucao" className="text-xl font-extrabold text-violet-800">{instrucao?.texto}</p>
      </div>

      {/* pt-3: folga em cima, senão o contorno/sombra do 1º elemento é cortado pela borda da área rolável */}
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-2 pt-3">
        <Motor key={`${tentativa}-${i}`} {...props} />
      </main>

      {/* A Lia ocupa uma faixa PRÓPRIA no rodapé (antes flutuava por cima e escondia letras da última linha) */}
      <footer className="pointer-events-none flex h-24 shrink-0 items-end px-3 pb-1 [@media(max-height:600px)]:h-14">
        {/* telas baixas (celulares pequenos): a faixa encolhe e a Lia fica menor, para a atividade caber sem rolar */}
        <div className="origin-bottom-left [@media(max-height:600px)]:scale-[.62]"><Lia tamanho={80} /></div>
      </footer>
    </div>
  );
}

function Motor(p: { rodada: Rodada; bundle: import("@/content/types").Bundle; onFim: (r: ResultadoRodada) => void }) {
  const r = p.rodada;
  switch (r.motor) {
    case "apresentar": return <ApresentarMotor {...p} rodada={r} />;
    case "escolher": return <EscolherMotor {...p} rodada={r} />;
    case "memoria": return <MemoriaMotor {...p} rodada={r} />;
    case "cacar": return <CacarMotor {...p} rodada={r} />;
    case "montar": return <MontarMotor {...p} rodada={r} />;
    case "completar": return <CompletarMotor {...p} rodada={r} />;
    case "bolhas": return <BolhasMotor {...p} rodada={r} />;
    case "contar": return <ContarMotor {...p} rodada={r} />;
    case "explicar": return <ExplicarMotor {...p} rodada={r} />;
    case "falar": return <FalarMotor {...p} rodada={r} />;
  }
}

function Resultado(p: {
  estrelas: Estrelas; ganhos: number; acertos: number; total: number;
  onRepetir: () => void; onProximo?: () => void; onMapa: () => void;
}) {
  const bom = p.estrelas >= 2;
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-5 p-6 text-center" data-testid="resultado" data-estrelas={p.estrelas}>
      <h1 className="text-5xl font-extrabold text-violet-800">{p.estrelas === 3 ? "Perfeito!" : bom ? "Muito bem!" : "Você está aprendendo!"}</h1>
      <div className="flex gap-3" aria-label={`${p.estrelas} de 3 estrelas`}>
        {[1, 2, 3].map((n) => (
          <motion.span key={n} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25 * n, type: "spring" }} className={`text-7xl ${n <= p.estrelas ? "" : "opacity-25 grayscale"}`}>⭐</motion.span>
        ))}
      </div>
      <p className="text-2xl font-bold" data-testid="scrish-ganhos">+{p.ganhos} Scrish</p>
      <p className="text-lg opacity-70">{p.acertos} de {p.total} de primeira</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        {p.onProximo && (
          <button type="button" data-testid="proximo" onClick={p.onProximo} className="rounded-full bg-emerald-500 px-8 py-4 text-2xl font-extrabold text-white shadow-lg">Próximo ➜</button>
        )}
        <button type="button" data-testid="repetir" onClick={p.onRepetir} className={`rounded-full px-8 py-4 text-2xl font-extrabold shadow-lg ${!p.onProximo ? "bg-violet-500 text-white" : "bg-white text-violet-700"}`}>
          {bom ? "Jogar de novo 🔁" : "Vamos praticar mais 🔁"}
        </button>
        <button type="button" data-testid="voltar-mapa" onClick={p.onMapa} className="rounded-full bg-white px-8 py-4 text-2xl font-extrabold text-violet-700 shadow-lg">Voltar</button>
      </div>
      <div className="pointer-events-none fixed bottom-2 left-2"><Lia tamanho={110} /></div>
    </main>
  );
}
