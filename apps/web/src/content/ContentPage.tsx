import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { onAudio, tocar, tocarSequencia } from "@/audio/AudioService";
import { GENERATED, useContent, type Indexed } from "./loader";
import type { Palavra } from "./types";

type Aba = "letras" | "vogais" | "silabas" | "palavras";
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "letras", rotulo: "Letras" },
  { id: "vogais", rotulo: "Vogais e encontros" },
  { id: "silabas", rotulo: "Sílabas" },
  { id: "palavras", rotulo: "Palavras" },
];

export default function ContentPage() {
  const content = useContent();
  const [aba, setAba] = useState<Aba>("letras");
  const [devagar, setDevagar] = useState(false);
  const [tocando, setTocando] = useState<string>("");
  const [erros, setErros] = useState<string[]>([]);

  useEffect(
    () =>
      onAudio((e) => {
        if (e.type === "play") setTocando(e.id);
        if (e.type === "end") setTocando("");
        if (e.type === "error") {
          setTocando("");
          setErros((x) => [...x, e.id]);
        }
      }),
    [],
  );

  return (
    <main className="mx-auto flex min-h-full max-w-5xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Conteúdo e áudios (para os responsáveis)</h1>
        <Link to="/" className="rounded-full bg-white px-5 py-2 font-bold text-violet-700 shadow">
          Voltar
        </Link>
      </header>
      <p className="text-sm opacity-80">
        Toque para ouvir. Itens com <span aria-hidden>⚠️</span> têm pronúncia aproximada (automática) e devem ser
        revisados ou regravados.
      </p>

      <div className="flex flex-wrap items-center gap-2" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={aba === a.id}
            onClick={() => setAba(a.id)}
            className={`rounded-full px-5 py-2 font-bold ${aba === a.id ? "bg-violet-600 text-white" : "bg-white text-violet-700"}`}
          >
            {a.rotulo}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 font-bold">
          <input type="checkbox" checked={devagar} onChange={(e) => setDevagar(e.target.checked)} className="h-5 w-5" />
          Devagar
        </label>
      </div>

      <div data-testid="tocando" className="min-h-6 text-sm font-mono">
        {tocando ? `Tocando: ${tocando}` : " "}
      </div>
      {erros.length > 0 && (
        <div data-testid="erros-audio" className="rounded-xl bg-red-100 p-3 text-sm text-red-800">
          Falha ao carregar áudio: {erros.join(", ")}
        </div>
      )}

      {content.status === "loading" && <p>Carregando…</p>}
      {content.status === "error" && (
        <p className="rounded-xl bg-red-100 p-3 text-red-800">
          Não foi possível carregar o conteúdo ({content.message}). Rode `tools build` e reconstrua o app.
        </p>
      )}
      {content.status === "ready" && (
        <>
          {aba === "letras" && <Letras c={content} />}
          {aba === "vogais" && <Vogais c={content} />}
          {aba === "silabas" && <Silabas c={content} devagar={devagar} />}
          {aba === "palavras" && <Palavras c={content} devagar={devagar} />}
        </>
      )}
    </main>
  );
}

const botao = "rounded-2xl bg-white p-3 text-center shadow active:scale-95 transition-transform";

function Aviso({ c, audio }: { c: Indexed; audio: string }) {
  return c.bundle.audio[audio]?.revisar ? <span title="pronúncia aproximada: revisar">⚠️</span> : null;
}

