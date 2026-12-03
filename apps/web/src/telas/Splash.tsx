import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { sfx } from "@/audio/sfx";
import { useApp } from "@/db/store";
import { CorujaSvg } from "@/mascote/Lia";

/** Primeira tela. O toque em "Jogar" também libera o áudio do navegador (exige um gesto). */
export default function Splash() {
  const nav = useNavigate();
  const pronto = useApp((s) => s.pronto);
  const perfil = useApp((s) => s.perfil);

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-gradient-to-b from-violet-200 via-pink-100 to-amber-100 p-6 text-center">
      <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2.4 }} className="h-56 w-48 sm:h-72 sm:w-60">
        <CorujaSvg estado="feliz" falando={false} className="h-full w-full drop-shadow-xl" />
      </motion.div>
      <h1 className="text-5xl font-extrabold text-violet-800 sm:text-6xl">Meu Mundo das Letras</h1>
      <p className="text-2xl font-bold text-pink-600">Aprender a ler é uma aventura mágica!</p>
      <button
        type="button"
        data-testid="jogar"
        disabled={!pronto}
        onClick={() => {
          sfx.acerto();
          nav(perfil ? "/mapa" : "/boas-vindas");
        }}
        className="mt-2 rounded-full bg-gradient-to-r from-pink-500 to-violet-600 px-14 py-6 text-4xl font-extrabold text-white shadow-2xl active:scale-95 disabled:opacity-50"
      >
        Jogar ▶
      </button>
      <Link to="/responsaveis" className="mt-4 text-sm font-bold text-violet-700/70 underline">Área dos responsáveis</Link>
    </main>
  );
}
