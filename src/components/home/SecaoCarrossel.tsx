import Link from "next/link";
import type { ReactNode } from "react";
import { LIMITE_CARROSSEL, blocoVisivel, limitarCarrossel } from "@/lib/home";

interface Props {
  titulo: string;
  verTodosHref: string;
  descricao?: string;
  itens: ReactNode[]; // cada item já vem com a sua `key`
}

// Carrossel de uma seção: no máximo 10 itens, "Ver todos" no fim, e some quando não há nada
export default function SecaoCarrossel({ titulo, verTodosHref, descricao, itens }: Props) {
  if (!blocoVisivel(itens)) return null;
  const visiveis = limitarCarrossel(itens, LIMITE_CARROSSEL);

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
      <div className="w-full overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth pb-2">
        <div className="max-w-6xl mx-auto px-4">
          <ul className="flex gap-4 w-max">
            {visiveis.map((item, i) => (
              <li key={i} className="flex">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
