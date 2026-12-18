import type { OpcaoArea } from "@/lib/home";

interface Props {
  opcoes: OpcaoArea[];
  selecionada: string | null; // null = todas
  totalGeral: number;
  onSelecionar: (chave: string | null) => void;
}

const BASE =
  "rounded-pill border px-4 min-h-[44px] text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2";
const ATIVO = "bg-petroleo text-white border-petroleo";
const INATIVO = "bg-superficie text-petroleo border-borda-controle hover:border-petroleo";

// Filtro por área de atuação: botões "Todas" + uma por área existente. Quem usa leitor de tela ouve qual está ativa.
export default function FiltroArea({ opcoes, selecionada, totalGeral, onSelecionar }: Props) {
  return (
    <div role="group" aria-label="Filtrar por área de atuação" className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={selecionada === null}
        onClick={() => onSelecionar(null)}
        className={`${BASE} ${selecionada === null ? ATIVO : INATIVO}`}
      >
        Todas ({totalGeral})
      </button>
      {opcoes.map((o) => (
        <button
          key={o.chave}
          type="button"
          aria-pressed={selecionada === o.chave}
          onClick={() => onSelecionar(selecionada === o.chave ? null : o.chave)}
          className={`${BASE} ${selecionada === o.chave ? ATIVO : INATIVO}`}
        >
          {o.rotulo} ({o.total})
        </button>
      ))}
    </div>
  );
}
