// Regras da home do Mundinho (proposta B): atalhos, carrosséis por seção e feed misturado.
// Tudo aqui é lógica pura (sem rede e sem React), para ser testada com `node --test`.
// As consultas ao banco ficam em home-queries.ts e usam estes tipos e mapeadores.

import type { ProdutoListagem } from "../types/index.ts";

/* ---------- Constantes de regra ---------- */

export const FUSO_CAMPUS = "America/Bahia";
export const LIMITE_CARROSSEL = 10; // máximo de itens por carrossel; o resto fica em "Ver todos"
export const TAMANHO_PAGINA_FEED = 20; // feed paginado de 20 em 20
export const JANELA_SEMANA_DIAS = 7; // "Eventos da semana" = próximos 7 dias
export const MAX_FIXADOS_FEED = 3; // eventos próximos fixados no topo da primeira página do feed
// Cada fonte do feed busca um pouco mais que a página, para o merge ser exato mesmo após tirar os fixados
export const LIMITE_FONTE_FEED = TAMANHO_PAGINA_FEED + MAX_FIXADOS_FEED + 1;

export type AreaHome = "eventos" | "ligas" | "projetos" | "servicos" | "mercado";

export const ATALHOS: ReadonlyArray<{ area: AreaHome; rotulo: string; href: string }> = [
  { area: "eventos", rotulo: "Eventos", href: "/eventos" },
  { area: "ligas", rotulo: "Ligas e Núcleos", href: "/ligas" },
  { area: "projetos", rotulo: "Projetos", href: "/projetos" },
  { area: "servicos", rotulo: "Serviços", href: "/servicos" },
  { area: "mercado", rotulo: "Mercado", href: "/listagem" },
];

/* ---------- Tipos ---------- */

export type TipoEntidade = "liga" | "projeto" | "nucleo";

export interface EntidadeResumo {
  id: string;
  tipo: TipoEntidade;
  nome: string;
  slug: string;
  descricao: string | null;
  curso_ou_area: string | null;
  area_academica: string | null;
  categoria_projeto: string | null;
  avatar_url: string | null;
  ficticio: boolean;
  dados_temporarios: boolean;
  criado_em: string;
}

export interface EventoResumo {
  id: string; // id da publicação
  entidade_id: string;
  entidade_nome: string;
  entidade_ficticia?: boolean;
  titulo: string;
  descricao: string | null;
  imagem_url: string | null;
  inicio_em: string | null;
  fim_em: string | null;
  modalidade: "presencial" | "online" | "hibrido" | null;
  local_texto: string | null;
  vagas: number | null;
  ficticio: boolean;
  publicada_em: string;
}

export interface VagaResumo {
  id: string; // id da publicação
  entidade_id: string;
  entidade_nome: string;
  titulo: string;
  funcao: string | null;
  remunerada: boolean | null;
  carga_horaria_semanal: number | null;
  prazo: string | null;
  ficticio: boolean;
  publicada_em: string;
}

export type ServicoResumo = ProdutoListagem & { criado_em: string };

export type ItemFeed =
  | { tipo: "evento"; chave: string; data: string; evento: EventoResumo }
  | { tipo: "vaga"; chave: string; data: string; vaga: VagaResumo }
  | { tipo: "entidade"; chave: string; data: string; entidade: EntidadeResumo }
  | { tipo: "servico"; chave: string; data: string; servico: ServicoResumo };

export interface CursorFeed {
  data: string;
  chave: string;
}

/* ---------- Carrosséis ---------- */

export function limitarCarrossel<T>(itens: readonly T[], limite = LIMITE_CARROSSEL): T[] {
  return itens.slice(0, limite);
}

// Bloco vazio some da home
export function blocoVisivel(itens: readonly unknown[]): boolean {
  return itens.length > 0;
}

function inicioMs(evento: Pick<EventoResumo, "inicio_em">): number | null {
  if (!evento.inicio_em) return null;
  const ms = Date.parse(evento.inicio_em);
  return Number.isNaN(ms) ? null : ms;
}

const DIA_MS = 24 * 60 * 60 * 1000;

export function eventoEmBreve(
  evento: Pick<EventoResumo, "inicio_em">,
  agora: Date,
  dias = JANELA_SEMANA_DIAS
): boolean {
  const ms = inicioMs(evento);
  if (ms === null) return false;
  return ms >= agora.getTime() && ms < agora.getTime() + dias * DIA_MS;
}

