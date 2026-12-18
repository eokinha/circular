// Chamadas ao banco de curtidas e comentários (funções da migração 38). Rodam no navegador, com a sessão do aluno.
// Enquanto a migração 38 não estiver aplicada, getInteracoes devolve {} e a tela simplesmente não mostra os botões.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  COMENTARIOS_POR_PAGINA,
  emPedacos,
  mapearComentarios,
  mapearInteracoes,
  type ComentarioPublicacao,
  type Interacao,
  type MotivoDenuncia,
} from "@/lib/interacoes";

// PGRST202 = função não existe (migração 38 ausente, por exemplo em outro ambiente): esperado, sem barulho no console
const FUNCAO_AUSENTE = "PGRST202";

export async function getInteracoes(client: SupabaseClient, ids: string[]): Promise<Record<string, Interacao>> {
  const resultado: Record<string, Interacao> = {};
  for (const pedaco of emPedacos([...new Set(ids)])) {
    try {
      const { data, error } = await client.rpc("interacoes_das_publicacoes", { p_ids: pedaco });
      if (error) {
        if (error.code !== FUNCAO_AUSENTE) console.error("interacoes_das_publicacoes:", error.message);
        continue;
      }
      Object.assign(resultado, mapearInteracoes(data));
    } catch (e) {
      console.error("interacoes_das_publicacoes:", e);
    }
  }
  return resultado;
}

// As demais funções lançam o erro do banco (com .code e .message) para a tela mostrar o texto certo.
type ErroBanco = { code?: string; message?: string };
function lancar(error: ErroBanco | null): void {
  if (error) throw error;
}

export async function curtirPublicacao(client: SupabaseClient, publicacaoId: string, curtir: boolean): Promise<void> {
  const { error } = await client.rpc("curtir_publicacao", { p_publicacao_id: publicacaoId, p_curtir: curtir });
  lancar(error);
}

export async function comentarPublicacao(client: SupabaseClient, publicacaoId: string, texto: string): Promise<void> {
  const { error } = await client.rpc("comentar_publicacao", { p_publicacao_id: publicacaoId, p_texto: texto });
  lancar(error);
}

export async function getComentarios(
  client: SupabaseClient,
  publicacaoId: string,
  antesDe: number | null
): Promise<ComentarioPublicacao[]> {
  const { data, error } = await client.rpc("comentarios_da_publicacao", {
    p_publicacao_id: publicacaoId,
    p_antes_de: antesDe,
    p_limite: COMENTARIOS_POR_PAGINA,
  });
  lancar(error);
  return mapearComentarios(data);
}

export async function excluirMeuComentario(client: SupabaseClient, id: number): Promise<void> {
  const { error } = await client.rpc("excluir_meu_comentario_publicacao", { p_id: id });
  lancar(error);
}

export async function ocultarComentario(client: SupabaseClient, id: number): Promise<void> {
  const { error } = await client.rpc("ocultar_comentario_publicacao", { p_id: id });
  lancar(error);
}

export async function denunciarComentario(
  client: SupabaseClient,
  id: number,
  motivo: MotivoDenuncia
): Promise<void> {
  const { error } = await client.rpc("denunciar_comentario_publicacao", { p_id: id, p_motivo: motivo, p_detalhes: null });
  lancar(error);
}
