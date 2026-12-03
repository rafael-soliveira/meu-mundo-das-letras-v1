import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { runAllChecks, type CheckResult } from "./checks";

const ICON = { ok: "✅", warn: "⚠️", fail: "❌" } as const;

export default function DiagnosticsPage() {
  const [results, setResults] = useState<CheckResult[] | null>(null);

  const run = useCallback(async () => {
    setResults(null);
    setResults(await runAllChecks());
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-3xl font-extrabold">Diagnóstico do aparelho</h1>
      <p className="text-lg">Para os responsáveis: confira se o tablet está pronto.</p>

      <ul className="flex flex-col gap-3" aria-live="polite">
        {results === null && <li>Verificando…</li>}
        {results?.map((r) => (
          <li key={r.id} data-testid={`check-${r.id}`} data-state={r.state} className="rounded-2xl bg-white p-4 shadow">
            <div className="text-xl font-bold">
              {ICON[r.state]} {r.label}
            </div>
            <div className="text-base">{r.detail}</div>
          </li>
        ))}
      </ul>

      <div className="flex gap-3">
        <button onClick={() => void run()} className="rounded-full bg-violet-600 px-6 py-3 text-lg font-bold text-white">
          Verificar de novo
        </button>
        <Link to="/" className="rounded-full bg-white px-6 py-3 text-lg font-bold text-violet-700 shadow">
          Voltar
        </Link>
      </div>
    </main>
  );
}
