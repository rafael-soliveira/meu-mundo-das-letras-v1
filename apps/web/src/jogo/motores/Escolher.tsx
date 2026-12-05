import { useRef, useState } from "react";
import { tocar } from "@/audio/AudioService";
import { acertou, errou, esperar, useAbertura } from "../feedback";
import type { Escolher, Visao } from "../tipos";
import { Botao, COR_DESTAQUE, Figura, TextoGrande, type MotorProps } from "./comum";

/** Palavras longas (HELICÓPTERO) precisam de letra menor para continuar ao lado da figura. */
function tamanhoDaLegenda(palavra: string): string {
  const n = palavra.length;
  if (n <= 5) return "text-4xl sm:text-5xl";
  if (n <= 7) return "text-3xl sm:text-4xl";
  if (n <= 9) return "text-2xl sm:text-3xl";
  return "text-xl sm:text-2xl";
}

/** Escute/veja e escolha. Erro = dica gentil (opção apagada, som repetido); 2 erros destacam a certa. */
export default function EscolherMotor({ rodada, bundle, onFim }: MotorProps<Escolher>) {
  const [erradas, setErradas] = useState<string[]>([]);
  const [certa, setCerta] = useState(false);
  const erros = useRef(0);
  const ocupado = useRef(false);

  useAbertura(rodada.instrucao, () => (rodada.prompt.audio ? tocar(rodada.prompt.audio) : undefined));

  async function escolher(op: Visao) {
    if (certa || ocupado.current || erradas.includes(op.chave)) return;
    ocupado.current = true;
    if (op.chave === rodada.correta) {
      setCerta(true);
      if (rodada.aoAcertar === "muito-bem") {
        // festa → "Muito bem!" (a letra NÃO é repetida)
        await acertou(bundle, { muitoBem: true });
      } else {
        // festa → pausa → a professora repete o som por inteiro → (elogio alternado)
        await acertou(bundle, { audios: [op.audio] });
      }
      await esperar(250);
      onFim({ itens: [{ skill: rodada.skill, acertouPrimeira: erros.current === 0, chute: rodada.chute }], erros: erros.current });
      return;
    }
    erros.current++;
    setErradas((e) => [...e, op.chave]);
    await tocar(op.audio); // "isto é o D" — mostra o som do que foi tocado
    await errou(bundle);
    if (rodada.prompt.audio) await tocar(rodada.prompt.audio);
    ocupado.current = false;
  }

  // "Qual letra está faltando?": o alfabeto completo no topo, com as duas letras do enunciado em destaque
  const vizinhas = rodada.instrucao === "letra-falta" ? [rodada.prompt.texto?.split(" ")[0], rodada.prompt.texto?.split(" ")[2]] : [];
  const ouvirPrompt = () => rodada.prompt.audio && void tocar(rodada.prompt.audio);
  const dica = erradas.length >= 2;
  const n = rodada.opcoes.length;
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4" data-motor="escolher" data-correta={rodada.correta}>
      {rodada.instrucao === "letra-falta" && (
        <ol
          data-testid="alfabeto" aria-label="O alfabeto, de A a Z"
          className="grid w-full max-w-md grid-cols-9 gap-x-1 gap-y-0.5 rounded-2xl bg-white p-2 text-center text-xl font-extrabold text-violet-900 shadow ring-4 ring-violet-200 sm:grid-cols-13"
        >
          {bundle.letras.map((l) => (
            <li key={l.id} data-letra={l.maiuscula} className={vizinhas.includes(l.maiuscula) ? "rounded-lg bg-fuchsia-100 text-fuchsia-600" : ""}>{l.maiuscula}</li>
          ))}
        </ol>
      )}
      <div className="flex min-h-28 flex-wrap items-center justify-center gap-3" data-testid="prompt">
        {rodada.prompt.imagem ? (
          <>
            <Botao aria-label={`Ouvir ${rodada.prompt.rotulo}`} onClick={ouvirPrompt} className="bg-white p-3">
              <Figura visao={{ imagem: rodada.prompt.imagem, rotulo: rodada.prompt.rotulo }} className={rodada.prompt.legenda ? "h-24 w-24 sm:h-36 sm:w-36" : "h-28 w-28 sm:h-36 sm:w-36"} />
            </Botao>
            {rodada.prompt.legenda && (
              // A palavra ESCRITA ao lado da figura, em outra cor: liga a imagem ao texto.
              // O tamanho da letra acompanha o tamanho da palavra para ela SEMPRE caber ao lado.
              <span data-testid="legenda" className={`min-w-0 rounded-2xl bg-fuchsia-50 px-4 py-3 ring-4 ring-fuchsia-200 ${COR_DESTAQUE}`}>
                <TextoGrande texto={rodada.prompt.legenda} tamanho={tamanhoDaLegenda(rodada.prompt.legenda)} />
              </span>
            )}
          </>
        ) : rodada.prompt.texto ? (
          <Botao aria-label={`Ouvir ${rodada.prompt.rotulo}`} onClick={ouvirPrompt} className="bg-fuchsia-50 px-8 py-4 ring-4 ring-fuchsia-200">
            <TextoGrande texto={rodada.prompt.texto} tamanho={rodada.prompt.texto.length <= 2 ? "text-7xl" : rodada.prompt.texto.length <= 6 ? "text-6xl" : "text-4xl"} cor={COR_DESTAQUE} />
          </Botao>
        ) : (
          <Botao data-testid="ouvir-de-novo" aria-label="Ouvir de novo" onClick={ouvirPrompt} className="bg-violet-500 px-8 py-5 text-5xl text-white">
            🔊
          </Botao>
        )}
      </div>

      <ul className={`grid w-full max-w-3xl gap-4 ${n >= 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        {rodada.opcoes.map((op) => {
          const errada = erradas.includes(op.chave);
          const ehCerta = op.chave === rodada.correta;
          return (
            <li key={op.chave}>
              <Botao
                data-testid={`opcao-${op.chave}`}
                data-chave={op.chave}
                aria-label={op.rotulo}
                disabled={errada || certa}
                onClick={() => void escolher(op)}
                className={`flex aspect-square w-full items-center justify-center bg-white p-2 ${errada ? "opacity-30" : ""} ${certa && ehCerta ? "bg-emerald-100 ring-8 ring-emerald-400" : ""} ${dica && ehCerta && !certa ? "animate-pulse ring-8 ring-amber-300" : ""}`}
              >
                {rodada.modoOpcoes === "imagem" ? <Figura visao={op} className="h-full max-h-40 w-full" /> : <TextoGrande texto={op.texto ?? ""} tamanho={(op.texto?.length ?? 0) > 3 ? "text-4xl" : "text-6xl"} />}
              </Botao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
