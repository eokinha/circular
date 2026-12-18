# Mundinho Universitário (M.U) — Fase 0: especificação

Status: **proposta para aprovação**. Nenhum código de funcionalidade, migração ou ação em produção foi feito.
Base: `main` em 885b025 (Circular). Decisões do Lucas de 2026-12-18 (resumo no fim).
Convenção: o modelo segue o padrão atual do repo (nomes em português, RLS por campus, escrita só por RPC,
`GRANT` de coluna mínimo como na migração 18, migração nova numerada em `db/migrations/`).

## 1. Escopo do MVP (Fases 0 a 2)

| Área no app | O que é | Quem publica | Fase |
|---|---|---|---|
| **Eventos** | agenda do campus | aluno verificado, ou gestor de liga/projeto aprovado | 1 |
| **Ligas** | perfis de ligas acadêmicas + processos seletivos | gestor da liga (aprovada) | 2 |
| **Projetos** | perfis de projetos (extensão, pesquisa, social...) + vagas | gestor do projeto (aprovado) | 2 |
| **Mercado** | o comércio atual (lojas/produtos), sem funções novas | aluno verificado | já existe |
| Serviços (prestadores) | aluno e ex-aluno que prestam serviço | prestador aprovado | 3 (modelado aqui, construído depois) |

Cada área tem tela e fluxo próprios (itens 4 e 5). Todo conteúdo é visível só para **logados do campus** (decisão 9).
Piloto: **só Unijorge** (decisão 4). As demais instituições continuam fechadas (`dominios` vazio, migração 32).

## 2. Papéis

| Papel | Onde vive | Como se obtém | Pode |
|---|---|---|---|
| Visitante | — | — | ver só a página de apresentação |
| Aluno | `usuarios.vinculo = 'aluno'` | e-mail do campus confirmado (como hoje) | ler tudo do campus, "vou"/"tenho interesse", conversar, denunciar, criar evento, anunciar no Mercado |
| Ex-aluno | `usuarios.vinculo = 'ex_aluno'` | pedido + aprovação de um **aprovador** (e-mail institucional pode já não existir) | o mesmo do aluno, mais pedir perfil de prestador |
| Gestor de entidade | `entidade_membros.papel = 'gestor'` | criador da liga/projeto; outros gestores adicionados por ele | editar a entidade, publicar eventos/seletivos/vagas em nome dela, ver quem demonstrou interesse |
| Membro de entidade | `entidade_membros.papel = 'membro'` | convite do gestor | aparecer no perfil da entidade (opcional) |
| Prestador | `prestadores` (Fase 3) | aluno ou ex-aluno, aprovado | publicar serviço |
| **Aprovador** | `papeis_sistema.papel = 'aprovador'` | concedido por admin (RPC), revogável | aprovar/reprovar entidades, prestadores e vínculo de ex-aluno, com motivo |
| Admin | `usuarios.is_admin` (já existe) | definido no banco | tudo do aprovador + moderação atual + conceder/revogar papéis |
| Moderador de campus | `papeis_sistema.papel = 'moderador_campus'` | futuro (Fase 5) | moderar denúncias do próprio campus |

O papel de aprovador é **dado em tabela, não nome fixo no código** (decisão 5). `is_admin` implica aprovador.
Toda concessão fica registrada (quem, quando, revogação).

## 3. Modelo de dados proposto (Fase 1 e 2)

Reaproveita: `instituicoes` (campus), `usuarios`, `denuncias`, moderação de texto (Vettly), `produtos/lojas` (Mercado).