function futurosPorInicio(eventos: readonly EventoResumo[], agora: Date): EventoResumo[] {
  return eventos
    .filter((e) => {
      const ms = inicioMs(e);
      return ms !== null && ms >= agora.getTime();
    })
    .sort((a, b) => (inicioMs(a) as number) - (inicioMs(b) as number));
}

// "Eventos da semana". Sem evento nos próximos 7 dias, mostra os próximos (para o bloco não sumir à toa).
export function escolherEventosCarrossel(
  eventos: readonly EventoResumo[],
  agora: Date
): { titulo: "Eventos da semana" | "Próximos eventos"; itens: EventoResumo[] } {
  const futuros = futurosPorInicio(eventos, agora);
  const semana = futuros.filter((e) => eventoEmBreve(e, agora));
  if (semana.length > 0) return { titulo: "Eventos da semana", itens: limitarCarrossel(semana) };
  return { titulo: "Próximos eventos", itens: limitarCarrossel(futuros) };
}

// Eventos dos próximos 7 dias que sobem para o topo da primeira página do feed
export function eventosFixados(eventos: readonly EventoResumo[], agora: Date): ItemFeed[] {
  return futurosPorInicio(eventos, agora)
    .filter((e) => eventoEmBreve(e, agora))
    .slice(0, MAX_FIXADOS_FEED)
    .map(itemDeEvento);
}

/* ---------- Feed ---------- */

export const itemDeEvento = (evento: EventoResumo): ItemFeed => ({
  tipo: "evento",
  chave: `evento:${evento.id}`,
  data: evento.publicada_em,
  evento,
});
export const itemDeVaga = (vaga: VagaResumo): ItemFeed => ({
  tipo: "vaga",
  chave: `vaga:${vaga.id}`,
  data: vaga.publicada_em,
  vaga,
});
export const itemDeEntidade = (entidade: EntidadeResumo): ItemFeed => ({
  tipo: "entidade",
  chave: `entidade:${entidade.id}`,
  data: entidade.criado_em,
  entidade,
});
export const itemDeServico = (servico: ServicoResumo): ItemFeed => ({
  tipo: "servico",
  chave: `servico:${servico.id}`,
  data: servico.criado_em,
  servico,
});

// Blocos do feed: cada item sozinho, ou uma grade com os serviços (produtos) que aparecem em sequência.
// A ordem do feed não muda: a grade ocupa o lugar do primeiro serviço da sequência.
export type BlocoFeed =
  | { tipo: "item"; chave: string; item: ItemFeed }
  | { tipo: "grade"; chave: string; servicos: Extract<ItemFeed, { tipo: "servico" }>[] };

export function agruparFeed(itens: readonly ItemFeed[]): BlocoFeed[] {
  const blocos: BlocoFeed[] = [];
  for (const item of itens) {
    if (item.tipo !== "servico") {
      blocos.push({ tipo: "item", chave: item.chave, item });
      continue;
    }
    const ultimo = blocos[blocos.length - 1];
    if (ultimo?.tipo === "grade") ultimo.servicos.push(item);
    // A chave da grade é a do primeiro serviço: continua a mesma quando a próxima página de itens chega
    else blocos.push({ tipo: "grade", chave: `grade:${item.chave}`, servicos: [item] });
  }
  return blocos;
}

// Mais novo primeiro; empate de data desempata pela chave (ordem total, necessária para o cursor)
export function compararFeed(a: { data: string; chave: string }, b: { data: string; chave: string }): number {
  const da = Date.parse(a.data);
  const db = Date.parse(b.data);
  if (da !== db) return db - da;
  if (a.chave === b.chave) return 0;
  return a.chave < b.chave ? 1 : -1;
}

export function aposCursor(item: { data: string; chave: string }, cursor: CursorFeed): boolean {
  return compararFeed(cursor, item) < 0;
}

export interface PaginaFeed {
  itens: ItemFeed[];
  cursor: CursorFeed | null; // null = não há mais páginas
  fixados: string[]; // chaves fixadas nesta página; o cliente repassa em `excluir` nas próximas
}

