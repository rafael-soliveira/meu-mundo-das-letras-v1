import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useApp } from "@/db/store";
import { useJogo } from "@/jogo/contexto";
import { todasLiberadas } from "@/jogo/liberacao";
import { estadoDosNiveis } from "@/jogo/progresso";
import { Lia } from "@/mascote/Lia";
import { mundoLiberado } from "./util";

/** Trilha de fases de um mundo. Fases futuras ficam travadas até dominar a anterior. */
export default function Mundo() {
  const { id } = useParams();
  const { mundos } = useJogo();
  const nav = useNavigate();
  const niveis = useApp((s) => s.niveis);
  const mundo = mundos.find((m) => m.id === Number(id));
  if (!mundo || !mundo.disponivel || !mundoLiberado(mundo.id, mundos, niveis)) return <Navigate to="/mapa" replace />;

  const estados = estadoDosNiveis(mundo.niveis, niveis, true, todasLiberadas());
  return (
    <main className={`flex min-h-dvh flex-col gap-4 bg-gradient-to-b p-4 pb-40 ${mundo.cor}`}>
      <header className="flex items-center gap-3 text-white">
        <button type="button" data-testid="voltar-mapa" aria-label="Voltar ao mapa" onClick={() => nav("/mapa")} className="h-14 w-14 rounded-full bg-white text-2xl text-violet-700 shadow">⬅</button>
        <div>
          <p className="text-sm font-bold opacity-90">Mundo {mundo.id}</p>
          <h1 className="text-3xl font-extrabold">{mundo.emoji} {mundo.nome}</h1>
        </div>
      </header>

      <ol className="mx-auto flex w-full max-w-xl flex-col gap-3">
        {mundo.niveis.map((n, i) => {
          const e = estados[i];
          const estado = !e.liberado ? "travado" : e.concluido ? "feito" : "livre";
          return (
            <li key={n.id}>
              <button
                type="button"
                data-testid={`nivel-${n.id}`}
                data-estado={estado}
                data-estrelas={e.estrelas}
                disabled={!e.liberado}
                onClick={() => nav(`/jogar/${n.id}`)}
                className={`flex w-full items-center gap-4 rounded-3xl p-4 text-left shadow-lg active:scale-[0.98] ${n.desafio ? "bg-amber-100 ring-4 ring-amber-300" : "bg-white"} ${!e.liberado ? "opacity-50" : ""}`}
              >
                <span className="text-5xl">{e.liberado ? n.icone : "🔒"}</span>
                <span className="flex-1 text-xl font-extrabold text-violet-900">{n.titulo}</span>
                <span className="text-2xl" aria-label={`${e.estrelas} de 3 estrelas`}>
                  {[1, 2, 3].map((k) => (
                    <span key={k} className={k <= e.estrelas ? "" : "opacity-25 grayscale"}>⭐</span>
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="pointer-events-none fixed bottom-2 left-2"><Lia tamanho={100} balao={false} /></div>
    </main>
  );
}
