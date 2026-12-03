import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { onAudio } from "@/audio/AudioService";
import { useLia, type EstadoLia } from "./liaStore";

/** Coruja professora. SVG próprio: expressões e bico sincronizado com o áudio. */
export function CorujaSvg({ estado, falando, className }: { estado: EstadoLia; falando: boolean; className?: string }) {
  const feliz = estado === "feliz";
  const pensando = estado === "pensando";
  const incentivando = estado === "incentivando";

  return (
    <svg viewBox="0 0 200 230" className={className} role="img" aria-label="Lia, a coruja professora">
      <defs>
        <linearGradient id="lia-corpo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="lia-barriga" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#fde68a" />
        </linearGradient>
      </defs>

      {/* pés */}
      <g fill="#fb923c">
        <ellipse cx="78" cy="214" rx="17" ry="7" />
        <ellipse cx="122" cy="214" rx="17" ry="7" />
      </g>

      <motion.g animate={feliz ? { y: [0, -6, 0] } : {}} transition={{ repeat: feliz ? Infinity : 0, duration: 0.6 }}>
        {/* asas (atrás do corpo) */}
        <motion.ellipse cx="42" cy="140" rx="20" ry="46" fill="#6d28d9"
          animate={{ rotate: feliz ? [10, -35, 10] : incentivando ? 12 : 8 }} style={{ originX: "52px", originY: "100px" }}
          transition={{ repeat: feliz ? Infinity : 0, duration: 0.7 }} />
        <motion.ellipse cx="158" cy="140" rx="20" ry="46" fill="#6d28d9"
          animate={{ rotate: feliz ? [-10, 35, -10] : incentivando ? -12 : -8 }} style={{ originX: "148px", originY: "100px" }}
          transition={{ repeat: feliz ? Infinity : 0, duration: 0.7 }} />

        {/* corpo e cabeça */}
        <path d="M100 18 C62 18 40 44 40 86 C40 150 58 208 100 208 C142 208 160 150 160 86 C160 44 138 18 100 18 Z" fill="url(#lia-corpo)" />
        {/* tufos das orelhas */}
        <path d="M52 40 L44 12 L74 28 Z" fill="#7c3aed" />
        <path d="M148 40 L156 12 L126 28 Z" fill="#7c3aed" />
        {/* barriga */}
        <ellipse cx="100" cy="150" rx="42" ry="54" fill="url(#lia-barriga)" />
        <g stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.55">
          <path d="M84 128 q6 6 12 0" /><path d="M104 128 q6 6 12 0" />
          <path d="M74 148 q6 6 12 0" /><path d="M94 148 q6 6 12 0" /><path d="M114 148 q6 6 12 0" />
          <path d="M84 168 q6 6 12 0" /><path d="M104 168 q6 6 12 0" />
        </g>

        {/* rostinho */}
        <ellipse cx="100" cy="78" rx="52" ry="40" fill="#ede9fe" />
        {/* bochechas */}
        <circle cx="58" cy="98" r="8" fill="#f9a8d4" opacity="0.7" />
        <circle cx="142" cy="98" r="8" fill="#f9a8d4" opacity="0.7" />

        {/* olhos */}
        <g>
          <circle cx="76" cy="74" r="22" fill="#fff" />
          <circle cx="124" cy="74" r="22" fill="#fff" />
          {feliz ? (
            <g stroke="#3b1d6e" strokeWidth="5" strokeLinecap="round" fill="none">
              <path d="M62 78 q14 -18 28 0" />
              <path d="M110 78 q14 -18 28 0" />
            </g>
          ) : (
            <g className="lia-piscar" style={{ transformOrigin: "100px 74px" }}>
              <motion.circle cx={pensando ? 70 : 78} cy={pensando ? 66 : 76} r="10" fill="#3b1d6e" animate={{ cx: pensando ? 70 : 78, cy: pensando ? 66 : 76 }} />
              <motion.circle cx={pensando ? 118 : 126} cy={pensando ? 66 : 76} r="10" fill="#3b1d6e" animate={{ cx: pensando ? 118 : 126, cy: pensando ? 66 : 76 }} />
              <circle cx={pensando ? 66 : 74} cy={pensando ? 62 : 72} r="3.5" fill="#fff" />
              <circle cx={pensando ? 114 : 122} cy={pensando ? 62 : 72} r="3.5" fill="#fff" />
            </g>
          )}
          {/* óculos de professora */}
          <g stroke="#f59e0b" strokeWidth="4" fill="none">
            <circle cx="76" cy="74" r="24" />
            <circle cx="124" cy="74" r="24" />
            <path d="M100 74 h0" />
            <path d="M99 70 q1 -4 2 0" />
          </g>
          {/* sobrancelhas */}
          <g stroke="#3b1d6e" strokeWidth="4" strokeLinecap="round" fill="none">
            {incentivando ? (<><path d="M58 44 q14 -10 28 0" /><path d="M114 44 q14 -10 28 0" /></>) : pensando ? (<><path d="M58 44 q14 -6 28 -2" /><path d="M114 38 q14 -6 28 4" /></>) : null}
          </g>
        </g>

        {/* bico: parte de baixo se mexe quando fala */}
        <path d="M88 96 L112 96 L100 116 Z" fill="#fb923c" />
        <motion.path d="M90 100 L110 100 L100 124 Z" fill="#f97316"
          animate={falando ? { scaleY: [0.3, 1, 0.3] } : { scaleY: feliz ? 1 : 0.3 }}
          style={{ originX: "100px", originY: "100px" }}
          transition={{ repeat: falando ? Infinity : 0, duration: 0.32 }} />
      </motion.g>
    </svg>
  );
}

/** Lia com balão de fala. Lê o estado de useLia e anima o bico enquanto qualquer áudio toca. */
export function Lia({ tamanho = 120, balao = true }: { tamanho?: number; balao?: boolean }) {
  const { estado, fala } = useLia();
  const [falando, setFalando] = useState(false);

  useEffect(
    () =>
      onAudio((e) => {
        if (e.type === "play") setFalando(true);
        else setFalando(false);
      }),
    [],
  );

  return (
    <div className="pointer-events-none flex items-end gap-2" data-testid="lia" data-estado={estado} data-falando={falando}>
      <motion.div animate={{ rotate: pensando(estado) ? -6 : 0 }} style={{ width: tamanho, height: tamanho * 1.1 }}>
        <CorujaSvg estado={estado} falando={falando} className="h-full w-full drop-shadow-lg" />
      </motion.div>
      {balao && fala && (
        <motion.div
          key={fala}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          className="pointer-events-auto mb-6 max-w-[16rem] rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-base font-bold text-violet-800 shadow-lg"
          data-testid="lia-fala"
        >
          {fala}
        </motion.div>
      )}
    </div>
  );
}

const pensando = (e: EstadoLia) => e === "pensando";
