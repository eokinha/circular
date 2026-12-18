import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ATALHOS,
  agruparFeed,
  CHAVE_SEM_AREA,
  LIMITE_CARROSSEL,
  MAX_FIXADOS_FEED,
  TAMANHO_PAGINA_FEED,
  areaDaEntidade,
  blocoVisivel,
  chaveArea,
  compararFeed,
  escolherEventosCarrossel,
  eventoEmBreve,
  eventosFixados,
  filtrarPorArea,
  formatarDataEvento,
  idsCategoriaServicos,
  itemDeEntidade,
  itemDeEvento,
  itemDeServico,
  itemDeVaga,
  limitarCarrossel,
  mapearEventoDeEvento,
  mapearEventoDePublicacao,
  mapearVaga,
  montarPaginaFeed,
  opcoesArea,
  rotuloMarca,
  rotuloRemuneracao,
  type EntidadeResumo,
  type EventoResumo,
  type ItemFeed,
  type ServicoResumo,
  type VagaResumo,
} from "../home.ts";

const AGORA = new Date("2027-03-08T12:00:00Z");

function evento(id: string, inicio: string | null, publicada = "2027-03-01T10:00:00Z"): EventoResumo {
  return {
    id,
    entidade_id: "e1",
    entidade_nome: "Liga Fictícia",
    titulo: `Evento ${id}`,
    descricao: null,
    imagem_url: null,
    inicio_em: inicio,
    fim_em: null,
    modalidade: "presencial",
    local_texto: null,
    vagas: null,
    ficticio: true,
    publicada_em: publicada,
  };
}

function vaga(id: string, publicada: string): VagaResumo {
  return {
    id,
    entidade_id: "p1",
    entidade_nome: "Projeto Fictício",
    titulo: `Vaga ${id}`,
    funcao: "Dev",
    remunerada: false,
    carga_horaria_semanal: 4,
    prazo: null,
    ficticio: true,
    publicada_em: publicada,
  };
}

function entidade(id: string, criado: string): EntidadeResumo {
  return {
    id,
    tipo: "liga",
    nome: `Liga ${id}`,
    slug: `liga-${id}`,
    descricao: null,
    curso_ou_area: null,
    area_academica: null,
    categoria_projeto: null,
    avatar_url: null,
    ficticio: false,
    dados_temporarios: false,
    criado_em: criado,
  };
}

function servico(id: number, criado: string): ServicoResumo {
  return { id, nome: `Serviço ${id}`, criado_em: criado } as unknown as ServicoResumo;
}

test("atalhos seguem a ordem combinada e apontam para rotas existentes", () => {
  assert.deepEqual(
    ATALHOS.map((a) => a.rotulo),
    ["Eventos", "Ligas e Núcleos", "Projetos", "Serviços", "Mercado"]
  );
  assert.deepEqual(
    ATALHOS.map((a) => a.href),
    ["/eventos", "/ligas", "/projetos", "/servicos", "/listagem"]
  );
});

test("carrossel mostra no máximo 10 itens e bloco vazio some", () => {
  const muitos = Array.from({ length: 25 }, (_, i) => i);
  assert.equal(limitarCarrossel(muitos).length, LIMITE_CARROSSEL);
  assert.equal(LIMITE_CARROSSEL, 10);
  assert.equal(blocoVisivel([]), false);
  assert.equal(blocoVisivel([1]), true);
});

test("eventoEmBreve vale só para os próximos 7 dias", () => {
  assert.equal(eventoEmBreve({ inicio_em: "2027-03-10T22:00:00Z" }, AGORA), true);
  assert.equal(eventoEmBreve({ inicio_em: "2027-03-20T22:00:00Z" }, AGORA), false);
  assert.equal(eventoEmBreve({ inicio_em: "2027-03-01T22:00:00Z" }, AGORA), false); // já passou
  assert.equal(eventoEmBreve({ inicio_em: null }, AGORA), false);
});

test("carrossel de eventos: semana primeiro; sem evento na semana vira 'Próximos eventos'", () => {
  const daSemana = escolherEventosCarrossel(
    [evento("longe", "2027-03-30T22:00:00Z"), evento("perto", "2027-03-10T22:00:00Z")],
    AGORA
  );
  assert.equal(daSemana.titulo, "Eventos da semana");
  assert.deepEqual(daSemana.itens.map((e) => e.id), ["perto"]);

  const semSemana = escolherEventosCarrossel(
    [evento("b", "2027-04-10T22:00:00Z"), evento("a", "2027-03-30T22:00:00Z"), evento("passado", "2027-01-01T10:00:00Z")],
    AGORA
  );
  assert.equal(semSemana.titulo, "Próximos eventos");
  assert.deepEqual(semSemana.itens.map((e) => e.id), ["a", "b"]);

  assert.deepEqual(escolherEventosCarrossel([], AGORA).itens, []);
});

