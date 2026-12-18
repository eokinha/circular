# Conteúdo inicial proposto (rev 4, para o Lucas aprovar antes de qualquer inserção)

Regra: **nada abaixo foi inserido em produção.** Cada item tem fonte ou marca:
- **real e informado/verificado**: sem marca;
- **real, mas faltam dados**: marca **[Temporário]** em toda tela, com a lista do que falta;
- **exemplo inventado**: marca **[Fictício]** em toda tela e no dado.

Nunca invento contato, logo ou responsável. Os 180 anúncios da carga fria vencem sozinhos em **30/12/2026** (opção C1).

## 1. Ligas reais (Unijorge): LACITE e NITE

**Busca em fontes públicas (autorizada pelo Lucas, feita em 2026-12-18):**
- **LACITE:** nenhuma fonte pública encontrada (busca geral e busca restrita a unijorge.edu.br, Instagram e LinkedIn). Nada usado.
- **NITE:** uma busca citou o nome em páginas de curso da Unijorge e em um perfil do LinkedIn, descrevendo como um núcleo de inovação e tecnologia. **Não consegui conferir**: o site da Unijorge bloqueia leitura automática (HTTP 403) e não contornei o bloqueio. Por isso **não usei nada disso**; fica como pista para o Lucas confirmar se NITE é uma liga ou um núcleo da instituição.

| # | Entidade | Tipo | Nome (informado pelo Lucas) | Responsável inicial | Marca | O que falta (fica `[Temporário]`) |
|---|---|---|---|---|---|---|
| E1 | LACITE | liga | `LACITE` | **Lucas** | `[Temporário]` | nome por extenso, descrição, curso/área, logo, contato público (Instagram/e-mail), responsáveis reais, coordenador, comprovação |
| E2 | NITE | **núcleo** (decidido pelo Lucas; não é liga nem projeto) | `NITE` | **Lucas** | `[Temporário]` | idem |

- Texto dos campos vazios: `[Temporário] descrição a definir`, `[Temporário] contato a definir`; logo = ícone padrão do app, nunca imagem inventada.
- Como o Lucas é o responsável inicial e também o aprovador, a entrada é **carga inicial feita pelo admin**, registrada no log com motivo; sem comprovação nem coordenador por enquanto. Quando as ligas reais assumirem, o Lucas convida os responsáveis (convite só vale com o aceite deles) e a marca `[Temporário]` sai campo a campo.

## 2. Projetos **fictícios**

| # | Projeto | Tipo | Marca | Conteúdo |
|---|---|---|---|---|
| P1 | `[Fictício] Projeto Exemplo A` | projeto | `[Fictício]` | descrição de exemplo; sem contato real; sem vaga |
| P2 | `[Fictício] Projeto Exemplo B` | projeto | `[Fictício]` | descrição de exemplo; **1 vaga de exemplo** (`[Fictício] Vaga de exemplo`, função genérica, carga horária de exemplo) |

Sem nome de pessoa, curso, empresa ou contato reais. "Vou" e "quero participar" ficam desligados; fora de notificações e contagens.

## 3. Eventos de exemplo (da LACITE, `[Fictício]`)

O Lucas confirmou o nome "Carrer Day by Lacite" e pediu os dois eventos como **exemplos fictícios**. Valores propostos (todos inventados, marcados; o Lucas pode trocar antes de qualquer inserção):

| Campo | `[Fictício] Lacite Opening` | `[Fictício] Carrer Day by Lacite` |
|---|---|---|
| Entidade | LACITE (`[Temporário]`) | LACITE (`[Temporário]`) |
| Data e hora | `[Fictício]` 10/03/2027, 19:00 | `[Fictício]` 24/03/2027, 18:30 |
| Local | `[Fictício]` Auditório de exemplo | `[Fictício]` Espaço de exemplo |
| Modalidade | presencial | presencial |
| Vagas | `[Fictício]` 50 | `[Fictício]` 80 |
| Descrição | `[Fictício]` texto de exemplo | `[Fictício]` texto de exemplo |
| Imagem e link de inscrição | sem imagem; sem link | sem imagem; sem link |
| "Vou" | desligado | desligado |

- O título mostra o nome exatamente como escrito pelo Lucas, com o prefixo `[Fictício]`.
- Se o Lucas quiser o Lacite Opening **real**, ele informa data, local e vagas e o item de exemplo é substituído (a marca sai).
- Risco registrado: evento de exemplo dentro de uma liga real; alternativa mais segura é uma entidade `[Fictício]` (decisão do Lucas, ver spec 10-g).

## 4. Mercado (no lugar da carga fria)

| # | Proposta | Fonte | Observação |
|---|---|---|---|
| M1 | Convidar **alunos reais** para postar 1 anúncio de verdade cada | alunos convidados pelo Lucas | meta de referência: 10; sem anúncio inventado |
| M2 | Ligas que vendam algo de verdade | responsáveis da liga | opcional |
| M3 | Estado vazio ("Seja o primeiro a anunciar") | eu (código, Fase 1) | texto simples |

## 5. O que ainda falta do Lucas

1. LACITE e NITE: nome por extenso, descrição, logo, contato e responsáveis reais; (NITE já definida como **núcleo**).
2. Aprovar (ou trocar) os valores de exemplo da seção 3.
3. Decidir se os eventos de exemplo ficam na LACITE ou numa entidade `[Fictício]`.
4. Primeiros alunos do Mercado (M1).

## 6. Como entra em produção (cada passo com "sim" separado)

1. Fase 1 no ar: migrações, bucket privado, push da branch e merge na `main`.
2. Inserir LACITE e NITE `[Temporário]` (carga do admin) → "sim" próprio, com a lista exata.
3. Inserir os projetos e eventos `[Fictício]` → "sim" próprio, com a lista exata e o comando de remoção.
4. Substituir exemplo por dado real quando o Lucas informar.
