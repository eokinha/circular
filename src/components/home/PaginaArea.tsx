import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

interface Props {
  titulo: string;
  descricao?: string;
  children: ReactNode;
}

export default function PaginaArea({ titulo, descricao, children }: Props) {
  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <Link
        href="/"
        className="text-petroleo text-sm font-semibold hover:underline min-h-[44px] inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
      >
        <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        Início
      </Link>
      <h1 className="text-petroleo text-2xl sm:text-3xl font-bold tracking-tight">{titulo}</h1>
      {descricao && <p className="text-tinta-suave text-sm mt-1">{descricao}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function VazioArea({ texto }: { texto: string }) {
  return (
    <div className="bg-superficie border border-borda rounded-card p-6 text-center">
      <p className="text-tinta font-semibold">{texto}</p>
      <p className="text-tinta-suave text-sm mt-1">Volte em breve: as novidades do seu campus aparecem aqui.</p>
    </div>
  );
}

export function GradeArea({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{children}</ul>;
}
