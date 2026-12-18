import Link from "next/link";
import { CalendarDays, Lightbulb, ShoppingBag, Users, Wrench, type LucideIcon } from "lucide-react";
import { ATALHOS, type AreaHome } from "@/lib/home";

const ICONES: Record<AreaHome, LucideIcon> = {
  eventos: CalendarDays,
  ligas: Users,
  projetos: Lightbulb,
  servicos: Wrench,
  mercado: ShoppingBag,
};

// Topo da home: cinco atalhos, sempre na mesma ordem
export default function AtalhosAreas() {
  return (
    <nav aria-label="Áreas do Mundinho" className="max-w-6xl mx-auto px-4 pt-6 pb-2">
      <ul className="grid grid-cols-5 gap-2 sm:gap-3">
        {ATALHOS.map(({ area, rotulo, href }) => {
          const Icone = ICONES[area];
          return (
            <li key={area}>
              <Link
                href={href}
                className="h-full min-h-[44px] bg-superficie border border-borda rounded-card hover:border-petroleo hover:shadow-hover transition px-1.5 py-3 flex flex-col items-center justify-start gap-1.5 text-center focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
              >
                <span className="w-10 h-10 rounded-pill bg-petroleo-50 text-petroleo flex items-center justify-center">
                  <Icone size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="text-tinta text-xs sm:text-sm font-semibold leading-tight">{rotulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
