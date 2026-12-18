import type { GetServerSideProps } from "next";
import CardEntidade from "@/components/home/CardEntidade";
import PaginaArea, { GradeArea, VazioArea } from "@/components/home/PaginaArea";
import { contextoArea } from "@/lib/area-pagina";
import type { EntidadeResumo } from "@/lib/home";
import { getEntidades } from "@/lib/home-queries";

interface Props {
  entidades: EntidadeResumo[];
}

export const getServerSideProps: GetServerSideProps<Props> = async (ctx) => {
  const contexto = await contextoArea(ctx, "/ligas");
  if ("redirect" in contexto) return contexto;
  const entidades = await getEntidades(contexto.supabase, contexto.campusId, ["liga", "nucleo"], 60);
  return { props: { entidades } };
};

export default function LigasPage({ entidades }: Props) {
  return (
    <PaginaArea titulo="Ligas e Núcleos" descricao="Grupos acadêmicos do seu campus.">
      {entidades.length === 0 ? (
        <VazioArea texto="Nenhuma liga ou núcleo cadastrado ainda." />
      ) : (
        <GradeArea>
          {entidades.map((e) => (
            <li key={e.id} className="flex">
              <CardEntidade entidade={e} largura="fluida" />
            </li>
          ))}
        </GradeArea>
      )}
    </PaginaArea>
  );
}
