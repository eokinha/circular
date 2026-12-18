import type { GetServerSideProps } from "next";
import Link from "next/link";
import AtalhosAreas from "@/components/home/AtalhosAreas";
import EntradaVisitante from "@/components/home/EntradaVisitante";
import FeedHome from "@/components/home/FeedHome";
import { liberarCacheVisitante } from "@/lib/cache";
import { createServerClient } from "@/lib/supabase";
import { getMeusFavoritosIds, getResumoUsuarioNavbar } from "@/lib/queries";
import { blocoVisivel, type CursorFeed, type ItemFeed } from "@/lib/home";
import { getIdsServicos, getPaginaFeed } from "@/lib/home-queries";

interface Props {
  logado: boolean;
  campusId: number | null;
  feed: ItemFeed[];
  cursorFeed: CursorFeed | null;
  fixadosFeed: string[];
  idsServicos: number[];
  favoritos: number[];
}

const PROPS_VISITANTE: Props = {
  logado: false,
  campusId: null,
  feed: [],
  cursorFeed: null,
  fixadosFeed: [],
  idsServicos: [],
  favoritos: [],
};

export const getServerSideProps: GetServerSideProps<Props> = async (ctx) => {
  const supabase = createServerClient(ctx);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Visitante vê só a tela de entrada: nenhum dado do campus é buscado
  if (!user) {
    // HTML de visitante é igual para todos: sem no-store (libera o "voltar" instantâneo)
    liberarCacheVisitante(ctx);
    return { props: PROPS_VISITANTE };
  }

  const resumo = await getResumoUsuarioNavbar(supabase).catch(() => null);
  const campusId = resumo?.instituicoes_id ?? null;
  if (campusId === null) return { props: { ...PROPS_VISITANTE, logado: true } };

  const agora = new Date();
  const [idsServicos, favoritos] = await Promise.all([
    getIdsServicos(supabase),
    getMeusFavoritosIds(supabase).catch(() => []),
  ]);

  const pagina = await getPaginaFeed(supabase, campusId, { agora, idsServicos });

  return {
    props: {
      logado: true,
      campusId,
      feed: pagina.itens,
      cursorFeed: pagina.cursor,
      fixadosFeed: pagina.fixados,
      idsServicos,
      favoritos,
    },
  };
};

export default function Home(props: Props) {
  if (!props.logado) return <EntradaVisitante />;

  const { feed, favoritos } = props;
  const semNovidades = !blocoVisivel(feed);

  // Atalhos para as áreas (cada uma tem a sua página) e, logo abaixo, o feed de novidades
  return (
    <>
      <AtalhosAreas />

      {props.campusId !== null && (
        <FeedHome
          itensIniciais={feed}
          cursorInicial={props.cursorFeed}
          fixadosIniciais={props.fixadosFeed}
          campusId={props.campusId}
          idsServicos={props.idsServicos}
          favoritos={favoritos}
        />
      )}

      {semNovidades && (
        <section className="max-w-6xl mx-auto px-4 py-10 text-center">
          <div className="bg-superficie border border-borda rounded-card p-6">
            <p className="text-tinta font-semibold">Ainda não há novidades no seu campus.</p>
            <p className="text-tinta-suave text-sm mt-1">Enquanto isso, veja o que os colegas estão anunciando.</p>
            <Link
              href="/listagem"
              className="mt-4 bg-acao text-white rounded-controle hover:bg-acao-hover transition px-5 py-2.5 min-h-[44px] inline-flex items-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
            >
              Ver o Mercado
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
