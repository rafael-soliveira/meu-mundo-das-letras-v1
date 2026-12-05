import { useEffect, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useTempoDeUso } from "./app/tempo";
import ContentPage from "./content/ContentPage";
import { useApp } from "./db/store";
import DiagnosticsPage from "./diagnostics/DiagnosticsPage";
import { ConteudoProvider } from "./jogo/contexto";
import BoasVindas from "./telas/BoasVindas";
import Jogar from "./telas/Jogar";
import Mapa from "./telas/Mapa";
import Mundo from "./telas/Mundo";
import Responsaveis from "./telas/Responsaveis";
import Splash from "./telas/Splash";
import VozTeste from "./telas/VozTeste";

/** Rotas da criança: precisam do conteúdo E do progresso salvo carregados. Sem esperar o
 *  progresso, os guardas de "fase bloqueada" veriam tudo vazio e expulsariam a criança. */
function ComConteudo() {
  const pronto = useApp((s) => s.pronto);
  return (
    <ConteudoProvider>
      {pronto ? (
        <Outlet />
      ) : (
        <main className="flex min-h-dvh items-center justify-center text-2xl font-bold text-violet-700" role="status">
          Carregando…
        </main>
      )}
    </ConteudoProvider>
  );
}

/** Sem nome cadastrado a criança ainda não começou: manda para as boas-vindas. */
function RequerPerfil({ children }: { children: ReactNode }) {
  const perfil = useApp((s) => s.perfil);
  return perfil ? <>{children}</> : <Navigate to="/boas-vindas" replace />;
}

export default function App() {
  const iniciar = useApp((s) => s.iniciar);
  useTempoDeUso();

  useEffect(() => {
    void iniciar();
  }, [iniciar]);

  return (
    <Routes>
      <Route element={<ComConteudo />}>
        <Route path="/" element={<Splash />} />
        <Route path="/boas-vindas" element={<BoasVindas />} />
        <Route path="/mapa" element={<RequerPerfil><Mapa /></RequerPerfil>} />
        <Route path="/mundo/:id" element={<RequerPerfil><Mundo /></RequerPerfil>} />
        <Route path="/jogar/:nivelId" element={<RequerPerfil><Jogar /></RequerPerfil>} />
        <Route path="*" element={<Splash />} />
      </Route>
      <Route path="/responsaveis" element={<Responsaveis />} />
      <Route path="/voz-teste" element={<VozTeste />} />
      <Route path="/diagnostico" element={<DiagnosticsPage />} />
      <Route path="/conteudo" element={<ContentPage />} />
    </Routes>
  );
}
