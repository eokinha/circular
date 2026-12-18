// Etiqueta de dado de teste ("Fictício") ou provisório ("Temporário")
export default function Selo({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <span className="rounded-pill text-xs font-semibold px-2.5 py-1 bg-acao-50 text-acao-hover inline-flex">{texto}</span>
  );
}
