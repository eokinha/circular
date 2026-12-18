import type { GetServerSideProps } from "next";
import CardProduto from "@/components/CardProduto";
import PaginaArea, { GradeArea, VazioArea } from "@/components/home/PaginaArea";
import { contextoArea } from "@/lib/area-pagina";
import type { ServicoResumo } from "@/lib/home";
import { getIdsServicos, getServicos } from "@/lib/home-queries";
import { getMeusFavoritosIds } from "@/lib/queries";

interface Props {
  servicos: ServicoResumo[];
  favoritos: number[];
}

// Serviços = anúncios de alunos nas categorias "Serviços" (sem tabela própria)
export const getServerSideProps: GetServerSideProps<Props> = async (ctx) => {
  const contexto = await contextoArea(ctx, "/servicos");
  if ("redirect" in contexto) return contexto;
  const { supabase, campusId } = contexto;
  const ids = await getIdsServicos(supabase);
  const [servicos, favoritos] = await Promise.all([
    getServicos(supabase, campusId, ids, 60),
    getMeusFavoritosIds(supabase).catch(() => []),
  ]);
  return { props: { servicos, favoritos } };
};

export default function ServicosPage({ servicos, favoritos }: Props) {
  return (
    <PaginaArea titulo="Serviços" descricao="Aulas, revisão de textos, design e outros serviços de alunos do seu campus.">
      {servicos.length === 0 ? (
        <VazioArea texto="Nenhum serviço anunciado por enquanto." />
      ) : (
        <GradeArea>
          {servicos.map((s) => (
            <li key={s.id} className="flex">
              <CardProduto produto={s} largura="fluida" favoritado={favoritos.includes(s.id)} />
            </li>
          ))}
        </GradeArea>
      )}
    </PaginaArea>
  );
}