```
instituicoes (já existe) ── campus = mundinho
usuarios (já existe)  + vinculo ('aluno'|'ex_aluno'), vinculo_aprovado_por, vinculo_aprovado_em
papeis_sistema        usuario_id, papel ('aprovador'|'moderador_campus'), instituicoes_id NULL = todos,
                      concedido_por, concedido_em, revogado_em

entidades             id, instituicoes_id, tipo ('liga'|'projeto'), nome, slug, descricao, curso_ou_area,
                      avatar_url, capa_url, contato_publico (instagram/site), status
                      ('pendente'|'ativa'|'pausada'|'reprovada'), motivo_moderacao,
                      aprovado_por, aprovado_em, criado_por, criado_em
                      -- campos só de liga: area_academica ; só de projeto: categoria_projeto, orientador
                      -- (colunas anuláveis + CHECK por tipo; sem jsonb)
entidade_membros      entidade_id, usuario_id, papel ('gestor'|'membro'), status ('convidado'|'ativo'), criado_em

publicacoes (base)    id, instituicoes_id, autor_id, entidade_id NULL, tipo, titulo, descricao,
                      imagem_url, status ('rascunho'|'publicada'|'encerrada'|'removida'),
                      publicada_em, expira_em, criado_em
  eventos             publicacao_id PK, inicio_em, fim_em, modalidade ('presencial'|'online'|'hibrido'),
                      local_texto, link_externo, vagas NULL, categoria_evento
  seletivos           publicacao_id PK  (tipo 'seletivo', só liga): inscricao_ate, requisitos, link_inscricao, etapas
  vagas_projeto       publicacao_id PK  (tipo 'vaga', só projeto): funcao, requisitos, carga_horaria_semanal,
                      remunerada (bool), prazo
interesses_publicacao publicacao_id, usuario_id, tipo ('vou'|'tenho_interesse'|'quero_participar'), criado_em
                      UNIQUE (publicacao_id, usuario_id, tipo)  — sem lista pública de nomes

prestadores (Fase 3)  usuario_id, instituicoes_id, categoria, descricao, faixa_preco_texto, status
                      ('pendente'|'ativo'|'pausado'|'reprovado'), aprovado_por, aprovado_em
```

Decisões de modelagem:
- **Uma base + tabelas 1:1 por tipo** (em vez de uma tabela gigante ou 4 tabelas soltas): RLS, denúncia, expiração e busca ficam num lugar só; colunas tipadas por tipo.
- **Campus em toda linha** (`instituicoes_id` copiado do autor/entidade na criação, imutável): RLS é `instituicoes_id = campus do aluno`, igual ao padrão da migração 19. Fora do campus: só leitura por link, via RPC, como hoje.
- **Escrita só por RPC** com validação (limites, papel, expiração) e `REVOKE` para `anon`; coluna nova lida/gravada pelo cliente recebe `GRANT` de coluna.
- **Expiração**: evento passa a `encerrada` depois de `fim_em` (ou `inicio_em` + 1 dia); seletivo e vaga ao fim do prazo; sem prazo, 60 dias (igual ao Mercado). Job de limpeza como o das RPCs de vencimento atuais.
- **Chat**: `conversas` hoje exige `produto_id/loja_id/comprador/vendedor`. Para "quero participar" e contato com prestador, a tabela precisa de um contexto genérico (`contexto_tipo` + `contexto_id`, mantendo `produto_id` para o Mercado). É a única mudança em tabela existente além de `usuarios.vinculo`; fica na Fase 2.
- **Mercado**: sem alteração de esquema. Entra no feed por consulta própria, não por cópia.

## 4. Tipos de post por área e fluxos

### Eventos (Fase 1)
- Tipo: `evento`. Criar: aluno verificado (ou gestor, em nome da entidade, com selo da entidade). Limites: 3 eventos ativos por aluno, 10 criações por dia na conta.
- Fluxo: rascunho → publicada (filtro Vettly no título/descrição; `block` não publica, `flag` vai para a fila do admin, como em `moderacao.ts`) → encerrada automático.
- Ações: "Vou" (contador; sem lista pública), salvar, compartilhar, conversar com o organizador, denunciar. Evento da entidade mostra a entidade.
- Telas: lista por data (próximos, esta semana, por categoria), página do evento, "Meus eventos".

### Ligas (Fase 2)
- Entidade `tipo = liga`; posts: `aviso` (texto curto) e `seletivo` (período de inscrição, requisitos, link).
- Fluxo: aluno cria a liga → **pendente** → aprovador aprova/reprova com motivo → ativa. Só então publica.
- Ações: seguir a liga, "quero participar" do seletivo (abre chat com o gestor), denunciar.
- Telas: diretório de ligas, perfil da liga (sobre, gestores, seletivos abertos, próximos eventos), painel do gestor.

### Projetos (Fase 2)
- Entidade `tipo = projeto`; posts: `novidade` (aviso) e `vaga` (função, requisitos, carga horária, remunerada ou não, prazo).
- Mesmo fluxo de aprovação. Diferença: foco em **vagas abertas** e categoria do projeto (extensão, pesquisa, social, cultural, empreendedorismo).
- Telas: diretório de projetos com filtro "tem vaga aberta", perfil do projeto, painel do gestor.

