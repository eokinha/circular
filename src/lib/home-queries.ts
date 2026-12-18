// Consultas da home e das páginas de área (Eventos, Ligas e Núcleos, Projetos, Serviços).
// Só rodam com aluno logado: as tabelas novas não têm nenhum acesso para visitante (RLS + GRANT só para "authenticated").
// Cada consulta é independente: se uma falha, devolve [] e registra o erro, e a home não quebra.
// O filtro de campus é feito duas vezes de propósito: pela RLS (meu_campus_id()) e pelo filtro explícito abaixo.

import type { SupabaseClient } from "@supabase/supabase-js";
import { getCategorias, getProdutosFiltrados } from "@/lib/queries";
import {
  LIMITE_CARROSSEL,
  LIMITE_FONTE_FEED,
  TAMANHO_PAGINA_FEED,
  eventosFixados,
  idsCategoriaServicos,
  itemDeEntidade,
  itemDeEvento,
  itemDeServico,
  itemDeVaga,
  mapearEventoDeEvento,
  mapearEventoDePublicacao,
  mapearVaga,
  montarPaginaFeed,
  type CursorFeed,
  type EntidadeResumo,
  type EventoPublicacao,
  type EventoRaiz,
  type EventoResumo,
  type ItemFeed,
  type PaginaFeed,
  type ServicoResumo,
  type TipoEntidade,
  type VagaPublicacao,
  type VagaResumo,
} from "@/lib/home";

const COLUNAS_ENTIDADE =
  "id, tipo, nome, slug, descricao, curso_ou_area, area_academica, categoria_projeto, avatar_url, ficticio, dados_temporarios, criado_em";

const COLUNAS_PUBLICACAO = "id, entidade_id, titulo, descricao, imagem_url, ficticio, publicada_em";
const COLUNAS_EVENTO = "inicio_em, fim_em, modalidade, local_texto, vagas";
const COLUNAS_VAGA = "funcao, remunerada, carga_horaria_semanal, prazo";

// Uma consulta que falha vira lista vazia (o bloco some) em vez de derrubar a página
async function seguro<T>(nome: string, trabalho: () => Promise<T[]>): Promise<T[]> {
  try {
    return await trabalho();
  } catch (erro) {
    console.error(`[home] ${nome}:`, erro);
    return [];
  }
}

// Datas do banco chegam como "2027-03-01T10:00:00+00:00"; no filtro vai sempre em ISO com "Z"
function isoDe(data: string): string {
  return new Date(data).toISOString();
}

function filtroNaoExpirada(agora: Date): string {
  return `expira_em.is.null,expira_em.gt.${agora.toISOString()}`;
}

/* ---------- Ligas, núcleos e projetos ---------- */

export function getEntidades(
  client: SupabaseClient,
  campusId: number,
  tipos: readonly TipoEntidade[],
  limite = LIMITE_CARROSSEL,
  criadoAntes?: string
): Promise<EntidadeResumo[]> {
  return seguro("entidades", async () => {
    let query = client
      .from("entidades")
      .select(COLUNAS_ENTIDADE)
      .in("tipo", [...tipos])
      .eq("status", "ativa")
      .eq("instituicoes_id", campusId);
    if (criadoAntes) query = query.lte("criado_em", isoDe(criadoAntes));
    const { data, error } = await query
      .order("criado_em", { ascending: false })
      .order("id", { ascending: false })
      .limit(limite);
    if (error) throw error;
    return (data ?? []) as unknown as EntidadeResumo[];
  });
}

/* ---------- Eventos ---------- */

// Eventos que ainda vão acontecer, do mais próximo para o mais distante
export function getEventosProximos(
  client: SupabaseClient,
  campusId: number,
  agora: Date,
  limite = LIMITE_CARROSSEL
): Promise<EventoResumo[]> {
  return seguro("eventos", async () => {
    const { data, error } = await client
      .from("eventos")
      .select(
        `${COLUNAS_EVENTO},
         publicacoes!inner(${COLUNAS_PUBLICACAO}, status, expira_em, instituicoes_id, entidades!inner(nome, slug, avatar_url))`
      )
      .gte("inicio_em", agora.toISOString())
      .eq("publicacoes.status", "publicada")
      .eq("publicacoes.instituicoes_id", campusId)
      .or(filtroNaoExpirada(agora), { referencedTable: "publicacoes" })
      .order("inicio_em", { ascending: true })
      .limit(limite);
    if (error) throw error;
    return ((data ?? []) as unknown as EventoRaiz[])
      .map(mapearEventoDeEvento)
      .filter((e): e is EventoResumo => e !== null);
  });
}

/* ---------- Vagas de projetos ---------- */

