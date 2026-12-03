import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAplicarAtualizacaoAqui } from "@/app/atualizacao";
import { useApp } from "@/db/store";
import { useJogo } from "@/jogo/contexto";
import { Lia } from "@/mascote/Lia";
import { liaDiz } from "@/mascote/falar";
import { mundoLiberado, resumoDoMundo } from "./util";

let saudou = false; // a Lia cumprimenta uma vez por abertura do app

export default function Mapa() {
  const { c, mundos } = useJogo();
  const nav = useNavigate();
  const { perfil, niveis, scrish } = useApp();
  useAplicarAtualizacaoAqui(); // tela segura para aplicar uma nova versão do app

  useEffect(() => {
    if (saudou) return;
    saudou = true;
    void liaDiz(c.bundle, "saudacao", "feliz");
  }, [c]);

  return (
    <main className="flex min-h-dvh flex-col gap-4 bg-gradient-to-b from-sky-200 via-violet-100 to-pink-100 p-4 pb-40">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold text-violet-800" data-testid="saudacao">Oi, {perfil?.nome}!</h1>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-300 px-4 py-2 text-xl font-extrabold shadow" data-testid="scrish" aria-label={`${scrish} Scrish`}>⭐ {scrish}</span>
          <Link to="/responsaveis" aria-label="Área dos responsáveis" className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-xl shadow">🔒</Link>
        </div>
      </header>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mundos.map((m) => {
          const liberado = m.disponivel && mundoLiberado(m.id, mundos, niveis);
          const estado = !m.disponivel ? "embreve" : liberado ? "livre" : "travado";
          const r = resumoDoMundo(m, niveis);
          return (
            <li key={m.id}>
              <button
                type="button"
                data-testid={`mundo-${m.id}`}
                data-estado={estado}
                disabled={estado !== "livre"}
                onClick={() => nav(`/mundo/${m.id}`)}
                className={`flex w-full items-center gap-4 rounded-3xl bg-gradient-to-br p-4 text-left text-white shadow-lg active:scale-[0.98] ${m.cor} ${estado !== "livre" ? "opacity-50 grayscale" : ""}`}
              >
                <span className="text-6xl">{estado === "livre" ? m.emoji : estado === "travado" ? "🔒" : "🚧"}</span>
                <span className="flex-1">
                  <span className="block text-sm font-bold opacity-80">Mundo {m.id}</span>
                  <span className="block text-2xl font-extrabold leading-tight">{m.nome}</span>
                  <span className="block text-sm">
                    {estado === "embreve" ? "Em breve" : estado === "travado" ? "Termine o mundo anterior" : `${r.concluidos}/${r.total} fases · ⭐ ${r.estrelas}/${r.maxEstrelas}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="pointer-events-none fixed bottom-2 left-2"><Lia tamanho={110} /></div>
    </main>
  );
}
