import CardProduto from "@/components/CardProduto";
import CardEntidade from "@/components/home/CardEntidade";
import CardEvento from "@/components/home/CardEvento";
import CardVaga from "@/components/home/CardVaga";
import BarraInteracao from "@/components/home/BarraInteracao";
import type { Interacao } from "@/lib/interacoes";
import type { ItemFeed } from "@/lib/home";

interface Props {
  item: ItemFeed;
  fixado?: boolean;
  favoritado?: boolean;
  interacoes?: Record<string, Interacao>; // por id da publicação; sem entrada, o card fica sem curtir/comentar
}

// Curtir e comentar só aparecem quando o banco devolveu as contagens da publicação
function barra(publicacaoId: string, interacoes: Record<string, Interacao>) {
  const inicial = interacoes[publicacaoId];
  return inicial ? <BarraInteracao key={publicacaoId} publicacaoId={publicacaoId} inicial={inicial} /> : undefined;
}

// Um item do feed misturado (evento, vaga, nova liga/núcleo ou serviço), sempre na largura da coluna (a mesma dos carrosséis)
export default function CardFeed({ item, fixado = false, favoritado = false, interacoes = {} }: Props) {
  switch (item.tipo) {
    case "evento":
      return (
        <CardEvento evento={item.evento} largura="fluida" destaque={fixado} rodape={barra(item.evento.id, interacoes)} />
      );
    case "vaga":
      return <CardVaga vaga={item.vaga} largura="fluida" rodape={barra(item.vaga.id, interacoes)} />;
    case "entidade":
      return <CardEntidade entidade={item.entidade} largura="fluida" />;
    case "servico":
      // Foto de anúncio é quadrada: numa coluna larga ela ficaria enorme, então o card tem largura limitada
      return (
        <div className="w-full max-w-xs mx-auto">
          <CardProduto produto={item.servico} largura="fluida" favoritado={favoritado} />
        </div>
      );
  }
}
