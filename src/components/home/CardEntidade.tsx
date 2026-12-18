import { rotuloMarca, rotuloTipoEntidade, type EntidadeResumo } from "@/lib/home";
import Selo from "@/components/home/Selo";

interface Props {
  entidade: EntidadeResumo;
  largura?: "fixa" | "fluida";
}

// Ainda não existe página própria de liga/núcleo/projeto (vem na Fase 1): por isso o card não é link
export default function CardEntidade({ entidade, largura = "fixa" }: Props) {
  const complemento = entidade.curso_ou_area ?? entidade.area_academica ?? entidade.categoria_projeto;
  const marca = rotuloMarca(entidade, entidade.nome);
  return (
    <article
      className={`${largura === "fluida" ? "w-full" : "w-64 shrink-0 snap-start"} bg-superficie border border-borda rounded-card p-4 flex flex-col gap-2`}
    >
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-pill bg-petroleo-50 shrink-0 overflow-hidden flex items-center justify-center text-petroleo font-bold">
          {entidade.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entidade.avatar_url} alt="" className="w-full h-full object-cover" />
          ) : (
            entidade.nome.charAt(0).toUpperCase()
          )}
        </span>
        <div className="min-w-0">
          <h3 className="text-tinta font-semibold text-sm leading-snug line-clamp-2">{entidade.nome}</h3>
          <p className="text-tinta-suave text-xs">
            {rotuloTipoEntidade(entidade.tipo)}
            {complemento ? ` · ${complemento}` : ""}
          </p>
        </div>
      </div>
      {entidade.descricao && <p className="text-tinta-suave text-sm leading-snug line-clamp-3">{entidade.descricao}</p>}
      {marca && (
        <div className="mt-auto pt-1">
          <Selo texto={marca} />
        </div>
      )}
    </article>
  );
}
