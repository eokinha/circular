# Mundinho Universitário (M.U) — Fase 0: especificação (revisão 2, 2026-12-18)

Status: **proposta para aprovação**. Nenhum código de funcionalidade, migração ou ação em produção foi feito.
Base: `main` em 885b025 (Circular). Decisões do Lucas de 2026-12-18 (resumo no fim).
Convenção: o modelo segue o padrão atual do repo (nomes em português, RLS por campus, escrita só por RPC,
`GRANT` de coluna mínimo como na migração 18, migração nova numerada em `db/migrations/`).

**O que mudou na revisão 2:** domínio definido (`mundinho.eokinha.com.br`); só **entidades** (ligas e projetos aprovados) publicam eventos, seletivos e vagas, e alunos não criam evento; acesso só de **aluno com e-mail institucional**, ex-aluno saiu do escopo; Serviços virou terceira área própria; confirmada a tabela única `entidades` com campo `tipo`.

## 1. Escopo do MVP (Fases 0 a 2)

| Área no app | O que é | Quem publica | Fase |
|---|---|---|---|
| **Eventos** | agenda do campus | **só entidade ativa** (liga ou projeto aprovado), pelos membros que a administram | 1 |
| **Ligas** | perfis de ligas acadêmicas + processos seletivos | membros gestores da liga (aprovada) | 1 (perfil) e 2 (seletivos) |
| **Projetos** | perfis de projetos (extensão, pesquisa, social...) + vagas | membros gestores do projeto (aprovado) | 1 (perfil) e 2 (vagas) |
| **Mercado** | o comércio atual (lojas/produtos), sem funções novas | aluno verificado | já existe |
| **Serviços** | prestadores de serviço, área própria (terceira área, depois de Ligas e Projetos) | aluno prestador aprovado | 3 (modelado aqui, construído depois) |

Cada área tem tela e fluxo próprios (itens 4 e 5). Todo conteúdo é visível só para **alunos logados do campus** (decisão 9).
Piloto: **só Unijorge** (decisão 4). As demais instituições continuam fechadas (`dominios` vazio, migração 32).

Consequência da regra "só entidade publica": o perfil de entidade e a aprovação precisam existir **na Fase 1**, junto de Eventos
(sem liga aprovada não há evento). Por isso a Fase 1 ficou maior (item 8).

## 2. Papéis

Só existe um tipo de pessoa na plataforma: **aluno com e-mail institucional** do campus (como a migração 19 já faz: o domínio do e-mail define o campus).
Ex-aluno **saiu do escopo**; não há coluna `vinculo` nem fluxo de aprovação de vínculo. Quem perder o e-mail institucional perde o acesso; isso segue o comportamento de hoje.

| Papel | Onde vive | Como se obtém | Pode |
|---|---|---|---|
| Visitante | — | — | ver só a página de apresentação |
| Aluno | `usuarios` + e-mail do campus confirmado | cadastro com e-mail institucional (como hoje) | ler tudo do campus, "vou" / "tenho interesse" / "quero participar", conversar, denunciar, anunciar no Mercado, **pedir a criação de uma liga ou projeto** |
| Gestor de entidade | `entidade_membros.papel = 'gestor'` | quem pede a entidade vira o primeiro gestor; gestores adicionam outros | administrar o perfil, adicionar/remover membros, publicar eventos, seletivos e vagas, ver quem pediu para participar |
| Membro de entidade | `entidade_membros.papel = 'membro'` | convite aceito (opt-in) | aparecer no perfil da entidade; **não publica** |
| Prestador | `prestadores` (Fase 3) | aluno com e-mail institucional, aprovado | publicar serviço |
| **Aprovador** | `papeis_sistema.papel = 'aprovador'` | concedido por admin (RPC), revogável | aprovar/reprovar entidades e prestadores, com motivo |
| Admin | `usuarios.is_admin` (já existe) | definido no banco | tudo do aprovador + moderação atual + conceder/revogar papéis |
| Moderador de campus | `papeis_sistema.papel = 'moderador_campus'` | futuro (Fase 5) | moderar denúncias do próprio campus |

