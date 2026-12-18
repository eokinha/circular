// Curtidas e comentários nas publicações do feed (eventos e vagas). Spec: docs/mundinho/interacoes-feed-spec.md.
// Lógica pura e testada; as chamadas ao banco ficam em interacoes-queries.ts.

export const LIMITE_COMENTARIO = 500;
export const COMENTARIOS_POR_PAGINA = 20;
export const MAX_IDS_POR_CHAMADA = 60; // mesmo limite de interacoes_das_publicacoes()

export const MOTIVOS_DENUNCIA = [
  { valor: "ofensivo", rotulo: "Ofensivo ou desrespeitoso" },
  { valor: "golpe", rotulo: "Golpe ou spam" },
  { valor: "falso", rotulo: "Informação falsa" },
  { valor: "proibido", rotulo: "Conteúdo proibido" },
  { valor: "outro", rotulo: "Outro motivo" },
] as const;
export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number]["valor"];

export interface Interacao {
  curtidas: number;
  comentarios: number;
  curti: boolean;
}

export interface ComentarioPublicacao {
  id: number;
  texto: string;
  autor_nome: string;
  criado_em: string;
  meu: boolean;
  pode_ocultar: boolean;
}

type Linha = Record<string, unknown>;

const numero = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// Linhas de interacoes_das_publicacoes() -> mapa por id da publicação. Linha sem id é ignorada.
export function mapearInteracoes(linhas: unknown): Record<string, Interacao> {
  const mapa: Record<string, Interacao> = {};
  if (!Array.isArray(linhas)) return mapa;
  for (const l of linhas as Linha[]) {
    if (typeof l?.publicacao_id !== "string") continue;
    mapa[l.publicacao_id] = {
      curtidas: Math.max(0, numero(l.curtidas)),
      comentarios: Math.max(0, numero(l.comentarios)),
      curti: l.curti === true,
    };
  }
  return mapa;
}

// Linhas de comentarios_da_publicacao() -> lista tipada (descarta linha sem id ou sem texto)
export function mapearComentarios(linhas: unknown): ComentarioPublicacao[] {
  if (!Array.isArray(linhas)) return [];
  const lista: ComentarioPublicacao[] = [];
  for (const l of linhas as Linha[]) {
    const id = numero(l?.id);
    if (!id || typeof l.texto !== "string") continue;
    lista.push({
      id,
      texto: l.texto,
      autor_nome: typeof l.autor_nome === "string" && l.autor_nome ? l.autor_nome : "Aluno",
      criado_em: typeof l.criado_em === "string" ? l.criado_em : "",
      meu: l.meu === true,
      pode_ocultar: l.pode_ocultar === true,
    });
  }
  return lista;
}

// Curtir é idempotente: curtir quem já curtiu (ou o contrário) não muda nada
export function aplicarCurtida(atual: Interacao, curtir: boolean): Interacao {
  if (atual.curti === curtir) return atual;
  return { ...atual, curti: curtir, curtidas: Math.max(0, atual.curtidas + (curtir ? 1 : -1)) };
}

export function ajustarComentarios(atual: Interacao, delta: number): Interacao {
  return { ...atual, comentarios: Math.max(0, atual.comentarios + delta) };
}

// Mesmas regras do banco (comentar_publicacao): o banco decide de verdade, isto só poupa uma ida ao servidor
const PADRAO_LINK = /(https?:\/\/|www\.|\.com\b|\.br\b)/i;

export type ResultadoComentario = { ok: true; texto: string } | { ok: false; erro: string };

export function validarComentario(bruto: string): ResultadoComentario {
  const texto = bruto.trim();
  if (texto.length === 0) return { ok: false, erro: "Escreva alguma coisa para comentar." };
  if (texto.length > LIMITE_COMENTARIO) {
    return { ok: false, erro: `O comentário pode ter até ${LIMITE_COMENTARIO} caracteres.` };
  }
  if (PADRAO_LINK.test(texto)) return { ok: false, erro: "Comentários não aceitam links." };
  return { ok: true, texto };
}

export function rotuloCurtidas(n: number): string {
  return n === 1 ? "1 curtida" : `${n} curtidas`;
}

export function rotuloComentarios(n: number): string {
  return n === 1 ? "1 comentário" : `${n} comentários`;
}

export function tempoRelativo(iso: string, agora: Date): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const seg = Math.max(0, Math.floor((agora.getTime() - t) / 1000));
  if (seg < 60) return "agora";
  const min = Math.floor(seg / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `há ${d} d`;
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Bahia" });
}

// Erros do banco que têm texto pensado para o aluno (limites, bloqueio, validação) passam; o resto vira texto genérico.
export function mensagemErroInteracao(erro: { code?: string; message?: string } | null | undefined): string {
  const code = erro?.code ?? "";
  if (code === "42501") return "Entre na sua conta para continuar.";
  if ((code.startsWith("PT") || code === "22023") && erro?.message) return erro.message;
  return "Não deu certo agora. Tente de novo em instantes.";
}

// Lista de ids em pedaços do tamanho aceito pelo banco
export function emPedacos<T>(itens: readonly T[], tamanho = MAX_IDS_POR_CHAMADA): T[][] {
  const saida: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) saida.push(itens.slice(i, i + tamanho));
  return saida;
}
