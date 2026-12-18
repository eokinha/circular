import { useId, useRef, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import ComentariosPublicacao from "@/components/home/ComentariosPublicacao";
import { supabase } from "@/lib/supabase";
import {
  ajustarComentarios,
  aplicarCurtida,
  mensagemErroInteracao,
  rotuloComentarios,
  rotuloCurtidas,
  type Interacao,
} from "@/lib/interacoes";
import { curtirPublicacao } from "@/lib/interacoes-queries";

interface Props {
  publicacaoId: string;
  inicial: Interacao;
}

const BOTAO =
  "inline-flex items-center gap-1.5 rounded-controle px-3 min-h-[44px] text-sm font-semibold transition hover:bg-petroleo-50 focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2";

// Curtir e comentar numa publicação do feed. A curtida muda na hora na tela e volta atrás se o servidor recusar.
export default function BarraInteracao({ publicacaoId, inicial }: Props) {
  const [interacao, setInteracao] = useState(inicial);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const curtindo = useRef(false);
  const idPainel = useId();

  async function alternarCurtida() {
    if (curtindo.current) return;
    curtindo.current = true;
    setErro(null);
    const anterior = interacao;
    const curtir = !anterior.curti;
    setInteracao(aplicarCurtida(anterior, curtir));
    try {
      await curtirPublicacao(supabase, publicacaoId, curtir);
    } catch (e) {
      setInteracao(anterior);
      setErro(mensagemErroInteracao(e as { code?: string; message?: string }));
    } finally {
      curtindo.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1 -ml-3">
        <button
          type="button"
          aria-pressed={interacao.curti}
          onClick={() => void alternarCurtida()}
          className={`${BOTAO} ${interacao.curti ? "text-petroleo" : "text-tinta-suave"}`}
        >
          <Heart size={18} strokeWidth={1.75} fill={interacao.curti ? "currentColor" : "none"} aria-hidden="true" />
          <span>{interacao.curti ? "Curtido" : "Curtir"}</span>
          <span aria-hidden="true">{interacao.curtidas}</span>
          <span className="sr-only">{rotuloCurtidas(interacao.curtidas)}</span>
        </button>
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={aberto ? idPainel : undefined}
          onClick={() => setAberto((v) => !v)}
          className={`${BOTAO} ${aberto ? "text-petroleo" : "text-tinta-suave"}`}
        >
          <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Comentar</span>
          <span aria-hidden="true">{interacao.comentarios}</span>
          <span className="sr-only">{rotuloComentarios(interacao.comentarios)}</span>
        </button>
      </div>
      {erro && (
        <p role="alert" className="text-perigo text-sm">
          {erro}
        </p>
      )}
      {aberto && (
        <ComentariosPublicacao
          publicacaoId={publicacaoId}
          idPainel={idPainel}
          onMudouTotal={(delta) => setInteracao((atual) => ajustarComentarios(atual, delta))}
        />
      )}
    </div>
  );
}
