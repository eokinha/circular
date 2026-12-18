import type { ReactNode } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { formatarDataEvento, rotuloMarca, type EventoResumo } from "@/lib/home";
import Selo from "@/components/home/Selo";

interface Props {
  evento: EventoResumo;
  largura?: "fixa" | "fluida";
  destaque?: boolean; // evento próximo, fixado no topo do feed
  rodape?: ReactNode; // curtir e comentar (só no feed)
}

const MODALIDADE = { presencial: "Presencial", online: "Online", hibrido: "Híbrido" } as const;

// Sem página de detalhe até a Fase 1: o card só informa
export default function CardEvento({ evento, largura = "fixa", destaque = false, rodape }: Props) {
  const marca = rotuloMarca(evento, evento.titulo);
  const onde = evento.local_texto ?? (evento.modalidade ? MODALIDADE[evento.modalidade] : null);
  return (
    <article
      className={`${largura === "fluida" ? "w-full" : "w-64 shrink-0 snap-start"} bg-superficie border rounded-card overflow-hidden flex flex-col ${largura === "fluida" ? "md:flex-row" : ""} ${destaque ? "border-petroleo" : "border-borda"}`}
    >
      {/* No feed (largura fluida) o evento ganha capa e descrição, como um post; em tela média ou maior a capa fica ao lado do texto */}
      {largura === "fluida" && evento.imagem_url && (
        <div className="aspect-[16/9] md:aspect-auto md:w-72 lg:w-96 md:shrink-0 bg-pagina overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={evento.imagem_url} alt="" loading="lazy" className="w-full h-full object-cover" />
        </div>
      )}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <p className="text-petroleo text-sm font-bold inline-flex items-center gap-1.5">
          <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
          {formatarDataEvento(evento.inicio_em)}
        </p>
        <h3 className="text-tinta font-semibold text-base leading-snug line-clamp-2">{evento.titulo}</h3>
        <p className="text-tinta-suave text-xs">por {evento.entidade_nome}</p>
        {largura === "fluida" && evento.descricao && (
          <p className="text-tinta-suave text-sm leading-relaxed line-clamp-4">{evento.descricao}</p>
        )}
        {onde && (
          <p className="text-tinta-suave text-sm inline-flex items-center gap-1.5">
            <MapPin size={14} strokeWidth={1.75} aria-hidden="true" />
            <span className="line-clamp-1">{onde}</span>
          </p>
        )}
        <div className="mt-auto pt-1 flex flex-wrap gap-1.5">
          {destaque && (
            <span className="rounded-pill text-xs font-semibold px-2.5 py-1 bg-petroleo-50 text-petroleo inline-flex">
              Em breve
            </span>
          )}
          {evento.vagas !== null && (
            <span className="rounded-pill text-xs font-semibold px-2.5 py-1 bg-petroleo-50 text-petroleo inline-flex">
              {evento.vagas} vagas
            </span>
          )}
          <Selo texto={marca} />
        </div>
        {rodape && <div className="mt-1 pt-2 border-t border-borda">{rodape}</div>}
      </div>
    </article>
  );
}
