import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { estaMudo, setMudo } from "@/audio/AudioService";
import { useApp } from "@/db/store";

/** Portão simples contra toques acidentais da criança. (PIN de verdade chega no M3.) */
function Portao({ onAbrir }: { onAbrir: () => void }) {
  const [conta] = useState(() => {
    const a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
    const certa = a + b;
    const outras = new Set<number>();
    while (outras.size < 2) {
      const x = certa + (Math.floor(Math.random() * 7) - 3);
      if (x !== certa && x > 0) outras.add(x);
    }
    return { a, b, certa, opcoes: [...outras, certa].sort(() => Math.random() - 0.5) };
  });
  const [errou, setErrou] = useState(false);
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl bg-white p-6 text-center shadow-lg" data-testid="portao">
      <p className="text-lg font-bold">Área para adultos. Quanto é {conta.a} + {conta.b}?</p>
      <div className="flex gap-3">
        {conta.opcoes.map((n) => (
          <button key={n} type="button" data-testid={`resp-${n}`} data-certa={n === conta.certa}
            onClick={() => (n === conta.certa ? onAbrir() : setErrou(true))}
            className="h-16 w-16 rounded-2xl bg-violet-100 text-2xl font-extrabold">{n}</button>
        ))}
      </div>
      {errou && <p className="text-sm text-rose-600">Tente de novo.</p>}
    </div>
  );
}

export default function Responsaveis() {
  const nav = useNavigate();
  const [aberto, setAberto] = useState(false);
  const { perfil, salvarNome, niveis, scrish, apagarProgresso } = useApp();
  const [nome, setNome] = useState(perfil?.nome ?? "");
  // O nome vem do banco local depois da 1ª renderização: sincroniza quando chegar.
  useEffect(() => {
    if (perfil) setNome(perfil.nome);
  }, [perfil]);
  const [mudo, setMudoLocal] = useState(estaMudo());
  const [confirmando, setConfirmando] = useState(false);
  const concluidos = Object.values(niveis).filter((n) => n.concluido).length;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 p-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Responsáveis</h1>
        <button type="button" onClick={() => nav(-1)} className="rounded-full bg-white px-5 py-2 font-bold shadow">Voltar</button>
      </header>

      {!aberto ? (
        <Portao onAbrir={() => setAberto(true)} />
      ) : (
        <div className="flex flex-col gap-4" data-testid="painel-responsaveis">
          <section className="rounded-2xl bg-white p-4 shadow">
            <h2 className="mb-2 text-lg font-bold">Resumo</h2>
            <p>Fases concluídas: <b data-testid="resumo-fases">{concluidos}</b> · Scrish: <b>{scrish}</b></p>
          </section>

          <section className="rounded-2xl bg-white p-4 shadow">
            <label htmlFor="nome-edit" className="mb-2 block text-lg font-bold">Nome da criança</label>
            <div className="flex gap-2">
              <input id="nome-edit" data-testid="nome-edit" value={nome} maxLength={30} onChange={(e) => setNome(e.target.value)} className="min-w-0 flex-1 select-text rounded-xl border-2 border-violet-300 px-3 py-2 text-lg" />
              <button type="button" data-testid="salvar-nome" disabled={!nome.trim()} onClick={() => void salvarNome(nome)} className="rounded-xl bg-violet-600 px-4 py-2 font-bold text-white disabled:opacity-40">Salvar</button>
            </div>
          </section>

          <section className="flex items-center justify-between rounded-2xl bg-white p-4 shadow">
            <span className="text-lg font-bold">Som</span>
            <button type="button" data-testid="alternar-som" aria-pressed={!mudo}
              onClick={() => {
                const novo = !mudo;
                setMudo(novo);
                setMudoLocal(novo);
                try { localStorage.setItem("mdl-mudo", novo ? "1" : "0"); } catch { /* sem armazenamento */ }
              }}
              className={`rounded-full px-6 py-2 font-bold ${mudo ? "bg-slate-300" : "bg-emerald-500 text-white"}`}>
              {mudo ? "🔇 Desligado" : "🔊 Ligado"}
            </button>
          </section>

          <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow">
            <h2 className="text-lg font-bold">Ferramentas</h2>
            <Link to="/conteudo" className="rounded-xl bg-pink-100 px-4 py-3 font-bold">Conteúdo e áudios (revisar pronúncia)</Link>
            <Link to="/diagnostico" className="rounded-xl bg-violet-100 px-4 py-3 font-bold">Diagnóstico do aparelho</Link>
          </section>

          <section className="rounded-2xl bg-white p-4 shadow">
            <h2 className="mb-2 text-lg font-bold">Recomeçar</h2>
            {!confirmando ? (
              <button type="button" data-testid="apagar" onClick={() => setConfirmando(true)} className="rounded-xl bg-rose-100 px-4 py-3 font-bold text-rose-700">Apagar progresso e Scrish…</button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">Tem certeza? Não dá para desfazer.</span>
                <button type="button" data-testid="apagar-confirmar" onClick={async () => { await apagarProgresso(); setConfirmando(false); }} className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white">Sim, apagar</button>
                <button type="button" onClick={() => setConfirmando(false)} className="rounded-xl bg-slate-200 px-4 py-2 font-bold">Cancelar</button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