test("carrossel de eventos respeita o limite de 10 e ordena por início", () => {
  const lista = Array.from({ length: 14 }, (_, i) =>
    evento(`e${i}`, `2027-03-${String(9 + (i % 5)).padStart(2, "0")}T${String(10 + i).padStart(2, "0")}:00:00Z`)
  );
  const { itens } = escolherEventosCarrossel(lista, AGORA);
  assert.equal(itens.length, 10);
  const inicios = itens.map((e) => Date.parse(e.inicio_em as string));
  assert.deepEqual(inicios, [...inicios].sort((a, b) => a - b));
});

test("compararFeed: mais novo primeiro e desempate estável pela chave", () => {
  const lista = [
    { data: "2027-03-01T10:00:00Z", chave: "a" },
    { data: "2027-03-03T10:00:00Z", chave: "b" },
    { data: "2027-03-03T10:00:00Z", chave: "c" },
  ];
  assert.deepEqual(
    [...lista].sort(compararFeed).map((i) => i.chave),
    ["c", "b", "a"]
  );
});

test("feed mistura os 4 tipos por data de publicação", () => {
  const candidatos: ItemFeed[] = [
    itemDeEvento(evento("1", "2027-04-10T22:00:00Z", "2027-03-02T10:00:00Z")),
    itemDeVaga(vaga("1", "2027-03-05T10:00:00Z")),
    itemDeEntidade(entidade("1", "2027-03-04T10:00:00Z")),
    itemDeServico(servico(1, "2027-03-03T10:00:00Z")),
  ];
  const pagina = montarPaginaFeed({ candidatos });
  assert.deepEqual(pagina.itens.map((i) => i.tipo), ["vaga", "entidade", "servico", "evento"]);
  assert.equal(pagina.cursor, null);
});

test("feed pagina de 20 em 20 sem repetir nem pular item", () => {
  const candidatos: ItemFeed[] = Array.from({ length: 45 }, (_, i) =>
    itemDeServico(servico(i + 1, new Date(Date.UTC(2027, 2, 1, 0, i)).toISOString()))
  );
  const p1 = montarPaginaFeed({ candidatos });
  assert.equal(p1.itens.length, TAMANHO_PAGINA_FEED);
  assert.ok(p1.cursor);
  const p2 = montarPaginaFeed({ candidatos, cursor: p1.cursor });
  assert.equal(p2.itens.length, TAMANHO_PAGINA_FEED);
  assert.ok(p2.cursor);
  const p3 = montarPaginaFeed({ candidatos, cursor: p2.cursor });
  assert.equal(p3.itens.length, 5);
  assert.equal(p3.cursor, null);
  const chaves = [...p1.itens, ...p2.itens, ...p3.itens].map((i) => i.chave);
  assert.equal(new Set(chaves).size, 45);
});

test("feed com 20 itens exatos não oferece 'Ver mais'", () => {
  const candidatos: ItemFeed[] = Array.from({ length: 20 }, (_, i) =>
    itemDeServico(servico(i + 1, new Date(Date.UTC(2027, 2, 1, 0, i)).toISOString()))
  );
  assert.equal(montarPaginaFeed({ candidatos }).cursor, null);
});

test("evento próximo fica no topo da primeira página (até 3) e não se repete depois", () => {
  const proximos = ["a", "b", "c", "d"].map((id, i) =>
    evento(id, `2027-03-1${i}T22:00:00Z`, `2027-02-0${i + 1}T10:00:00Z`)
  );
  const fixados = eventosFixados(proximos, AGORA);
  assert.equal(fixados.length, MAX_FIXADOS_FEED);
  assert.deepEqual(fixados.map((i) => i.chave), ["evento:a", "evento:b", "evento:c"]);

  const recentes: ItemFeed[] = Array.from({ length: 30 }, (_, i) =>
    itemDeServico(servico(i + 1, new Date(Date.UTC(2027, 2, 1, 0, i)).toISOString()))
  );
  const candidatos = [...proximos.map(itemDeEvento), ...recentes];
  const p1 = montarPaginaFeed({ candidatos, fixados });
  assert.equal(p1.itens.length, TAMANHO_PAGINA_FEED);
  assert.deepEqual(p1.itens.slice(0, 3).map((i) => i.chave), ["evento:a", "evento:b", "evento:c"]);
  assert.deepEqual(p1.fixados, ["evento:a", "evento:b", "evento:c"]);

  const p2 = montarPaginaFeed({ candidatos, cursor: p1.cursor, excluir: p1.fixados });
  const todas = [...p1.itens, ...p2.itens].map((i) => i.chave);
  assert.equal(new Set(todas).size, todas.length);
  // 'd' não foi fixado, então aparece na ordem normal por data de publicação
  assert.ok(todas.includes("evento:d"));
});

