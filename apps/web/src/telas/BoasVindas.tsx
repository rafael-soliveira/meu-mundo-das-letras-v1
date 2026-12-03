import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "@/db/store";
import { CorujaSvg } from "@/mascote/Lia";

/** Cadastro do nome da criança (feito por um responsável). */
export default function BoasVindas() {
  const nav = useNavigate();
  const salvarNome = useApp((s) => s.salvarNome);
  const [nome, setNome] = useState("");
  const valido = nome.trim().length > 0;

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-5 bg-gradient-to-b from-violet-100 to-pink-100 p-6 text-center">
      <div className="h-40 w-36"><CorujaSvg estado="feliz" falando={false} className="h-full w-full" /></div>
      <h1 className="text-3xl font-extrabold text-violet-800">Olá! Eu sou a Lia.</h1>
      <p className="max-w-md text-lg">Um adulto pode digitar o nome da criança para começarmos a aventura.</p>
      <form
        className="flex w-full max-w-md flex-col items-center gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valido) return;
          await salvarNome(nome);
          nav("/mapa", { replace: true });
        }}
      >
        <label className="w-full text-left text-lg font-bold" htmlFor="nome">Nome da criança</label>
        <input
          id="nome"
          data-testid="nome"
          autoFocus
          maxLength={30}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoComplete="off"
          className="w-full select-text rounded-2xl border-4 border-violet-300 bg-white px-5 py-4 text-3xl font-bold outline-none focus:border-violet-600"
        />
        <button type="submit" data-testid="comecar" disabled={!valido} className="rounded-full bg-emerald-500 px-12 py-5 text-3xl font-extrabold text-white shadow-lg disabled:opacity-40">
          Começar!
        </button>
      </form>
    </main>
  );
}
