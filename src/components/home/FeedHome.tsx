import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CardFeed from "@/components/home/CardFeed";
import CardProduto from "@/components/CardProduto";
import { getPaginaFeed } from "@/lib/home-queries";
import { getInteracoes } from "@/lib/interacoes-queries";
import type { Interacao } from "@/lib/interacoes";
import { supabase } from "@/lib/supabase";
import { agruparFeed, type CursorFeed, type ItemFeed } from "@/lib/home";

interface Props {
  itensIniciais: ItemFeed[];
  cursorInicial: CursorFeed | null;
  fixadosIniciais: string[];
  campusId: number;
  idsServicos: number[];
  favoritos: number[];
}

// Feed em estilo blog: uma coluna só (max-w-6xl) e mais conteúdo (20 itens por vez) aparece conforme o aluno rola.
// Os serviços (produtos) que aparecem em sequência ficam juntos numa grade dentro do feed.
// As próximas páginas vêm do navegador, já com a sessão do aluno.
export default function FeedHome({
  itensIniciais,
  cursorInicial,
  fixadosIniciais,
  campusId,
  idsServicos,
  favoritos,
}: Props) {
  const [itens, setItens] = useState(itensIniciais);
  const [cursor, setCursor] = useState(cursorInicial);
  const [fixados, setFixados] = useState(() => new Set(fixadosIniciais));
  const [erro, setErro] = useState(false);
  const carregando = useRef(false);
  const [mostrandoCarga, setMostrandoCarga] = useState(false);
  const sentinela = useRef<HTMLDivElement>(null);
  const [interacoes, setInteracoes] = useState<Record<string, Interacao>>({});
  const jaPedidos = useRef(new Set<string>());

  const carregarMais = useCallback(async () => {
    if (!cursor || carregando.current) return;
    carregando.current = true;
    setMostrandoCarga(true);
    setErro(false);
    try {
      const pagina = await getPaginaFeed(supabase, campusId, {
        agora: new Date(),
        cursor,
        excluir: [...fixados],
        idsServicos,
      });
      setItens((atuais) => {
        const ja = new Set(atuais.map((i) => i.chave));
        return [...atuais, ...pagina.itens.filter((i) => !ja.has(i.chave))];
      });
      setCursor(pagina.cursor);
      setFixados((atuais) => new Set([...atuais, ...pagina.fixados]));
    } catch {
      setErro(true);
    } finally {
      carregando.current = false;
      setMostrandoCarga(false);
    }
  }, [cursor, fixados, campusId, idsServicos]);

  // Quando o fim do feed chega perto da tela, busca a próxima página.
  // Com erro, para de tentar sozinho (o aluno usa o botão), para não ficar num laço.
  useEffect(() => {
    const el = sentinela.current;
    if (!el || !cursor || erro) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas[0]?.isIntersecting) void carregarMais();
      },
      { rootMargin: "400px 0px" }
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [cursor, erro, carregarMais]);

  // Contagens de curtidas e comentários dos eventos e vagas que ainda não foram pedidas (uma chamada por página).
  // Se o banco não responder, o feed segue normal, só sem os botões.
  useEffect(() => {
    const novos = itens
      .map((i) => (i.tipo === "evento" ? i.evento.id : i.tipo === "vaga" ? i.vaga.id : null))
      .filter((id): id is string => id !== null && !jaPedidos.current.has(id));
    if (novos.length === 0) return;
    novos.forEach((id) => jaPedidos.current.add(id));
    void getInteracoes(supabase, novos).then((mapa) => {
      setInteracoes((atuais) => ({ ...atuais, ...mapa }));
    });
  }, [itens]);

  const blocos = useMemo(() => agruparFeed(itens), [itens]);

  if (itens.length === 0) return null;

  return (
    <section aria-label="Novidades do campus" className="py-6">
      <div className="max-w-6xl mx-auto px-4">
        <h2 className="text-petroleo text-lg sm:text-xl font-bold tracking-tight">Novidades do campus</h2>
        <p className="text-tinta-suave text-sm mt-0.5">
          Eventos, vagas, novas ligas e serviços, do mais recente ao mais antigo.
        </p>

        <ol className="mt-4 flex flex-col gap-5">
          {blocos.map((bloco) =>
            bloco.tipo === "grade" ? (
              <li key={bloco.chave}>
                <h3 className="text-petroleo text-base font-bold tracking-tight">Serviços de alunos</h3>
                <ul className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {bloco.servicos.map((s) => (
                    <li key={s.chave} className="flex">
                      <CardProduto produto={s.servico} largura="fluida" favoritado={favoritos.includes(s.servico.id)} />
                    </li>
                  ))}
                </ul>
              </li>
            ) : (
              <li key={bloco.chave} className="flex">
                <CardFeed
                  item={bloco.item}
                  fixado={fixados.has(bloco.item.chave)}
                  interacoes={interacoes}
                />
              </li>
            )
          )}
        </ol>

        <div ref={sentinela} aria-hidden="true" className="h-px" />

        <div className="mt-6 text-center" aria-live="polite">
          {mostrandoCarga && <p className="text-tinta-suave text-sm">Carregando mais novidades...</p>}
          {erro && (
            <div role="alert" className="flex flex-col items-center gap-3">
              <p className="text-perigo text-sm">Não deu para carregar agora.</p>
              <button
                type="button"
                onClick={() => void carregarMais()}
                className="bg-superficie text-petroleo border border-borda-controle hover:border-petroleo rounded-controle transition px-5 py-2.5 min-h-[44px] text-sm font-semibold focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
              >
                Tentar de novo
              </button>
            </div>
          )}
          {!cursor && !erro && <p className="text-tinta-sutil text-sm">Isso é tudo por enquanto.</p>}
        </div>
      </div>
    </section>
  );
}
