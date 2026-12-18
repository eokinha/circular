import CardProduto from "@/components/CardProduto";
import CardEntidade from "@/components/home/CardEntidade";
import CardEvento from "@/components/home/CardEvento";
import CardVaga from "@/components/home/CardVaga";
import type { ItemFeed } from "@/lib/home";

interface Props {
  item: ItemFeed;
  fixado?: boolean;
  favoritado?: boolean;
}

// Um item do feed misturado (evento, vaga, nova liga/núcleo ou serviço), sempre na largura da coluna (a mesma dos carrosséis)
export default function CardFeed({ item, fixado = false, favoritado = false }: Props) {
  switch (item.tipo) {
    case "evento":
      return <CardEvento evento={item.evento} largura="fluida" destaque={fixado} />;
    case "vaga":
      return <CardVaga vaga={item.vaga} largura="fluida" />;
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
