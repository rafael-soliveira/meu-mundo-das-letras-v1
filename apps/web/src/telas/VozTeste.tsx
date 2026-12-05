import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ErroGravacao, gravar } from "@/voz/gravar";
import { consultarVoz, reconhecer, type ResultadoVoz } from "@/voz/servico";

/** Ferramenta dos responsáveis: testa o microfone e o reconhecimento com uma letra de cada vez. */
export default function VozTeste() {
  const [letras, setLetras] = useState<string[] | null>(null);
  const [letra, setLetra] = useState("");
  const [estado, setEstado] = useState<"parado" | "gravando" | "analisando">("parado");
  const [resultado, setResultado] = useState<ResultadoVoz | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    void consultarVoz(true).then((v) => {
      setLetras(v.disponivel ? v.letras : []);
      setLetra(v.letras[0] ?? "");
    });
  }, []);

  async function testar() {
    setErro("");
    setResultado(null);
    try {
      setEstado("gravando");
      const pcm = await gravar(3200);
      setEstado("analisando");
      setResultado(await reconhecer(pcm, letra));
    } catch (e) {
      setErro(e instanceof ErroGravacao ? (e.tipo === "negado" ? "Microfone negado pelo navegador." : e.tipo === "sem-microfone" ? "Nenhum microfone encontrado." : "Microfone indisponível (precisa de HTTPS).") : "Não foi possível falar com o serviço de voz.");
    } finally {
      setEstado("parado");
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 p-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Teste do microfone</h1>
        <Link to="/responsaveis" className="rounded-full bg-white px-5 py-2 font-bold shadow">Voltar</Link>
      </header>

      {letras === null && <p>Verificando o serviço de voz…</p>}
      {letras && letras.length === 0 && (
        <p className="rounded-2xl bg-amber-100 p-4 font-bold text-amber-800" data-testid="voz-indisponivel">
          O serviço de reconhecimento de voz não está disponível neste endereço.
        </p>
      )}
      {letras && letras.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
          <label className="font-bold" htmlFor="letra-teste">Letra a falar</label>
          <select id="letra-teste" data-testid="letra-teste" value={letra} onChange={(e) => setLetra(e.target.value)} className="rounded-xl border-2 border-violet-300 p-3 text-2xl font-extrabold">
            {letras.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
          <button type="button" data-testid="gravar-teste" disabled={estado !== "parado"} onClick={() => void testar()} className="rounded-2xl bg-violet-600 px-6 py-4 text-xl font-extrabold text-white disabled:opacity-50">
            {estado === "gravando" ? "🎤 Fale agora… (3 s)" : estado === "analisando" ? "Analisando…" : "🎤 Gravar 3 segundos"}
          </button>
          <p className="text-sm opacity-70">O áudio é analisado na hora e descartado. Fale o NOME da letra (ex.: “bê”).</p>
        </section>
      )}

      {erro && <p className="rounded-2xl bg-rose-100 p-4 font-bold text-rose-800" role="alert" data-testid="voz-erro">{erro}</p>}

      {resultado && (
        <section className="rounded-2xl bg-white p-4 shadow" data-testid="voz-resultado" data-resultado={resultado.resultado} data-reconhecido={resultado.reconhecido ?? ""}>
          <p className="text-xl font-extrabold">
            {resultado.resultado === "correto" ? "✅ Reconheceu a letra certa" : resultado.resultado === "outra" ? "🔁 Ouviu outra letra" : "🤔 Não entendeu"}
          </p>
          <ul className="mt-2 text-sm">
            <li>Ouviu: <b>{resultado.texto || "(nada)"}</b> {resultado.palavras?.map((p) => `${p.palavra} (${Math.round(p.conf * 100)}%)`).join(", ")}</li>
            <li>Duração: {resultado.duracao}s · volume: {resultado.rms}{resultado.motivo ? ` · motivo: ${resultado.motivo}` : ""}</li>
          </ul>
        </section>
      )}
    </main>
  );
}