O papel de aprovador é **dado em tabela, não nome fixo no código** (decisão 5). `is_admin` implica aprovador.
Toda concessão fica registrada (quem, quando, revogação). "Administrado pelos próprios membros" = gestores da entidade
mandam no perfil; a plataforma só interfere por aprovação inicial, denúncia e moderação.

## 3. Modelo de dados proposto (Fase 1 e 2)

Reaproveita: `instituicoes` (campus), `usuarios`, `denuncias`, moderação de texto (Vettly), `produtos/lojas` (Mercado).

```
instituicoes (já existe) ── campus = mundinho
usuarios (já existe)  sem coluna nova (acesso = e-mail do campus)
papeis_sistema        usuario_id, papel ('aprovador'|'moderador_campus'), instituicoes_id NULL = todos,
                      concedido_por, concedido_em, revogado_em

entidades             id, instituicoes_id, tipo ('liga'|'projeto'), nome, slug, descricao, curso_ou_area,
                      avatar_url, capa_url, contato_publico (instagram/site), status
                      ('pendente'|'ativa'|'pausada'|'reprovada'), motivo_moderacao,
                      aprovado_por, aprovado_em, criado_por, criado_em
                      -- campos só de liga: area_academica ; só de projeto: categoria_projeto, orientador
                      -- (colunas anuláveis + CHECK por tipo; sem jsonb)
entidade_membros      entidade_id, usuario_id, papel ('gestor'|'membro'), status ('convidado'|'ativo'),
                      exibir_no_perfil (bool, padrão false), criado_em

publicacoes (base)    id, instituicoes_id, entidade_id NOT NULL, autor_id (membro gestor que publicou),
                      tipo ('evento'|'aviso'|'seletivo'|'vaga'), titulo, descricao,
                      imagem_url, status ('rascunho'|'publicada'|'encerrada'|'removida'),
                      publicada_em, expira_em, criado_em
  eventos             publicacao_id PK, inicio_em, fim_em, modalidade ('presencial'|'online'|'hibrido'),
                      local_texto, link_externo, vagas NULL, categoria_evento
  seletivos           publicacao_id PK  (tipo 'seletivo', só entidade tipo liga): inscricao_ate, requisitos, link_inscricao, etapas
  vagas_projeto       publicacao_id PK  (tipo 'vaga', só entidade tipo projeto): funcao, requisitos, carga_horaria_semanal,
                      remunerada (bool), prazo
interesses_publicacao publicacao_id, usuario_id, tipo ('vou'|'tenho_interesse'|'quero_participar'), criado_em
                      UNIQUE (publicacao_id, usuario_id, tipo)  — sem lista pública de nomes

prestadores (Fase 3)  usuario_id, instituicoes_id, categoria, descricao, faixa_preco_texto, status
                      ('pendente'|'ativo'|'pausado'|'reprovado'), aprovado_por, aprovado_em
```

Decisões de modelagem:
- **`entidade_id NOT NULL` em toda publicação**: como só entidades publicam, aluno nenhum cria `publicacao` direto. A RPC de criar exige que o chamador seja gestor **ativo** de entidade **ativa**.
- **Uma base + tabelas 1:1 por tipo** (em vez de uma tabela gigante ou 4 tabelas soltas): RLS, denúncia, expiração e busca ficam num lugar só; colunas tipadas por tipo.
- **Campus em toda linha** (`instituicoes_id` copiado da entidade na criação, imutável): RLS é `instituicoes_id = campus do aluno`, igual ao padrão da migração 19. Fora do campus: só leitura por link, via RPC, como hoje.
- **Escrita só por RPC** com validação (papel, limites, expiração) e `REVOKE` para `anon`; coluna nova lida/gravada pelo cliente recebe `GRANT` de coluna.
- **Tipo de publicação x tipo de entidade** (seletivo só em liga, vaga só em projeto) não cabe em `CHECK` de uma tabela só, porque cruza duas tabelas. Fica garantido na RPC e por um `TRIGGER` de segurança em `seletivos` e `vagas_projeto`.
- **Expiração**: evento passa a `encerrada` depois de `fim_em` (ou `inicio_em` + 1 dia); seletivo e vaga ao fim do prazo; sem prazo, 60 dias (igual ao Mercado). Job de limpeza como o das RPCs de vencimento atuais.
- **Entidade pausada, reprovada ou suspensa** esconde as publicações dela (RLS olha `entidades.status = 'ativa'`).
- **Chat**: `conversas` hoje exige `produto_id/loja_id/comprador/vendedor`. Para "quero participar" e contato com prestador, a tabela precisa de um contexto genérico (`contexto_tipo` + `contexto_id`, mantendo `produto_id` para o Mercado). É a única mudança em tabela existente; fica na Fase 2.
- **Mercado**: sem alteração de esquema. Entra no feed por consulta própria, não por cópia.

