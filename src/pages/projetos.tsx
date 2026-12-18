import type { GetServerSideProps } from "next";
import CardEntidade from "@/components/home/CardEntidade";
import CardVaga from "@/components/home/CardVaga";
import PaginaArea, { GradeArea, VazioArea } from "@/components/home/PaginaArea";
import { contextoArea } from "@/lib/area-pagina";
import type { EntidadeResumo, VagaResumo } from "@/lib/home";
import { getEntidades, getVagasAbertas } from "@/lib/home-queries";

interface Props {
  projetos: EntidadeResumo[];
  vagas: VagaResumo[];
}

export const getServerSideProps: GetServerSideProps<Props> = async (ctx) => {
  const contexto = await contextoArea(ctx, "/projetos");
  if ("redirect" in contexto) return contexto;
  const { supabase, campusId } = contexto;
  const [projetos, vagas] = await Promise.all([
    getEntidades(supabase, campusId, ["projeto"], 60),
    getVagasAbertas(supabase, campusId, new Date(), 60),
  ]);
  return { props: { projetos, vagas } };
};

export default function ProjetosPage({ projetos, vagas }: Props) {
  return (
    <PaginaArea titulo="Projetos" descricao="Projetos do seu campus e as vagas abertas neles.">
      {projetos.length === 0 && vagas.length === 0 ? (
        <VazioArea texto="Nenhum projeto cadastrado ainda." />
      ) : (
        <div className="flex flex-col gap-8">
          {vagas.length > 0 && (
            <section aria-label="Vagas abertas">
              <h2 className="text-petroleo text-lg font-bold mb-3">Vagas abertas</h2>
              <GradeArea>
                {vagas.map((v) => (
                  <li key={v.id} className="flex">
                    <CardVaga vaga={v} largura="fluida" />
                  </li>
                ))}
              </GradeArea>
            </section>
          )}
          {projetos.length > 0 && (
            <section aria-label="Todos os projetos">
              <h2 className="text-petroleo text-lg font-bold mb-3">Todos os projetos</h2>
              <GradeArea>
                {projetos.map((p) => (
                  <li key={p.id} className="flex">
                    <CardEntidade entidade={p} largura="fluida" />
                  </li>
                ))}
              </GradeArea>
            </section>
          )}
        </div>
      )}
    </PaginaArea>
  );
}
