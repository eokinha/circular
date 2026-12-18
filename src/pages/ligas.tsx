import { useMemo, useState } from "react";
import type { GetServerSideProps } from "next";
import CardEntidade from "@/components/home/CardEntidade";
import FiltroArea from "@/components/home/FiltroArea";
import PaginaArea, { GradeArea, VazioArea } from "@/components/home/PaginaArea";
import { contextoArea } from "@/lib/area-pagina";
import { filtrarPorArea, opcoesArea, type EntidadeResumo } from "@/lib/home";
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
  const [area, setArea] = useState<string | null>(null);
  const opcoes = useMemo(() => opcoesArea(entidades), [entidades]);
  const visiveis = useMemo(() => filtrarPorArea(entidades, area), [entidades, area]);
  // O filtro só aparece quando há mais de um grupo para escolher (senão não serviria para nada)
  const mostrarFiltro = opcoes.length > 1 || (opcoes.length === 1 && opcoes[0].total < entidades.length);

  return (
    <PaginaArea titulo="Ligas e Núcleos" descricao="Grupos acadêmicos do seu campus.">
      {entidades.length === 0 ? (
        <VazioArea texto="Nenhuma liga ou núcleo cadastrado ainda." />
      ) : (
        <>
          {mostrarFiltro && (
            <div className="mb-5">
              <FiltroArea opcoes={opcoes} selecionada={area} totalGeral={entidades.length} onSelecionar={setArea} />
            </div>
          )}
          <p className="sr-only" aria-live="polite">
            {visiveis.length} {visiveis.length === 1 ? "resultado" : "resultados"}
          </p>
          {visiveis.length === 0 ? (
            <VazioArea texto="Nenhuma liga ou núcleo nessa área." />
          ) : (
            <GradeArea>
              {visiveis.map((e) => (
                <li key={e.id} className="flex">
                  <CardEntidade entidade={e} largura="fluida" />
                </li>
              ))}
            </GradeArea>
          )}
        </>
      )}
    </PaginaArea>
  );
}
