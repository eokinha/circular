import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  COMENTARIOS_POR_PAGINA,
  LIMITE_COMENTARIO,
  MOTIVOS_DENUNCIA,
  mensagemErroInteracao,
  tempoRelativo,
  validarComentario,
  type ComentarioPublicacao,
  type MotivoDenuncia,
} from "@/lib/interacoes";
import {
  comentarPublicacao,
  denunciarComentario,
  excluirMeuComentario,
  getComentarios,
  ocultarComentario,
} from "@/lib/interacoes-queries";

interface Props {
  publicacaoId: string;
  idPainel: string;
  onMudouTotal: (delta: number) => void; // +1 comentei, -1 apaguei ou ocultei
}

const BOTAO_TEXTO =
  "text-petroleo text-xs font-semibold hover:underline min-h-[44px] px-2 inline-flex items-center focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2";

// Lista de comentários de uma publicação, dentro do próprio card: carrega 20 por vez, comenta, apaga, denuncia e (moderador) oculta
export default function ComentariosPublicacao({ publicacaoId, idPainel, onMudouTotal }: Props) {
  const [itens, setItens] = useState<ComentarioPublicacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [temMais, setTemMais] = useState(false);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [denunciando, setDenunciando] = useState<number | null>(null);
  const [motivo, setMotivo] = useState<MotivoDenuncia>("ofensivo");
  const [agora] = useState(() => new Date());
  const iniciou = useRef(false);

  // buscar() só muda estado depois de esperar o servidor (serve para a carga inicial, dentro do efeito)
  const buscar = useCallback(
    async (antesDe: number | null) => {
      try {
        const pagina = await getComentarios(supabase, publicacaoId, antesDe);
        setItens((atuais) => {
          if (antesDe === null) return pagina;
          const ja = new Set(atuais.map((c) => c.id));
          return [...atuais, ...pagina.filter((c) => !ja.has(c.id))];
        });
        setTemMais(pagina.length >= COMENTARIOS_POR_PAGINA);
      } catch (e) {
        setErroLista(mensagemErroInteracao(e as { code?: string; message?: string }));
      } finally {
        setCarregando(false);
      }
    },
    [publicacaoId]
  );

  // carregar() é para os cliques: mostra "Carregando" e limpa o erro antes de buscar
  const carregar = useCallback(
    async (antesDe: number | null) => {
      setCarregando(true);
      setErroLista(null);
      await buscar(antesDe);
    },
    [buscar]
  );

  useEffect(() => {
    if (iniciou.current) return;
    iniciou.current = true;
    void buscar(null); // começa com carregando = true
  }, [buscar]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const valido = validarComentario(texto);
    if (!valido.ok) {
      setErroEnvio(valido.erro);
      return;
    }
    setEnviando(true);
    setErroEnvio(null);
    setAviso(null);
    try {
      await comentarPublicacao(supabase, publicacaoId, valido.texto);
      setTexto("");
      onMudouTotal(1);
      await carregar(null);
    } catch (err) {
      setErroEnvio(mensagemErroInteracao(err as { code?: string; message?: string }));
    } finally {
      setEnviando(false);
    }
  }

  async function agir(acao: () => Promise<void>, aoDarCerto: () => void) {
    setAviso(null);
    try {
      await acao();
      aoDarCerto();
    } catch (err) {
      setAviso(mensagemErroInteracao(err as { code?: string; message?: string }));
    }
  }

  const apagar = (c: ComentarioPublicacao) => {
    if (!window.confirm("Apagar o seu comentário?")) return;
    void agir(
      () => excluirMeuComentario(supabase, c.id),
      () => {
        setItens((atuais) => atuais.filter((x) => x.id !== c.id));
        onMudouTotal(-1);
      }
    );
  };

  const ocultar = (c: ComentarioPublicacao) => {
    if (!window.confirm("Ocultar este comentário para todos?")) return;
    void agir(
      () => ocultarComentario(supabase, c.id),
      () => {
        setItens((atuais) => atuais.filter((x) => x.id !== c.id));
        onMudouTotal(-1);
      }
    );
  };

  const confirmarDenuncia = (c: ComentarioPublicacao) =>
    void agir(
      () => denunciarComentario(supabase, c.id, motivo),
      () => {
        setDenunciando(null);
        setAviso("Denúncia enviada. Obrigado por avisar.");
      }
    );

  return (
    <div id={idPainel} className="flex flex-col gap-3">
      <form onSubmit={enviar} className="flex flex-col gap-2">
        <label htmlFor={`${idPainel}-texto`} className="sr-only">
          Escreva um comentário
        </label>
        <textarea
          id={`${idPainel}-texto`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={2}
          maxLength={LIMITE_COMENTARIO + 50}
          placeholder="Escreva um comentário (sem links)"
          aria-describedby={`${idPainel}-contador`}
          className="w-full bg-superficie border border-borda-controle rounded-controle px-3 py-2 text-sm text-tinta placeholder:text-tinta-sutil focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
        />
        <div className="flex items-center justify-between gap-3">
          <span
            id={`${idPainel}-contador`}
            className={`text-xs ${texto.trim().length > LIMITE_COMENTARIO ? "text-perigo" : "text-tinta-sutil"}`}
          >
            {texto.trim().length}/{LIMITE_COMENTARIO}
          </span>
          <button
            type="submit"
            disabled={enviando || texto.trim().length === 0}
            className="bg-petroleo text-white rounded-controle px-5 py-2.5 min-h-[44px] text-sm font-semibold transition disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
          >
            {enviando ? "Enviando..." : "Comentar"}
          </button>
        </div>
        {erroEnvio && (
          <p role="alert" className="text-perigo text-sm">
            {erroEnvio}
          </p>
        )}
      </form>

      <div aria-live="polite">{aviso && <p className="text-tinta-suave text-sm">{aviso}</p>}</div>

      {erroLista && (
        <div role="alert" className="flex flex-col items-start gap-1">
          <p className="text-perigo text-sm">{erroLista}</p>
          <button type="button" onClick={() => void carregar(null)} className={BOTAO_TEXTO}>
            Tentar de novo
          </button>
        </div>
      )}

      {!erroLista && !carregando && itens.length === 0 && (
        <p className="text-tinta-suave text-sm">Ainda não há comentários. Seja o primeiro.</p>
      )}

      {itens.length > 0 && (
        <ul className="flex flex-col divide-y divide-borda">
          {itens.map((c) => (
            <li key={c.id} className="py-2.5 first:pt-0">
              <p className="text-xs text-tinta-suave">
                <span className="font-semibold text-tinta">{c.autor_nome}</span>
                {c.criado_em ? ` · ${tempoRelativo(c.criado_em, agora)}` : ""}
              </p>
              <p className="text-sm text-tinta leading-snug mt-0.5 whitespace-pre-line break-words">{c.texto}</p>
              <div className="flex flex-wrap -ml-2">
                {c.meu ? (
                  <button type="button" onClick={() => apagar(c)} className={BOTAO_TEXTO}>
                    Apagar
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-expanded={denunciando === c.id}
                    onClick={() => setDenunciando(denunciando === c.id ? null : c.id)}
                    className={BOTAO_TEXTO}
                  >
                    Denunciar
                  </button>
                )}
                {c.pode_ocultar && !c.meu && (
                  <button type="button" onClick={() => ocultar(c)} className={BOTAO_TEXTO}>
                    Ocultar
                  </button>
                )}
              </div>
              {denunciando === c.id && (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <label htmlFor={`${idPainel}-motivo-${c.id}`} className="sr-only">
                    Motivo da denúncia
                  </label>
                  <select
                    id={`${idPainel}-motivo-${c.id}`}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value as MotivoDenuncia)}
                    className="bg-superficie border border-borda-controle rounded-controle px-3 min-h-[44px] text-sm text-tinta focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
                  >
                    {MOTIVOS_DENUNCIA.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.rotulo}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => confirmarDenuncia(c)}
                    className="bg-superficie text-petroleo border border-borda-controle hover:border-petroleo rounded-controle transition px-4 min-h-[44px] text-sm font-semibold focus-visible:outline-2 focus-visible:outline-petroleo focus-visible:outline-offset-2"
                  >
                    Enviar denúncia
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {carregando && <p className="text-tinta-suave text-sm">Carregando comentários...</p>}
      {temMais && !carregando && !erroLista && (
        <button
          type="button"
          onClick={() => void carregar(itens[itens.length - 1]?.id ?? null)}
          className={`${BOTAO_TEXTO} self-start -ml-2`}
        >
          Ver mais comentários
        </button>
      )}
    </div>
  );
}