export function getVagasAbertas(
  client: SupabaseClient,
  campusId: number,
  agora: Date,
  limite = LIMITE_CARROSSEL,
  publicadaAte?: string
): Promise<VagaResumo[]> {
  return seguro("vagas", async () => {
    let query = client
      .from("publicacoes")
      .select(
        `${COLUNAS_PUBLICACAO},
         vagas_projeto!inner(${COLUNAS_VAGA}),
         entidades!inner(nome, slug, avatar_url)`
      )
      .eq("tipo", "vaga")
      .eq("status", "publicada")
      .eq("instituicoes_id", campusId)
      .or(filtroNaoExpirada(agora));
    if (publicadaAte) query = query.lte("publicada_em", isoDe(publicadaAte));
    // Pede um pouco além do limite: prazo vencido é descartado depois e não pode esvaziar o bloco
    const { data, error } = await query
      .order("publicada_em", { ascending: false })
      .order("id", { ascending: false })
      .limit(limite + 5);
    if (error) throw error;
    return ((data ?? []) as unknown as VagaPublicacao[])
      .map((linha) => mapearVaga(linha, agora))
      .filter((v): v is VagaResumo => v !== null)
      .slice(0, limite);
  });
}

/* ---------- Serviços (anúncios de alunos nas categorias de serviço) ---------- */

export async function getIdsServicos(client: SupabaseClient): Promise<number[]> {
  try {
    return idsCategoriaServicos(await getCategorias(client));
  } catch (erro) {
    console.error("[home] categorias de serviços:", erro);
    return [];
  }
}

export function getServicos(
  client: SupabaseClient,
  campusId: number,
  idsCategorias: number[],
  limite = LIMITE_CARROSSEL,
  criadoAntes?: string
): Promise<ServicoResumo[]> {
  if (idsCategorias.length === 0) return Promise.resolve([]);
  return seguro("serviços", async () => {
    const produtos = await getProdutosFiltrados(
      { categoria_ids: idsCategorias, campus_id: campusId, limite, criado_antes: criadoAntes ? isoDe(criadoAntes) : undefined },
      client
    );
    return produtos.filter((p): p is ServicoResumo => Boolean(p.criado_em));
  });
}

/* ---------- Feed ---------- */

function eventosDoFeed(client: SupabaseClient, campusId: number, agora: Date, cursor: CursorFeed | null) {
  return seguro("feed: eventos", async () => {
    let query = client
      .from("publicacoes")
      .select(`${COLUNAS_PUBLICACAO}, eventos!inner(${COLUNAS_EVENTO}), entidades!inner(nome, slug, avatar_url)`)
      .eq("tipo", "evento")
      .eq("status", "publicada")
      .eq("instituicoes_id", campusId)
      .gte("eventos.inicio_em", agora.toISOString())
      .or(filtroNaoExpirada(agora));
    if (cursor) query = query.lte("publicada_em", isoDe(cursor.data));
    const { data, error } = await query
      .order("publicada_em", { ascending: false })
      .order("id", { ascending: false })
      .limit(LIMITE_FONTE_FEED);
    if (error) throw error;
    return ((data ?? []) as unknown as EventoPublicacao[])
      .map(mapearEventoDePublicacao)
      .filter((e): e is EventoResumo => e !== null);
  });
}

// Busca as fontes em paralelo (cada uma com um pouco mais que a página) e deixa montarPaginaFeed ordenar e cortar
export async function getPaginaFeed(
  client: SupabaseClient,
  campusId: number,
  opts: { agora: Date; cursor?: CursorFeed | null; excluir?: string[]; idsServicos: number[] }
): Promise<PaginaFeed> {
  const { agora, idsServicos } = opts;
  const cursor = opts.cursor ?? null;

  // Só a primeira página fixa eventos; eles vêm da consulta por data de início, não do corte por publicação
  const [eventos, proximos, vagas, entidades, servicos] = await Promise.all([
    eventosDoFeed(client, campusId, agora, cursor),
    cursor ? Promise.resolve<EventoResumo[]>([]) : getEventosProximos(client, campusId, agora, LIMITE_CARROSSEL),
    getVagasAbertas(client, campusId, agora, LIMITE_FONTE_FEED, cursor?.data),
    getEntidades(client, campusId, ["liga", "nucleo"], LIMITE_FONTE_FEED, cursor?.data),
    getServicos(client, campusId, idsServicos, LIMITE_FONTE_FEED, cursor?.data),
  ]);

  const candidatos: ItemFeed[] = [
    ...eventos.map(itemDeEvento),
    ...vagas.map(itemDeVaga),
    ...entidades.map(itemDeEntidade),
    ...servicos.map(itemDeServico),
  ];

  return montarPaginaFeed({
    candidatos,
    // Evento dos próximos 7 dias sobe para o topo da primeira página
    fixados: eventosFixados(proximos, agora),
    cursor,
    excluir: opts.excluir,
    tamanho: TAMANHO_PAGINA_FEED,
  });
}
