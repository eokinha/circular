import type { GetServerSideProps } from "next";
import Link from "next/link";
import AtalhosAreas from "@/components/home/AtalhosAreas";
import CardEntidade from "@/components/home/CardEntidade";
import CardEvento from "@/components/home/CardEvento";
import CardVaga from "@/components/home/CardVaga";
import EntradaVisitante from "@/components/home/EntradaVisitante";
import FeedHome from "@/components/home/FeedHome";
import SecaoCarrossel from "@/components/home/SecaoCarrossel";
import CardProduto from "@/components/CardProduto";
import { liberarCacheVisitante } from "@/lib/cache";
import { createServerClient } from "@/lib/supabase";
import { getMeusFavoritosIds, getResumoUsuarioNavbar } from "@/lib/queries";
import {
  blocoVisivel,
  escolherEventosCarrossel,
  type CursorFeed,
  type EntidadeResumo,
  type EventoResumo,
  type ItemFeed,
  type ServicoResumo,
  type VagaResumo,
} from "@/lib/home";
import {
  getEntidades,
  getEventosProximos,
  getIdsServicos,
  getPaginaFeed,
  getServicos,
  getVagasAbertas,
} from "@/lib/home-queries";

interface Props {
  logado: boolean;
  campusId: number | null;
  ligas: EntidadeResumo[];
  tituloEventos: string;
  eventos: EventoResumo[];
  vagas: VagaResumo[];
  servicos: ServicoResumo[];
  feed: ItemFeed[];
  cursorFeed: CursorFeed | null;
  fixadosFeed: string[];
  idsServicos: number[];
  favoritos: number[];
}

const PROPS_VISITANTE: Props = {
  logado: false,
  campusId: null,
  ligas: [],
  tituloEventos: "Eventos da semana",
  eventos: [],
  vagas: [],
  servicos: [],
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

  const [ligas, eventosBrutos, vagas, servicos, pagina] = await Promise.all([
    getEntidades(supabase, campusId, ["liga", "nucleo"]),
    getEventosProximos(supabase, campusId, agora),
    getVagasAbertas(supabase, campusId, agora),
    getServicos(supabase, campusId, idsServicos),
    getPaginaFeed(supabase, campusId, { agora, idsServicos }),
  ]);
  const { titulo: tituloEventos, itens: eventos } = escolherEventosCarrossel(eventosBrutos, agora);

  return {
    props: {
      logado: true,
      campusId,
      ligas,
      tituloEventos,
      eventos,
      vagas,
      servicos,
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

  const { ligas, eventos, vagas, servicos, feed, favoritos } = props;
  const semNovidades = ![ligas, eventos, vagas, servicos, feed].some(blocoVisivel);

  return (
    <>
      <AtalhosAreas />

      <SecaoCarrossel
        titulo="Ligas e Núcleos"
        verTodosHref="/ligas"
        itens={ligas.map((e) => (
          <CardEntidade key={e.id} entidade={e} />
        ))}
      />
      <SecaoCarrossel
        titulo={props.tituloEventos}
        verTodosHref="/eventos"
        itens={eventos.map((e) => (
          <CardEvento key={e.id} evento={e} />
        ))}
      />
      <SecaoCarrossel
        titulo="Projetos com vagas"
        verTodosHref="/projetos"
        itens={vagas.map((v) => (
          <CardVaga key={v.id} vaga={v} />
        ))}
      />
      <SecaoCarrossel
        titulo="Serviços"
        verTodosHref="/servicos"
        itens={servicos.map((s) => (
          <CardProduto key={s.id} produto={s} largura="fixa" favoritado={favoritos.includes(s.id)} />
        ))}
      />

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
