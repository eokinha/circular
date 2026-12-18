interface Props {
  cor?: "petroleo" | "branco";
  className?: string;
}

// A marca é só o nome em texto (Plus Jakarta Sans, carregada pelo next/font): sem símbolo nem imagem
export default function Logo({ cor = "petroleo", className = "" }: Props) {
  const corClasse = cor === "branco" ? "text-white" : "text-petroleo";

  return <span className={`text-xl sm:text-2xl font-extrabold tracking-tight ${corClasse} ${className}`}>Mundinho</span>;
}