// Junta as fontes (já buscadas), ordena por data de publicação e corta a página.
// Primeira página (sem cursor): até 3 eventos próximos fixados no topo, que ocupam vagas dos 20.
export function montarPaginaFeed(opts: {
  candidatos: readonly ItemFeed[];
  fixados?: readonly ItemFeed[];
  cursor?: CursorFeed | null;
  excluir?: readonly string[];
  tamanho?: number;
}): PaginaFeed {
  const tamanho = opts.tamanho ?? TAMANHO_PAGINA_FEED;
  const cursor = opts.cursor ?? null;
  const fixados = cursor ? [] : (opts.fixados ?? []).slice(0, MAX_FIXADOS_FEED);
  const excluidas = new Set<string>([...(opts.excluir ?? []), ...fixados.map((i) => i.chave)]);

  const vistos = new Set<string>();
  const ordenados = opts.candidatos
    .filter((item) => {
      if (excluidas.has(item.chave) || vistos.has(item.chave)) return false;
      vistos.add(item.chave);
      return cursor ? aposCursor(item, cursor) : true;
    })
    .sort(compararFeed);

  const vagas = Math.max(tamanho - fixados.length, 0);
  const pagina = ordenados.slice(0, vagas);
  const ultimo = pagina[pagina.length - 1];
  const temMais = ordenados.length > vagas && ultimo !== undefined;

  return {
    itens: [...fixados, ...pagina],
    cursor: temMais ? { data: ultimo.data, chave: ultimo.chave } : null,
    fixados: fixados.map((i) => i.chave),
  };
}

/* ---------- Apresentação ---------- */

// "qua, 10 mar · 19h" ou "qua, 24 mar · 18h30", sempre no horário de Salvador
export function formatarDataEvento(iso: string | null): string {
  if (!iso) return "Data a definir";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "Data a definir";
  const partes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_CAMPUS,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const pega = (tipo: string) => (partes.find((p) => p.type === tipo)?.value ?? "").replace(/\./g, "");
  const minuto = pega("minute");
  const hora = minuto === "00" ? `${pega("hour")}h` : `${pega("hour")}h${minuto}`;
  return `${pega("weekday")}, ${pega("day")} ${pega("month")} · ${hora}`;
}

// Etiqueta de dado de teste/provisório; não repete se o próprio texto já traz "[Fictício]"/"[Temporário]"
export function rotuloMarca(
  item: { ficticio?: boolean; dados_temporarios?: boolean },
  texto = ""
): "Fictício" | "Temporário" | null {
  if (item.ficticio && !texto.includes("[Fictício]")) return "Fictício";
  if (item.dados_temporarios && !texto.includes("[Temporário]")) return "Temporário";
  return null;
}

/* ---------- Filtro por área de atuação (Ligas e Núcleos) ---------- */

export const CHAVE_SEM_AREA = "sem-area";

export interface OpcaoArea {
  chave: string;
  rotulo: string;
  total: number;
}

