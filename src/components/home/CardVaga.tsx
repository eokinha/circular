import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import { rotuloMarca, rotuloRemuneracao, type VagaResumo } from "@/lib/home";
import Selo from "@/components/home/Selo";

interface Props {
  vaga: VagaResumo;
  largura?: "fixa" | "fluida";
  rodape?: ReactNode; // curtir e comentar (só no feed)
}

export default function CardVaga({ vaga, largura = "fixa", rodape }: Props) {
  const marca = rotuloMarca(vaga, vaga.titulo);
  const remuneracao = rotuloRemuneracao(vaga.remunerada);
  return (
    <article
      className={`${largura === "fluida" ? "w-full" : "w-64 shrink-0 snap-start"} bg-superficie border border-borda rounded-card p-4 flex flex-col gap-2`}
    >
      <p className="text-tinta-suave text-xs font-semibold uppercase tracking-wide">Vaga em projeto</p>
      <h3 className="text-tinta font-semibold text-base leading-snug line-clamp-2">{vaga.titulo}</h3>
      <p className="text-tinta-suave text-xs">
        {vaga.entidade_nome}
        {vaga.funcao ? ` · ${vaga.funcao}` : ""}
      </p>
      {vaga.carga_horaria_semanal !== null && (
        <p className="text-tinta-suave text-sm inline-flex items-center gap-1.5">
          <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
          {vaga.carga_horaria_semanal}h por semana
        </p>
      )}
      <div className="mt-auto pt-1 flex flex-wrap gap-1.5">
        {remuneracao && (
          <span className="rounded-pill text-xs font-semibold px-2.5 py-1 bg-petroleo-50 text-petroleo inline-flex">
            {remuneracao}
          </span>
        )}
        <Selo texto={marca} />
      </div>
      {rodape && <div className="mt-1 pt-2 border-t border-borda">{rodape}</div>}
    </article>
  );
}