test("fixados só valem na primeira página", () => {
  const e = evento("x", "2027-03-10T22:00:00Z", "2027-01-01T10:00:00Z");
  const candidatos = [itemDeEvento(e), itemDeServico(servico(1, "2027-03-01T00:00:00Z"))];
  const pagina = montarPaginaFeed({
    candidatos,
    fixados: [itemDeEvento(e)],
    cursor: { data: "2027-03-02T00:00:00Z", chave: "servico:9" },
    excluir: ["evento:x"], // o cliente repassa as chaves fixadas na primeira página
  });
  assert.deepEqual(pagina.itens.map((i) => i.chave), ["servico:1"]);
});

test("formatarDataEvento usa o horário de Salvador em pt-BR", () => {
  assert.equal(formatarDataEvento("2027-03-10T22:00:00Z"), "qua, 10 mar · 19h");
  assert.equal(formatarDataEvento("2027-03-24T21:30:00Z"), "qua, 24 mar · 18h30");
  assert.equal(formatarDataEvento(null), "Data a definir");
  assert.equal(formatarDataEvento("lixo"), "Data a definir");
});

test("rotuloMarca não repete o aviso que o título já tem", () => {
  assert.equal(rotuloMarca({ ficticio: true }, "Algo"), "Fictício");
  assert.equal(rotuloMarca({ ficticio: true }, "[Fictício] Algo"), null);
  assert.equal(rotuloMarca({ dados_temporarios: true }, "Algo"), "Temporário");
  assert.equal(rotuloMarca({}, "Algo"), null);
});

test("rotuloRemuneracao", () => {
  assert.equal(rotuloRemuneracao(true), "Remunerada");
  assert.equal(rotuloRemuneracao(false), "Voluntária");
  assert.equal(rotuloRemuneracao(null), null);
});

test("idsCategoriaServicos pega a categoria pai e as filhas", () => {
  const categorias = [
    { id: 1, nome: "Livros", parent_id: null },
    { id: 17, nome: "Serviços", parent_id: null },
    { id: 37, nome: "Aulas Particulares & Monitoria", parent_id: 17 },
    { id: 40, nome: "Programação & Suporte", parent_id: 17 },
    { id: 50, nome: "Outra filha", parent_id: 1 },
  ];
  assert.deepEqual(idsCategoriaServicos(categorias), [17, 37, 40]);
  assert.deepEqual(idsCategoriaServicos([{ id: 1, nome: "Livros", parent_id: null }]), []);
});

test("mapeadores aceitam objeto ou lista nos joins do PostgREST e descartam linha incompleta", () => {
  const pub = {
    id: "p1",
    entidade_id: "e1",
    titulo: "Abertura",
    ficticio: true,
    publicada_em: "2027-03-01T10:00:00Z",
    entidades: [{ nome: "LACITE" }],
  };
  const campos = { inicio_em: "2027-03-10T22:00:00Z", fim_em: null, modalidade: "presencial" as const, local_texto: null, vagas: 50 };

  const daRaiz = mapearEventoDeEvento({ ...campos, publicacoes: pub });
  assert.equal(daRaiz?.entidade_nome, "LACITE");
  assert.equal(daRaiz?.vagas, 50);

  const daPublicacao = mapearEventoDePublicacao({ ...pub, eventos: [campos] });
  assert.equal(daPublicacao?.id, "p1");

  assert.equal(mapearEventoDeEvento({ ...campos, publicacoes: null }), null);
  assert.equal(mapearEventoDePublicacao({ ...pub, entidades: null, eventos: campos }), null);
  assert.equal(mapearEventoDePublicacao({ ...pub, publicada_em: null, eventos: campos }), null);
});

test("mapearVaga descarta prazo vencido e mantém prazo futuro ou ausente", () => {
  const base = {
    id: "v1",
    entidade_id: "p1",
    titulo: "Vaga",
    ficticio: false,
    publicada_em: "2027-03-01T10:00:00Z",
    entidades: { nome: "Projeto" },
  };
  const dados = (prazo: string | null) => ({
    funcao: "Dev",
    remunerada: false,
    carga_horaria_semanal: 4,
    prazo,
  });
  assert.equal(mapearVaga({ ...base, vagas_projeto: dados("2027-03-01T00:00:00Z") }, AGORA), null);
  assert.equal(mapearVaga({ ...base, vagas_projeto: dados("2027-03-30T00:00:00Z") }, AGORA)?.id, "v1");
  assert.equal(mapearVaga({ ...base, vagas_projeto: dados(null) }, AGORA)?.id, "v1");
  assert.equal(mapearVaga({ ...base, vagas_projeto: null }, AGORA), null);
});

