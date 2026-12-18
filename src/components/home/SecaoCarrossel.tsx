import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { LIMITE_CARROSSEL, blocoVisivel, limitarCarrossel } from "@/lib/home";

interface Props {
  titulo: string;
  verTodosHref: string;
  descricao?: string;
  itens: ReactNode[]; // cada item já vem com a sua `key`
}

// Só mostra as setas quando os cards provavelmente passam da largura do conteúdo
const ITENS_PARA_SETAS = 4;

// Carrossel de uma seção: no máximo 10 itens, "Ver todos" no cabeçalho e some quando não há nada.
// A rolagem fica dentro da largura do conteúdo (max-w-6xl): o carrossel nunca passa da largura da página.
export default function SecaoCarrossel({ titulo, verTodosHref, descricao, itens }: Props) {
  const faixa = useRef<HTMLUListElement>(null);
  if (!blocoVisivel(itens)) return null;
  const visiveis = limitarCarrossel(itens, LIMITE_CARROSSEL);

  const rolar = (direcao: "esq" | "dir") => {
    const el = faixa.current;
    if (!el) return;
    el.scrollBy({ left: (direcao === "dir" ? 1 : -1) * Math.round(el.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <section aria-label={titulo} className="py-4">
      <div className="max-w-6xl mx-auto px-4 flex items-baseline justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h2 className="text-petroleo text-lg sm:text-xl font-bold tracking-tight">{titulo}</h2>
          {descricao && <p className="text-tinta-suave text-sm mt-0.5">{descricao}</p>}
        </div>
        <Link
          href={verTodosHref}
          className="text-petroleo text-sm font-semibold hover:underline shrink-0 min-h-[44px] inline-flex items-center focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
        >
          Ver todos
        </Link>
      </div>

      {/* min-w-0 e overflow no próprio <ul>: a faixa rola por dentro e a página não ganha rolagem lateral */}
      <div className="max-w-6xl mx-auto px-4 relative min-w-0">
        {visiveis.length > ITENS_PARA_SETAS && (
          <>
            <button
              type="button"
              onClick={() => rolar("esq")}
              aria-label={`Rolar ${titulo} para a esquerda`}
              className="hidden md:flex absolute left-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-pill bg-superficie shadow-flutuante border border-borda items-center justify-center text-petroleo z-10 focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
            >
              <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => rolar("dir")}
              aria-label={`Rolar ${titulo} para a direita`}
              className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-pill bg-superficie shadow-flutuante border border-borda items-center justify-center text-petroleo z-10 focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
            >
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </>
        )}
        <ul
          ref={faixa}
          className="flex gap-4 w-full overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth pb-2"
        >
          {visiveis.map((item, i) => (
            <li key={i} className="flex shrink-0">
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
