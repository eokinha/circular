import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_COMENTARIO,
  MAX_IDS_POR_CHAMADA,
  ajustarComentarios,
  aplicarCurtida,
  emPedacos,
  mapearComentarios,
  mapearInteracoes,
  mensagemErroInteracao,
  rotuloComentarios,
  rotuloCurtidas,
  tempoRelativo,
  validarComentario,
} from "../interacoes.ts";

test("mapearInteracoes converte as linhas em mapa por id e ignora linha inválida", () => {
  const mapa = mapearInteracoes([
    { publicacao_id: "p1", curtidas: "3", comentarios: 2, curti: true },
    { publicacao_id: "p2", curtidas: -4, comentarios: null, curti: "sim" },
    { curtidas: 9 },
    null,
  ]);
  assert.deepEqual(mapa, {
    p1: { curtidas: 3, comentarios: 2, curti: true },
    p2: { curtidas: 0, comentarios: 0, curti: false },
  });
  assert.deepEqual(mapearInteracoes(null), {});
  assert.deepEqual(mapearInteracoes({ erro: true }), {});
});

test("mapearComentarios descarta linha sem id ou texto e usa 'Aluno' sem nome", () => {
  const lista = mapearComentarios([
    { id: 7, texto: "Boa!", autor_nome: "Ana", criado_em: "2027-03-01T10:00:00Z", meu: true, pode_ocultar: false },
    { id: 8, texto: "Oi", autor_nome: null, criado_em: "2027-03-01T10:00:00Z" },
    { id: 0, texto: "sem id" },
    { id: 9 },
  ]);
  assert.equal(lista.length, 2);
  assert.equal(lista[0].meu, true);
  assert.equal(lista[1].autor_nome, "Aluno");
  assert.equal(lista[1].pode_ocultar, false);
  assert.deepEqual(mapearComentarios(undefined), []);
});

test("aplicarCurtida soma e subtrai uma vez, é idempotente e nunca fica negativa", () => {
  const base = { curtidas: 2, comentarios: 1, curti: false };
  const curtida = aplicarCurtida(base, true);
  assert.deepEqual(curtida, { curtidas: 3, comentarios: 1, curti: true });
  assert.equal(aplicarCurtida(curtida, true), curtida);
  assert.deepEqual(aplicarCurtida(curtida, false), base);
  assert.equal(aplicarCurtida({ curtidas: 0, comentarios: 0, curti: true }, false).curtidas, 0);
});

test("ajustarComentarios soma o delta sem passar de zero", () => {
  const base = { curtidas: 0, comentarios: 1, curti: false };
  assert.equal(ajustarComentarios(base, 1).comentarios, 2);
  assert.equal(ajustarComentarios(base, -5).comentarios, 0);
});

test("validarComentario aceita texto normal e recusa vazio, longo demais e link", () => {
  assert.deepEqual(validarComentario("  Vai ter certificado?  "), { ok: true, texto: "Vai ter certificado?" });
  assert.equal(validarComentario("   ").ok, false);
  assert.equal(validarComentario("a".repeat(LIMITE_COMENTARIO)).ok, true);
  assert.equal(validarComentario("a".repeat(LIMITE_COMENTARIO + 1)).ok, false);
  for (const link of ["veja https://x.org", "www.site", "meusite.com", "algo.br"]) {
    assert.equal(validarComentario(link).ok, false, link);
  }
});

test("rótulos de contagem usam singular e plural", () => {
  assert.equal(rotuloCurtidas(1), "1 curtida");
  assert.equal(rotuloCurtidas(0), "0 curtidas");
  assert.equal(rotuloComentarios(1), "1 comentário");
  assert.equal(rotuloComentarios(12), "12 comentários");
});

test("tempoRelativo", () => {
  const agora = new Date("2027-03-08T12:00:00Z");
  assert.equal(tempoRelativo("2027-03-08T11:59:30Z", agora), "agora");
  assert.equal(tempoRelativo("2027-03-08T11:45:00Z", agora), "há 15 min");
  assert.equal(tempoRelativo("2027-03-08T09:00:00Z", agora), "há 3 h");
  assert.equal(tempoRelativo("2027-03-05T12:00:00Z", agora), "há 3 d");
  assert.equal(tempoRelativo("2027-02-01T12:00:00Z", agora), "01/02");
  assert.equal(tempoRelativo("lixo", agora), "");
});

test("mensagemErroInteracao repassa só o texto pensado para o aluno", () => {
  assert.equal(mensagemErroInteracao({ code: "PT429", message: "Espere alguns segundos para comentar de novo." }), "Espere alguns segundos para comentar de novo.");
  assert.equal(mensagemErroInteracao({ code: "22023", message: "Comentários não aceitam links" }), "Comentários não aceitam links");
  assert.equal(mensagemErroInteracao({ code: "42501", message: "x" }), "Entre na sua conta para continuar.");
  assert.equal(mensagemErroInteracao({ code: "XX000", message: "detalhe interno do banco" }), "Não deu certo agora. Tente de novo em instantes.");
  assert.equal(mensagemErroInteracao(null), "Não deu certo agora. Tente de novo em instantes.");
});

test("emPedacos divide a lista no tamanho aceito pelo banco", () => {
  const ids = Array.from({ length: MAX_IDS_POR_CHAMADA * 2 + 5 }, (_, i) => `p${i}`);
  const pedacos = emPedacos(ids);
  assert.deepEqual(pedacos.map((p) => p.length), [MAX_IDS_POR_CHAMADA, MAX_IDS_POR_CHAMADA, 5]);
  assert.deepEqual(emPedacos([]), []);
});