// A área de atuação é texto livre (até 120 caracteres): "Saúde", "saude " e "SAÚDE" contam como a mesma área
export function chaveArea(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function areaDaEntidade(e: Pick<EntidadeResumo, "area_academica" | "curso_ou_area">): string | null {
  const texto = (e.area_academica ?? e.curso_ou_area)?.trim();
  return texto ? texto : null;
}

// Opções do filtro, só com as áreas que existem de fato; "Sem área definida" vem por último, se houver
export function opcoesArea(entidades: readonly EntidadeResumo[]): OpcaoArea[] {
  const porChave = new Map<string, OpcaoArea>();
  let semArea = 0;
  for (const e of entidades) {
    const area = areaDaEntidade(e);
    if (!area) {
      semArea += 1;
      continue;
    }
    const chave = chaveArea(area);
    const atual = porChave.get(chave);
    if (atual) atual.total += 1;
    else porChave.set(chave, { chave, rotulo: area.replace(/\s+/g, " "), total: 1 });
  }
  const opcoes = [...porChave.values()].sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  if (semArea > 0) opcoes.push({ chave: CHAVE_SEM_AREA, rotulo: "Sem área definida", total: semArea });
  return opcoes;
}

// chave null = todas
export function filtrarPorArea(entidades: readonly EntidadeResumo[], chave: string | null): EntidadeResumo[] {
  if (chave === null) return [...entidades];
  return entidades.filter((e) => {
    const area = areaDaEntidade(e);
    return chave === CHAVE_SEM_AREA ? area === null : area !== null && chaveArea(area) === chave;
  });
}

export function rotuloTipoEntidade(tipo: TipoEntidade): string {
  return tipo === "liga" ? "Liga" : tipo === "nucleo" ? "Núcleo" : "Projeto";
}

export function rotuloRemuneracao(remunerada: boolean | null): string | null {
  if (remunerada === true) return "Remunerada";
  if (remunerada === false) return "Voluntária";
  return null;
}

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Serviços = anúncios de alunos nas categorias "Serviços" e subcategorias (sem tabela nova)
export function idsCategoriaServicos(categorias: ReadonlyArray<{ id: number; nome: string; parent_id?: number | null }>): number[] {
  const pai = categorias.find((c) => !c.parent_id && semAcento(c.nome) === "servicos");
  if (!pai) return [];
  return [pai.id, ...categorias.filter((c) => c.parent_id === pai.id).map((c) => c.id)];
}

/* ---------- Mapeadores das linhas do banco ---------- */

type UmOuLista<T> = T | T[] | null | undefined;

function primeiro<T>(valor: UmOuLista<T>): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

interface EntidadeJoinRaw {
  nome: string;
  slug?: string;
  avatar_url?: string | null;
  ficticio?: boolean;
}

interface PublicacaoBaseRaw {
  id: string;
  entidade_id: string;
  titulo: string;
  descricao?: string | null;
  imagem_url?: string | null;
  ficticio: boolean;
  publicada_em: string | null;
  entidades: UmOuLista<EntidadeJoinRaw>;
}

interface EventoCamposRaw {
  inicio_em: string | null;
  fim_em: string | null;
  modalidade: EventoResumo["modalidade"];
  local_texto: string | null;
  vagas: number | null;
}

// Linha da consulta que parte de "eventos" (carrosséis: ordena por início)
export interface EventoRaiz extends EventoCamposRaw {
  publicacoes: UmOuLista<PublicacaoBaseRaw>;
}
// Linha da consulta que parte de "publicacoes" (feed: ordena por publicação)
export interface EventoPublicacao extends PublicacaoBaseRaw {
  eventos: UmOuLista<EventoCamposRaw>;
}
export interface VagaPublicacao extends PublicacaoBaseRaw {
  vagas_projeto: UmOuLista<{
    funcao: string | null;
    remunerada: boolean | null;
    carga_horaria_semanal: number | null;
    prazo: string | null;
  }>;
}

function montarEvento(pub: PublicacaoBaseRaw, campos: EventoCamposRaw): EventoResumo | null {
  const entidade = primeiro(pub.entidades);
  if (!entidade || !pub.publicada_em) return null;
  return {
    id: pub.id,
    entidade_id: pub.entidade_id,
    entidade_nome: entidade.nome,
    titulo: pub.titulo,
    descricao: pub.descricao ?? null,
    imagem_url: pub.imagem_url ?? null,
    inicio_em: campos.inicio_em,
    fim_em: campos.fim_em,
    modalidade: campos.modalidade,
    local_texto: campos.local_texto,
    vagas: campos.vagas,
    ficticio: pub.ficticio,
    publicada_em: pub.publicada_em,
  };
}

export function mapearEventoDeEvento(linha: EventoRaiz): EventoResumo | null {
  const pub = primeiro(linha.publicacoes);
  return pub ? montarEvento(pub, linha) : null;
}

export function mapearEventoDePublicacao(linha: EventoPublicacao): EventoResumo | null {
  const campos = primeiro(linha.eventos);
  return campos ? montarEvento(linha, campos) : null;
}

export function mapearVaga(linha: VagaPublicacao, agora: Date): VagaResumo | null {
  const entidade = primeiro(linha.entidades);
  const campos = primeiro(linha.vagas_projeto);
  if (!entidade || !campos || !linha.publicada_em) return null;
  // Prazo vencido sai da home (a publicação ainda pode estar "publicada" no banco)
  if (campos.prazo && Date.parse(campos.prazo) < agora.getTime()) return null;
  return {
    id: linha.id,
    entidade_id: linha.entidade_id,
    entidade_nome: entidade.nome,
    titulo: linha.titulo,
    funcao: campos.funcao,
    remunerada: campos.remunerada,
    carga_horaria_semanal: campos.carga_horaria_semanal,
    prazo: campos.prazo,
    ficticio: linha.ficticio,
    publicada_em: linha.publicada_em,
  };
}