### Serviços / prestadores (Fase 3, só modelado)
- Perfil de prestador (categoria, descrição, faixa de preço em texto livre), criado por aluno ou ex-aluno; **pendente** até aprovação.
- Contato só pelo chat; avaliações reaproveitam `avaliacoes` (hoje presas a loja: generalizar na Fase 3).

### Mercado (já existe)
- Sem funções novas. Vira aba do mesmo menu. Os 180 anúncios da carga fria: ver `acoes-que-precisam-de-sim.md`.

## 5. Moderação e antiabuso (valem para todas as áreas)
- Texto passa por Vettly antes de publicar (reuso de `src/lib/moderacao.ts`; ampliar `TipoModerado`).
- Denúncia nova do tipo `publicacao` e `entidade` na fila de `/admin/denuncias`.
- Conta nova (menos de 24 h) não cria evento; limite diário por conta; links externos só no campo próprio; aviso fixo "não pague adiantado" no Mercado.
- Entidade e prestador **pendentes** não aparecem no diretório. Reprovação sempre com motivo visível ao autor.
- Suspender/bloquear conta (migração 27) também esconde as publicações da pessoa.

## 6. Dados pessoais (LGPD) no novo modelo
- Nenhum dado novo sensível. `interesses_publicacao` guarda o vínculo usuário–post só para contar e para o gestor de uma vaga/seletivo ver quem **pediu** para participar; "vou" é só contador.
- Conteúdo só para logados do campus; sem indexação por buscadores.
- Termos e Privacidade precisam citar: eventos, entidades, prestadores, interesses, retenção de publicações encerradas (proposta: 12 meses depois de encerrar, depois anonimiza o autor) e a base legal de cada uso. Revisão jurídica antes de divulgar.
- Revisão de CPF/telefone/matrícula: ver `auditoria-dados-pessoais.md`.

## 7. Marca (decisão 1) — inventário, sem executar
Ocorrências da palavra "Circular" para trocar por "Mundinho Universitário (M.U)": ~185 linhas em 75 arquivos
(maiores: `src/lib/titulos.ts`, `faq.ts`, `termos.tsx`, `login.tsx`, `suporte.ts`, `Navbar`, `Logo`, `Footer`, 3 e-mails em `db/emails/`, docs). Fora do código:
`circular.eokinha.com.br` fixo em `next.config.ts` e `_app.tsx` (AdSense só nesse host), `suporte.ts`; remetente `Circular <nao-responda@eokinha.com.br>` em `email-resend.ts`; `package.json` já se chama `circular`.
A troca de **texto na tela** é código e entra em branch (Fase 1, primeiro PR). Domínio, repositório, Vercel, e-mail e Supabase dependem de "sim" (ver `acoes-que-precisam-de-sim.md`).

## 8. Plano resumido de entrega

| Fase | Entrega | Esforço |
|---|---|---|
| 0 | esta especificação, auditoria, lista de "sins" | feito |
| 1 | marca na tela + menu por áreas + Eventos + Mercado como aba | 6–9 dias |
| 2 | Ligas e Projetos, papel de aprovador, chat com contexto genérico | 5–7 dias |
| 3 | Serviços (aluno/ex-aluno) | 4–6 dias |

## 9. Decisões do Lucas incorporadas
1 nome trocado na tela, domínio e repo depois com "sim" por ação · 2 Mercado como aba, sem novidade · 3 áreas separadas: Eventos, Ligas, Projetos · 4 piloto só Unijorge · 5 aprovador como papel · 6 prestador só aluno/ex-aluno · 7 carga fria trocada, nada em produção sem "sim" · 8 auditoria de CPF/telefone/matrícula e atualização de Termos/Privacidade · 9 conteúdo só para logados do campus.

## 10. Pontos que eu assumi (confirmar)
a) Qualquer aluno verificado cria evento (com limites); só entidade aprovada publica seletivo/vaga.
b) Ex-aluno é aprovado manualmente por aprovador (sem e-mail institucional).
c) "Serviços" fica como terceira área, depois de Ligas e Projetos (não estava na lista de áreas da decisão 3).
d) Uma tabela `entidades` para ligas e projetos, com telas e fluxos separados.
