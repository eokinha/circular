import type { GetServerSideProps } from "next";
import CardEvento from "@/components/home/CardEvento";
import PaginaArea, { GradeArea, VazioArea } from "@/components/home/PaginaArea";
import { contextoArea } from "@/lib/area-pagina";
import type { EventoResumo } from "@/lib/home";
import { getEventosProximos } from "@/lib/home-queries";

interface Props {
  eventos: EventoResumo[];
}

export const getServerSideProps: GetServerSideProps<Props> = async (ctx) => {
  const contexto = await contextoArea(ctx, "/eventos");
  if ("redirect" in contexto) return contexto;
  const eventos = await getEventosProximos(contexto.supabase, contexto.campusId, new Date(), 60);
  return { props: { eventos } };
};

export default function EventosPage({ eventos }: Props) {
  return (
    <PaginaArea titulo="Eventos" descricao="O que vai acontecer no seu campus, do mais próximo ao mais distante.">
      {eventos.length === 0 ? (
        <VazioArea texto="Nenhum evento marcado por enquanto." />
      ) : (
        <GradeArea>
          {eventos.map((e) => (
            <li key={e.id} className="flex">
              <CardEvento evento={e} largura="fluida" />
            </li>
          ))}
        </GradeArea>
      )}
    </PaginaArea>
  );
}
