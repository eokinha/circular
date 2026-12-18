import Link from "next/link";
import { CalendarDays, Lightbulb, Users, Wrench } from "lucide-react";

// Única coisa que o visitante vê: mote, convite para entrar com e-mail institucional e nenhum dado do campus
export default function EntradaVisitante() {
  return (
    <section className="max-w-2xl mx-auto px-4 py-14 sm:py-20 text-center">
      <h1 className="text-petroleo text-3xl sm:text-4xl font-extrabold tracking-tight">
        Mundinho: seu lugar no campus
      </h1>
      <p className="text-tinta-suave text-base sm:text-lg mt-4 leading-relaxed">
        Eventos, ligas, projetos e serviços de quem estuda com você. Entre com o e-mail da sua faculdade.
      </p>

      <ul className="mt-6 flex flex-wrap justify-center gap-2" aria-label="O que você encontra">
        {[
          { Icone: CalendarDays, texto: "Eventos" },
          { Icone: Users, texto: "Ligas e Núcleos" },
          { Icone: Lightbulb, texto: "Projetos" },
          { Icone: Wrench, texto: "Serviços" },
        ].map(({ Icone, texto }) => (
          <li
            key={texto}
            className="rounded-pill bg-petroleo-50 text-petroleo text-sm font-semibold px-3 py-1.5 inline-flex items-center gap-1.5"
          >
            <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
            {texto}
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href="/login"
          className="w-full sm:w-auto bg-acao text-white rounded-controle hover:bg-acao-hover transition px-6 py-2.5 min-h-[44px] inline-flex items-center justify-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
        >
          Entrar com e-mail da faculdade
        </Link>
        <Link
          href="/cadastro"
          className="w-full sm:w-auto bg-superficie text-petroleo border border-borda-controle hover:border-petroleo rounded-controle transition px-6 py-2.5 min-h-[44px] inline-flex items-center justify-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
        >
          Criar conta
        </Link>
      </div>
      <p className="text-tinta-sutil text-xs mt-4">Só para alunos com e-mail institucional.</p>
    </section>
  );
}