### Ligas e projetos na mesma tabela `entidades` (confirmado)
Sim: uma tabela, campo `tipo`, **telas e fluxos separados** (diretório, perfil e painel de liga diferentes dos de projeto).
Motivo técnico contra: **nenhum que bloqueie**. Pontos de atenção: (1) as colunas exclusivas de cada tipo ficam anuláveis, com `CHECK` por tipo, o que é aceitável com 2 tipos e poucos campos; (2) a regra "seletivo só em liga, vaga só em projeto" precisa de `TRIGGER` (item acima); (3) se no futuro os dois tipos divergirem muito (ex.: liga com mensalidade), dá para separar em tabelas filhas `ligas`/`projetos` 1:1 sem quebrar a API, porque o app fala com RPCs. Vantagens: aprovação, membros, denúncia, busca e RLS escritos uma vez só.

## 4. Tipos de post por área e fluxos

### Eventos (Fase 1)
- Tipo: `evento`. **Quem cria:** gestor ativo de uma entidade ativa (liga ou projeto). Aluno comum **não cria evento**; ele vê, marca "vou", salva, compartilha e denuncia.
- Limites iniciais propostos (ajustáveis): 10 eventos ativos por entidade e 5 criações por dia por entidade.
- Fluxo: rascunho → publicada (filtro Vettly no título/descrição; `block` não publica, `flag` vai para a fila do admin, como em `moderacao.ts`) → encerrada automático.
- Todo evento mostra a entidade que o publicou (selo e link para o perfil).
- Telas: lista por data (próximos, esta semana, por categoria), página do evento, painel "Eventos da minha entidade" para gestores.

### Ligas (Fase 1 perfil, Fase 2 seletivos)
- Entidade `tipo = liga`; posts: `aviso` (texto curto), `evento` e `seletivo` (período de inscrição, requisitos, link).
- Fluxo: aluno pede a liga (cadastro com nome, descrição, contato, comprovação de que representa a liga) → **pendente** → aprovador aprova/reprova com motivo → ativa. Só então publica.
- Ações do aluno: seguir a liga, "quero participar" do seletivo (abre chat com o gestor), denunciar.
- Telas: diretório de ligas, perfil da liga (sobre, membros que optaram por aparecer, seletivos abertos, próximos eventos), painel do gestor (membros, publicações).

### Projetos (Fase 1 perfil, Fase 2 vagas)
- Entidade `tipo = projeto`; posts: `novidade` (aviso), `evento` e `vaga` (função, requisitos, carga horária, remunerada ou não, prazo).
- Mesmo fluxo de aprovação. Diferença: foco em **vagas abertas** e categoria do projeto (extensão, pesquisa, social, cultural, empreendedorismo).
- Telas: diretório de projetos com filtro "tem vaga aberta", perfil do projeto, painel do gestor.

### Serviços (Fase 3, área própria, só modelada)
- Perfil de prestador (categoria, descrição, faixa de preço em texto livre), criado por **aluno com e-mail institucional**; **pendente** até aprovação.
- Menu próprio ("Serviços"), separado de Mercado, Ligas e Projetos.
- Contato só pelo chat; avaliações reaproveitam `avaliacoes` (hoje presas a loja: generalizar na Fase 3).

