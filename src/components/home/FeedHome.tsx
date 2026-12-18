import { useState } from "react";
import CardFeed from "@/components/home/CardFeed";
import { getPaginaFeed } from "@/lib/home-queries";
import { supabase } from "@/lib/supabase";
import type { CursorFeed, ItemFeed } from "@/lib/home";

interface Props {
  itensIniciais: ItemFeed[];
  cursorInicial: CursorFeed | null;
  fixadosIniciais: string[];
  campusId: number;
  idsServicos: number[];
  favoritos: number[];
}

// Feed misturado: 20 itens por vez; as próximas páginas vêm do navegador, já com a sessão do aluno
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
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);

  if (itens.length === 0) return null;

  async function verMais() {
    if (!cursor || carregando) return;
    setCarregando(true);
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
      setCarregando(false);
    }
  }

  return (
    <section aria-label="Novidades do campus" className="py-4">
      <div className="max-w-6xl mx-auto px-4">
        <h2 className="text-petroleo text-lg sm:text-xl font-bold tracking-tight">Novidades do campus</h2>
        <p className="text-tinta-suave text-sm mt-0.5">Eventos, vagas, novas ligas e serviços, do mais recente ao mais antigo.</p>
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {itens.map((item) => (
            <li key={item.chave} className="flex">
              <CardFeed
                item={item}
                fixado={fixados.has(item.chave)}
                favoritado={item.tipo === "servico" && favoritos.includes(item.servico.id)}
              />
            </li>
          ))}
        </ul>

        {erro && (
          <p role="alert" className="text-perigo text-sm text-center mt-4">
            Não deu para carregar agora. Tente de novo.
          </p>
        )}
        {cursor && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={verMais}
              disabled={carregando}
              className="bg-superficie text-petroleo border border-borda-controle hover:border-petroleo rounded-controle transition px-5 py-2.5 min-h-[44px] text-sm font-semibold disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
            >
              {carregando ? "Carregando..." : "Ver mais"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