function Letras({ c }: { c: Indexed }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
      {c.bundle.letras.map((l) => {
        const ex = c.palavraPorId.get(l.exemplo)!;
        return (
          <li key={l.id} className="flex flex-col gap-1">
            <button data-testid={`tile-letra-${l.id}`} onClick={() => void tocar(l.audioNome)} className={botao}>
              <div className="text-4xl font-extrabold">
                {l.maiuscula} {l.minuscula}
              </div>
              <div className="text-sm">{l.nome}</div>
            </button>
            <button data-testid={`tile-letra-som-${l.id}`} onClick={() => void tocar(l.audioSom)} className="rounded-xl bg-violet-100 px-2 py-1 text-xs font-bold">
              som: {l.maiuscula} de {ex.texto} <Aviso c={c} audio={l.audioSom} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Vogais({ c }: { c: Indexed }) {
  const grupo = (titulo: string, itens: { id: string; texto: string; audio: string }[], pref: string) => (
    <section>
      <h2 className="mb-2 text-xl font-bold">{titulo}</h2>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {itens.map((i) => (
          <li key={i.id}>
            <button data-testid={`tile-${pref}-${i.id}`} onClick={() => void tocar(i.audio)} className={`${botao} w-full text-3xl font-extrabold`}>
              {i.texto}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="flex flex-col gap-6">
      {grupo("Vogais", c.bundle.vogais, "vogal")}
      {grupo("Encontros vocálicos", c.bundle.encontros, "enc")}
    </div>
  );
}

function Silabas({ c, devagar }: { c: Indexed; devagar: boolean }) {
  const grupos = useMemo(() => {
    const m = new Map<string, typeof c.bundle.silabas>();
    for (const s of c.bundle.silabas) {
      const chave = s.familia ?? (s.grupo === "vogais" ? "Vogais" : "Outras (das palavras)");
      m.set(chave, [...(m.get(chave) ?? []), s]);
    }
    return [...m.entries()];
  }, [c]);
  return (
    <div className="flex flex-col gap-5">
      {grupos.map(([familia, itens]) => (
        <section key={familia}>
          <h2 className="mb-2 text-xl font-bold">
            {familia.length <= 2 ? `Família ${familia}` : familia}
          </h2>
          <ul className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
            {itens.map((s) => (
              <li key={s.id}>
                <button
                  data-testid={`tile-sil-${s.id}`}
                  onClick={() => void tocar(devagar ? s.audioLento : s.audio)}
                  className={`${botao} w-full text-xl font-extrabold`}
                >
                  {s.texto} <Aviso c={c} audio={s.audio} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Palavras({ c, devagar }: { c: Indexed; devagar: boolean }) {
  const [cat, setCat] = useState<string>("todas");
  const categorias = useMemo(() => ["todas", ...new Set(c.bundle.palavras.map((p) => p.categoria))], [c]);
  const lista = c.bundle.palavras.filter((p) => cat === "todas" || p.categoria === cat);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 font-bold">
        Categoria
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-lg bg-white p-2">
          {categorias.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <span className="font-normal opacity-70">({lista.length} palavras)</span>
      </label>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {lista.map((p) => (
          <CartaoPalavra key={p.id} p={p} c={c} devagar={devagar} />
        ))}
      </ul>
    </div>
  );
}

function CartaoPalavra({ p, c, devagar }: { p: Palavra; c: Indexed; devagar: boolean }) {
  const [destaque, setDestaque] = useState<number | null>(null);

  const falarPalavra = () => void tocar(devagar ? p.audioLento : p.audio);
  // BO… LA… BOLA: cada sílaba acende enquanto é falada, depois a palavra inteira.
  const montar = () => {
    const sils = p.silabas.map((id) => c.silabaPorId.get(id)!);
    void tocarSequencia([...sils.map((s) => s.audio), p.audio], (i) => setDestaque(i < sils.length ? i : null)).then(() => setDestaque(null));
  };

  return (
    <li className="flex flex-col items-center gap-1 rounded-2xl bg-white p-3 shadow">
      <button data-testid={`tile-pal-${p.id}`} onClick={falarPalavra} className="flex flex-col items-center gap-1" aria-label={`Ouvir ${p.texto}`}>
        <img src={`${GENERATED}/${p.imagem}`} alt={p.texto} width={96} height={96} className="h-24 w-24" loading="lazy" />
        <span className="text-xl font-extrabold">{p.texto}</span>
      </button>
      {p.silabas.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-1">
          {p.silabas.map((sid, i) => {
            const s = c.silabaPorId.get(sid)!;
            return (
              <button
                key={`${sid}-${i}`}
                data-testid={`pal-${p.id}-sil-${i}`}
                onClick={() => void tocar(devagar ? s.audioLento : s.audio)}
                className={`rounded-lg px-2 py-1 text-sm font-bold ${destaque === i ? "bg-amber-300" : "bg-violet-100"}`}
              >
                {s.texto}
              </button>
            );
          })}
          <button data-testid={`pal-${p.id}-montar`} onClick={montar} className="rounded-lg bg-pink-200 px-2 py-1 text-sm font-bold" aria-label={`Ouvir ${p.texto} por sílabas`}>
            ▶
          </button>
        </div>
      ) : (
        <span className="text-xs opacity-60">(palavra estrangeira)</span>
      )}
      <span className="text-xs opacity-60">nível {p.nivel ?? "—"}</span>
    </li>
  );
}
