# Conteúdo inicial proposto (rev 3, para o Lucas aprovar antes de qualquer publicação)

Regra: **nada abaixo está criado nem publicado em produção**. Eu **não invento** descrição, contato, logo, data, local nem vagas de entidade real.
Só entra no ar o que o Lucas aprovar, e cada dado real tem **fonte**: o que o Lucas fornecer ou o que for público e verificável.
Os 180 anúncios da carga fria (lojas 1 a 5) ficam como estão e vencem sozinhos em **30/12/2026** (decisão do Lucas, opção C1).

Regra de marca: o que não é real aparece sempre com o selo **FICTÍCIO** (nome começa com `[Fictício]`), em toda tela e no dado.

## 1. Ligas reais (Unijorge)

| # | Entidade | Tipo | Dados que já tenho | Dados que faltam (campo fica **pendente**) | Fonte |
|---|---|---|---|---|---|
| E1 | **LACITE** | liga | só o nome, como o Lucas escreveu | nome por extenso, descrição, curso/área, logo, contato público (Instagram/e-mail), responsáveis, coordenador do curso, comprovação de criação | Lucas, ou fonte pública verificável (link anotado no campo) |
| E2 | **NITE** | liga | só o nome, como o Lucas escreveu | idem | idem |

- Os perfis reais **não são criados por mim**: o responsável de cada liga faz o pedido no app (com comprovação e coordenador, guardados em área privada) e o Lucas aprova com motivo registrado. Se o Lucas preferir, ele mesmo pode ser o responsável inicial de cada uma até a liga assumir (precisa dizer).
- Não pesquisei nem coletei nenhum dado público de LACITE e NITE ainda. Se o Lucas autorizar, eu procuro fontes públicas e **mostro o link junto de cada dado** para ele conferir antes de usar qualquer coisa.

## 2. Projetos **fictícios** (só exemplo)

| # | Proposta | Como aparece | Observação |
|---|---|---|---|
| P1 | 1 projeto de exemplo, tipo `projeto`, com nome genérico, por ex. `[Fictício] Projeto Exemplo A` | selo FICTÍCIO em toda tela; sem "vou"/"quero participar"; fora de notificações e contagens | criado só por admin (RPC), removível de uma vez |
| P2 | 1 segundo projeto de exemplo, `[Fictício] Projeto Exemplo B`, com 1 vaga de exemplo | idem | só para mostrar o filtro "tem vaga aberta" |

Texto, categoria e vaga dos exemplos serão **claramente genéricos** (ex.: "descrição de exemplo"), sem nome de pessoa, curso ou empresa reais.
**Para o Lucas decidir:** se quer 1 ou 2 projetos de exemplo e se aprova esses nomes; nada é inserido em produção sem o "sim" dele.

## 3. Eventos (publicados pelas entidades; hoje só rascunho/planejamento)

| # | Evento | Entidade | Nome como o Lucas escreveu | Data | Local | Vagas | Estado inicial |
|---|---|---|---|---|---|---|---|
| V1 | **Lacite Opening** | LACITE | `Lacite Opening` | pendente | pendente | pendente | rascunho; **não publica** sem data de início |
| V2 | **Carrer Day by Lacite** | LACITE | `Carrer Day by Lacite` (o Lucas vai confirmar se é **"Career Day"**; não corrigi sozinho) | pendente | pendente | pendente | rascunho; idem |

- Descrição, imagem, link de inscrição, modalidade (presencial/online/híbrido): **pendentes**, sem preenchimento por suposição.
- O banco impede publicar evento sem data de início; ao receber data, local e vagas do Lucas, o responsável da LACITE (ou o Lucas, se for o responsável inicial) publica.
- Os dois eventos dependem de a LACITE estar aprovada (item E1).
- Eventos da NITE, de projetos reais ou do calendário oficial da instituição: **não propostos**; entram se o Lucas informar.

## 4. Mercado (no lugar da carga fria)

| # | Proposta | Fonte | Observação |
|---|---|---|---|
| M1 | Convidar **alunos reais** para postar 1 anúncio de verdade cada (livro, material, uniforme) | alunos convidados pelo Lucas | meta de referência: 10; sem anúncio inventado |
| M2 | Ligas que vendam algo de verdade (camisa, ingresso) | responsáveis da liga | opcional |
| M3 | Estado vazio ("Seja o primeiro a anunciar") quando não houver anúncio | eu (código, Fase 1) | texto simples |

## 5. O que o Lucas precisa fornecer ou decidir

1. LACITE e NITE: nome por extenso, descrição, logo, contato e quem serão os responsáveis (ou autorizar eu buscar só fonte pública, com link).
2. Os dois eventos da LACITE: **data, local e vagas**, e se o nome é **"Career Day"**.
3. Projetos fictícios: 1 ou 2? Os nomes `[Fictício] Projeto Exemplo A/B` servem?
4. Quem será o responsável inicial das ligas até elas assumirem (o Lucas ou cada liga).
5. Quem serão os primeiros alunos do Mercado (M1).

## 6. Como entra em produção (cada passo com "sim" separado)

1. Fase 1 no ar (merge na `main`, migrações, domínio) → cada um é um "sim".
2. Inserir **projetos fictícios** em produção → "sim" próprio, com a lista exata do que será inserido.
3. Pedido de LACITE e NITE feito pelos responsáveis e aprovado pelo Lucas (com motivo).
4. Evento sai de rascunho para publicado quando houver data.