### Mercado (já existe)
- Sem funções novas. Vira aba do mesmo menu. Os 180 anúncios da carga fria vencem sozinhos em 30/12 (decisão do Lucas); ver `acoes-que-precisam-de-sim.md` e `conteudo-inicial-proposto.md`.

## 5. Moderação e antiabuso (valem para todas as áreas)
- Texto passa por Vettly antes de publicar (reuso de `src/lib/moderacao.ts`; ampliar `TipoModerado`).
- Denúncia nova do tipo `publicacao` e `entidade` na fila de `/admin/denuncias`.
- Criar entidade: limite de 2 pedidos pendentes por aluno; conta com menos de 24 h não pede entidade; links externos só no campo próprio; aviso fixo "não pague adiantado" no Mercado.
- Entidade e prestador **pendentes** não aparecem no diretório. Reprovação sempre com motivo visível ao autor.
- A publicação pertence à **entidade**: se o gestor perder o papel ou a conta for suspensa (migração 27), o que já foi publicado continua no ar e só quem foi suspenso deixa de poder publicar. Para tirar conteúdo do ar, pausa-se a entidade ou remove-se a publicação (denúncia/admin).
- Entidade sem nenhum gestor ativo fica `pausada` automaticamente e entra na fila do aprovador.

## 6. Dados pessoais (LGPD) no novo modelo
- Nenhum dado novo sensível. `interesses_publicacao` guarda o vínculo usuário–post só para contar e para o gestor de uma vaga/seletivo ver quem **pediu** para participar; "vou" é só contador.
- Nome de membro no perfil da entidade só com `exibir_no_perfil = true` (opt-in).
- Conteúdo só para logados do campus; sem indexação por buscadores.
- Termos e Privacidade precisam citar: entidades, eventos, prestadores, interesses, retenção de publicações encerradas (proposta: 12 meses depois de encerrar, depois anonimiza o autor) e a base legal de cada uso. Revisão jurídica antes de divulgar.
- CPF/telefone/matrícula: ver `auditoria-dados-pessoais.md` (inclui o resultado da contagem no banco, só totais).

## 7. Marca, domínio e hospedagem (decisão 1) — inventário, sem executar

**Domínio novo definido: `mundinho.eokinha.com.br`.** O Lucas faz o ajuste de DNS na Cloudflare.

### Onde o site roda de verdade (conferido só por leitura em 2026-12-18)
| Fonte | O que mostrou |
|---|---|
| Vercel | projeto `circular` (`prj_jmPpDUIE71twEmNsKWL6EYgsHfvF`, time do Lucas) com 2 domínios verificados: `circular.eokinha.com.br` e `mercadinho-universitario.vercel.app` |
| Cloudflare (zona `eokinha.com.br`) | `circular` é um `CNAME` apontando para `34dd37eea180ece7.vercel-dns-017.com`, proxied (nuvem laranja) |
| Coolify | **0 aplicações** e **0 recursos** achados por "circular" ou "eokinha" |

Conclusão: **o site roda na Vercel; o Coolify não hospeda este site.** O Coolify do Lucas pode servir a outros projetos, mas não aparece
nada deste lado. Se o Lucas esperava o Mundinho no Coolify, é uma decisão nova de mudar de hospedagem (não está no plano).

