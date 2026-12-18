import { test } from "node:test";
import assert from "node:assert/strict";
import { TITULO_PADRAO, tituloDaRota } from "../titulos.ts";

test("tituloDaRota devolve o título da rota conhecida", () => {
  assert.equal(tituloDaRota("/login"), "Entrar • Mundinho Universitário");
  assert.equal(tituloDaRota("/listagem"), "Anúncios do seu campus • Mundinho Universitário");
  assert.equal(tituloDaRota("/admin/imagens"), "Imagens • Admin Mundinho");
  assert.equal(tituloDaRota("/eventos"), "Eventos • Mundinho Universitário");
  assert.equal(tituloDaRota("/ligas"), "Ligas e Núcleos • Mundinho Universitário");
  assert.equal(tituloDaRota("/projetos"), "Projetos • Mundinho Universitário");
  assert.equal(tituloDaRota("/servicos"), "Serviços • Mundinho Universitário");
});

test("o título padrão (home e rotas sem título) é o mote do Mundinho", () => {
  assert.equal(TITULO_PADRAO, "Mundinho: seu lugar no campus");
});

test("tituloDaRota usa o padrão em rota sem título (nunca a URL)", () => {
  assert.equal(tituloDaRota("/"), TITULO_PADRAO);
  assert.equal(tituloDaRota("/anuncio/[id]"), TITULO_PADRAO);
  assert.equal(tituloDaRota("/qualquer-coisa"), TITULO_PADRAO);
});