/* ---------- Filtro por área de atuação ---------- */

function entidadeComArea(id: string, area: string | null, curso: string | null = null): EntidadeResumo {
  return { ...entidade(id, "2027-03-01T10:00:00Z"), area_academica: area, curso_ou_area: curso };
}

test("chaveArea ignora acento, maiúscula e espaço sobrando", () => {
  assert.equal(chaveArea("  Saúde   Coletiva "), "saude coletiva");
  assert.equal(chaveArea("SAUDE COLETIVA"), "saude coletiva");
});

test("areaDaEntidade usa area_academica, depois curso_ou_area, e trata vazio como sem área", () => {
  assert.equal(areaDaEntidade({ area_academica: "Saúde", curso_ou_area: "Medicina" }), "Saúde");
  assert.equal(areaDaEntidade({ area_academica: null, curso_ou_area: "Medicina" }), "Medicina");
  assert.equal(areaDaEntidade({ area_academica: "  ", curso_ou_area: null }), null);
});

test("opcoesArea agrupa variações, ordena em pt-BR e deixa 'Sem área definida' por último", () => {
  const lista = [
    entidadeComArea("a", "Saúde"),
    entidadeComArea("b", "saude "),
    entidadeComArea("c", "Engenharia"),
    entidadeComArea("d", null),
    entidadeComArea("e", "Álgebra e Computação"),
  ];
  const opcoes = opcoesArea(lista);
  assert.deepEqual(
    opcoes.map((o) => [o.rotulo, o.total]),
    [
      ["Álgebra e Computação", 1],
      ["Engenharia", 1],
      ["Saúde", 2],
      ["Sem área definida", 1],
    ]
  );
  assert.equal(opcoes[3].chave, CHAVE_SEM_AREA);
});

test("opcoesArea é vazia quando não há entidades", () => {
  assert.deepEqual(opcoesArea([]), []);
});

test("filtrarPorArea: null devolve todas, uma chave devolve só a área, sem-area devolve as sem área", () => {
  const lista = [entidadeComArea("a", "Saúde"), entidadeComArea("b", "saude"), entidadeComArea("c", "Direito"), entidadeComArea("d", null)];
  assert.equal(filtrarPorArea(lista, null).length, 4);
  assert.deepEqual(filtrarPorArea(lista, chaveArea("Saúde")).map((e) => e.id), ["a", "b"]);
  assert.deepEqual(filtrarPorArea(lista, CHAVE_SEM_AREA).map((e) => e.id), ["d"]);
  assert.deepEqual(filtrarPorArea(lista, "inexistente"), []);
});

test("agruparFeed: serviços em sequência viram uma grade, sem mudar a ordem", () => {
  const ev = itemDeEvento({ id: "e1", titulo: "E", inicio: "2027-03-10T12:00:00Z", publicada_em: "2027-03-01T00:00:00Z" } as never);
  const sv = (id: number) => itemDeServico({ id, criado_em: "2027-03-01T00:00:00Z" } as never);
  const blocos = agruparFeed([ev, sv(1), sv(2), ev.tipo === "evento" ? { ...ev, chave: "evento:e2" } : ev, sv(3)]);
  assert.deepEqual(
    blocos.map((b) => (b.tipo === "grade" ? `grade(${b.servicos.length})` : b.item.chave)),
    ["evento:e1", "grade(2)", "evento:e2", "grade(1)"]
  );
  assert.equal(blocos[1].chave, "grade:servico:1");
});

test("agruparFeed: lista vazia, sem serviço e só serviços", () => {
  assert.deepEqual(agruparFeed([]), []);
  const sv = (id: number) => itemDeServico({ id, criado_em: "2027-03-01T00:00:00Z" } as never);
  const todos = agruparFeed([sv(1), sv(2), sv(3)]);
  assert.equal(todos.length, 1);
  assert.equal(todos[0].tipo === "grade" && todos[0].servicos.length, 3);
});

test("agruparFeed: a grade mantém a mesma chave quando chega mais um serviço", () => {
  const sv = (id: number) => itemDeServico({ id, criado_em: "2027-03-01T00:00:00Z" } as never);
  const antes = agruparFeed([sv(1), sv(2)]);
  const depois = agruparFeed([sv(1), sv(2), sv(3)]);
  assert.equal(antes[0].chave, depois[0].chave);
});