### O que precisa mudar para o novo domínio (nada executado)
1. **Vercel:** adicionar `mundinho.eokinha.com.br` ao projeto (mantendo `circular.eokinha.com.br` ativo no começo). A Vercel mostra o valor exato do DNS na hora; hoje o domínio atual usa um `CNAME` próprio do projeto.
2. **Cloudflare (Lucas):** criar o registro `mundinho` com o valor que a Vercel indicar. Sugestão: deixar **sem proxy (nuvem cinza)** até a Vercel emitir o certificado e, só depois, decidir se liga o proxy (o `circular` atual está com proxy ligado).
3. **Código:** trocar o host fixo `circular.eokinha.com.br` em `next.config.ts` e `src/pages/_app.tsx` (AdSense só nesse host), `src/lib/suporte.ts` e `public/ads.txt`; metadados da home citam `mercadinho-universitario.vercel.app`.
4. **E-mail:** remetente `Circular <nao-responda@eokinha.com.br>` (`src/lib/email-resend.ts`) e `suporte@eokinha.com.br`: o domínio-raiz não muda, então **SPF/DKIM do Resend continuam valendo**; muda só o nome exibido. Templates do Supabase Auth (`db/emails/*.html`) e a **URL do site / URLs de redirecionamento do Supabase Auth** precisam incluir o domínio novo.
5. **Redirecionamento:** quando o novo estiver no ar, o domínio antigo vira redirect 308 para o novo (decisão sua, depois).
6. **Repositório e projeto Vercel:** renomear `eokinha/circular` e o projeto `circular` é ação separada (A3/A4); o nome do repo não afeta o domínio.

### Texto na tela
Ocorrências da palavra "Circular" para trocar por "Mundinho Universitário (M.U)": ~185 linhas em 75 arquivos
(maiores: `src/lib/titulos.ts`, `faq.ts`, `termos.tsx`, `login.tsx`, `suporte.ts`, `Navbar`, `Logo`, `Footer`, 3 e-mails em `db/emails/`, docs). `package.json` ainda se chama `circular`.
A troca de **texto na tela** é código e entra em branch (Fase 1, primeiro PR). Domínio, repositório, Vercel, e-mail e Supabase dependem de "sim" (ver `acoes-que-precisam-de-sim.md`).

## 8. Plano resumido de entrega (estimativa, ajustada à regra "só entidade publica")

| Fase | Entrega | Esforço |
|---|---|---|
| 0 | esta especificação, auditoria, lista de "sins", proposta de conteúdo | feito |
| 1 | marca na tela + menu por áreas + **entidades (cadastro, aprovação, painel do gestor)** + Eventos + Mercado como aba | 8–11 dias |
| 2 | seletivos (ligas) e vagas (projetos), diretórios com filtros, chat com contexto genérico | 4–6 dias |
| 3 | Serviços (aluno prestador, aprovação, chat) | 4–6 dias |

## 9. Decisões do Lucas incorporadas
1 nome trocado na tela, domínio `mundinho.eokinha.com.br`, repo depois com "sim" por ação · 2 Mercado como aba, sem novidade · 3 áreas separadas: Eventos, Ligas, Projetos (+ Serviços como terceira área) · 4 piloto só Unijorge · 5 aprovador como papel · 6 prestador só aluno com e-mail institucional · 7 carga fria vence sozinha em 30/12; conteúdo novo só real e aprovado antes · 8 auditoria de CPF/telefone/matrícula e atualização de Termos/Privacidade · 9 conteúdo só para logados do campus · 10 **só entidades criam evento, seletivo e vaga; cada entidade tem perfil administrado pelos próprios membros** · 11 **acesso só de aluno com e-mail institucional; ex-aluno fora do escopo** · 12 ligas e projetos na mesma tabela `entidades` com campo `tipo`, telas separadas.

## 10. Pontos que eu assumi (confirmar)
a) **Projetos também publicam eventos**, não só ligas ("só entidades (ligas)" na mensagem; entendi entidade = liga ou projeto). Se for só liga, o evento de projeto sai e a Fase 1 diminui.
b) **Quem pede a criação** de uma entidade é qualquer aluno verificado; ele vira o primeiro gestor depois da aprovação do aprovador, que confere a comprovação de que representa a liga/projeto.
c) Gestor administra; membro só aparece no perfil (opt-in) e **não publica**.
d) Limites iniciais de 10 eventos ativos e 5 criações por dia por entidade (ajustáveis).
e) Quem será o(s) **aprovador(es)** (hoje assumo o Lucas, via `is_admin`).
