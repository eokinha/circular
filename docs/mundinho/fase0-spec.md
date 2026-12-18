# Mundinho Universitário (M.U) — Fase 0: especificação (revisão 5, 2026-12-18)

**O que mudou na revisão 5:** NITE é **núcleo**, não liga: `entidades.tipo` aceita `'liga' | 'projeto' | 'nucleo'`; núcleo publica só **eventos** por enquanto (sem seletivo e sem vaga). As migrações reais são a **36** (`36_entidades_base`) e a **37** (`37_publicacoes_eventos`), já aplicadas em produção em 2026-12-18 (onde este documento diz "37/38", leia 36/37). Carga inicial feita (`seed-inicial.sql`); marca e host trocados no código.

Status: **proposta para aprovação**. Nenhum código de funcionalidade, migração ou ação em produção foi feito.
Base: `main` em 885b025 (Circular). Decisões do Lucas de 2026-12-18 (resumo no fim).
Convenção: o modelo segue o padrão atual do repo (nomes em português, RLS por campus, escrita só por RPC,
`GRANT` de coluna mínimo como na migração 18, migração nova numerada em `db/migrations/`).

**O que mudou na revisão 4:** seletivo só de liga e vaga só de projeto, **confirmado**; o Lucas é o responsável inicial de LACITE e NITE; dados que faltam de entidade real ficam com a marca **[Temporário]** em toda tela; os eventos "Lacite Opening" e "Carrer Day by Lacite" e os projetos A e B entram como **exemplos [Fictício]**; domínio `mundinho.eokinha.com.br` adicionado ao projeto na Vercel (ver item 7, com um **alerta sobre o domínio antigo**).

**O que mudou na revisão 3:** projetos publicam eventos como as ligas (seletivo continua só de liga e vaga só de projeto); qualquer aluno verificado pede a criação de uma entidade, informa o contato do coordenador e anexa a comprovação, guardados em **área privada** com prazo de retenção; quem pede vira **responsável** e pode adicionar membros e outros responsáveis (todos aceitam o convite); **sem limites** de eventos ou criações por dia (removidos 10/5); aprovação e reprovação **sempre com motivo registrado**; aprovador inicial é o Lucas (`is_admin`); entidades **fictícias** passam a ter marca obrigatória em toda tela; evento pode existir como rascunho com data/local pendentes.

**O que mudou na revisão 2:** domínio definido (`mundinho.eokinha.com.br`); só **entidades** (ligas e projetos aprovados) publicam eventos, seletivos e vagas, e alunos não criam evento; acesso só de **aluno com e-mail institucional**, ex-aluno saiu do escopo; Serviços virou terceira área própria; confirmada a tabela única `entidades` com campo `tipo`.

## 1. Escopo do MVP (Fases 0 a 2)

| Área no app | O que é | Quem publica | Fase |
|---|---|---|---|
| **Eventos** | agenda do campus | **só entidade ativa** (liga ou projeto aprovado), pelos responsáveis dela | 1 |
| **Ligas** | perfis de ligas acadêmicas + eventos + processos seletivos | responsáveis da liga (aprovada) | 1 (perfil e eventos) e 2 (seletivos) |
| **Projetos** | perfis de projetos (extensão, pesquisa, social...) + eventos + vagas | responsáveis do projeto (aprovado) | 1 (perfil e eventos) e 2 (vagas) |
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
| Aluno | `usuarios` + e-mail do campus confirmado | cadastro com e-mail institucional (como hoje) | ler tudo do campus, "vou" / "tenho interesse" / "quero participar", conversar, denunciar, anunciar no Mercado, **pedir a criação de uma liga ou projeto** (qualquer aluno verificado) |
| **Responsável** da entidade | `entidade_membros.papel = 'responsavel'` | **quem pede a entidade já vira responsável** (a entidade só publica depois de aprovada); outros alunos viram responsáveis por convite aceito | administrar o perfil, convidar membros e outros responsáveis, remover membros, publicar eventos e, conforme o tipo, seletivos (liga) ou vagas (projeto), ver quem pediu para participar |
| Membro de entidade | `entidade_membros.papel = 'membro'` | convite do responsável **aceito pelo aluno** (opt-in) | só aparece no perfil da entidade, e só se aceitou; **não publica** |
| Prestador | `prestadores` (Fase 3) | aluno com e-mail institucional, aprovado | publicar serviço |
| **Aprovador** | `papeis_sistema.papel = 'aprovador'` | concedido por admin (RPC), revogável; **no início, o Lucas** (já coberto por `is_admin`) | aprovar/reprovar entidades e prestadores, **sempre registrando o motivo**; ver a comprovação e o contato do coordenador |
| Admin | `usuarios.is_admin` (já existe) | definido no banco | tudo do aprovador + moderação atual + conceder/revogar papéis |
| Moderador de campus | `papeis_sistema.papel = 'moderador_campus'` | futuro (Fase 5) | moderar denúncias do próprio campus |

O papel de aprovador é **dado em tabela, não nome fixo no código** (decisão 5). `is_admin` implica aprovador.
Toda concessão fica registrada (quem, quando, revogação). "Administrado pelos próprios membros" = os **responsáveis** da entidade
mandam no perfil; a plataforma só interfere por aprovação inicial, denúncia e moderação.
Convite para membro ou responsável **só vale quando o aluno convidado aceita** (ninguém vira responsável ou aparece num perfil sem querer).

## 3. Modelo de dados proposto (Fase 1 e 2)

Reaproveita: `instituicoes` (campus), `usuarios`, `denuncias`, moderação de texto (Vettly), `produtos/lojas` (Mercado).

```
instituicoes (já existe) ── campus = mundinho
usuarios (já existe)  sem coluna nova (acesso = e-mail do campus)
papeis_sistema        usuario_id, papel ('aprovador'|'moderador_campus'), instituicoes_id NULL = todos,
                      concedido_por, concedido_em, revogado_em

entidades             id, instituicoes_id, tipo ('liga'|'projeto'|'nucleo'), nome, slug, descricao, curso_ou_area,
                      avatar_url, capa_url, contato_publico (instagram/site), status
                      ('pendente'|'ativa'|'pausada'|'reprovada'), motivo_moderacao,
                      aprovado_por, aprovado_em, criado_por, criado_em
                      -- campos só de liga: area_academica ; só de projeto: categoria_projeto, orientador
                      -- (colunas anuláveis + CHECK por tipo; sem jsonb)
                      ficticio (bool, padrão false)  -- exemplo/teste: ver "Conteúdo marcado"
                      dados_temporarios (bool, padrão false)  -- dados reais ainda não informados: ver "Conteúdo marcado"
entidade_membros      entidade_id, usuario_id, papel ('responsavel'|'membro'), status ('convidado'|'ativo'|'recusado'),
                      exibir_no_perfil (bool, padrão false; só vira true com o aceite), convidado_por, criado_em
entidade_solicitacoes entidade_id, solicitante_id, coordenador_nome, coordenador_contato,
                      comprovacao_path (arquivo no bucket PRIVADO), comprovacao_tipo, enviado_em,
                      reter_ate, apagado_em   -- dados pessoais: ver item 6
entidade_decisoes     entidade_id, decisao ('aprovada'|'reprovada'|'pausada'|'reativada'), motivo TEXT NOT NULL,
                      decidido_por, decidido_em, autoaprovada (bool)   -- só inserção (log), ninguém edita nem apaga

publicacoes (base)    id, instituicoes_id, entidade_id NOT NULL, autor_id (responsável que publicou), ficticio (bool, padrão false),
                      tipo ('evento'|'aviso'|'seletivo'|'vaga'), titulo, descricao,
                      imagem_url, status ('rascunho'|'publicada'|'encerrada'|'removida'),
                      publicada_em, expira_em, criado_em
  eventos             publicacao_id PK, inicio_em NULL, fim_em NULL, modalidade NULL ('presencial'|'online'|'hibrido'),
                      local_texto NULL, link_externo, vagas NULL, categoria_evento
                      CHECK (status <> 'publicada' OR inicio_em IS NOT NULL)  -- rascunho pode ter data/local pendentes
  seletivos           publicacao_id PK  (tipo 'seletivo', só entidade tipo liga): inscricao_ate, requisitos, link_inscricao, etapas
  vagas_projeto       publicacao_id PK  (tipo 'vaga', só entidade tipo projeto): funcao, requisitos, carga_horaria_semanal,
                      remunerada (bool), prazo
interesses_publicacao publicacao_id, usuario_id, tipo ('vou'|'tenho_interesse'|'quero_participar'), criado_em
                      UNIQUE (publicacao_id, usuario_id, tipo)  — sem lista pública de nomes

prestadores (Fase 3)  usuario_id, instituicoes_id, categoria, descricao, faixa_preco_texto, status
                      ('pendente'|'ativo'|'pausado'|'reprovado'), aprovado_por, aprovado_em
```

Decisões de modelagem:
- **`entidade_id NOT NULL` em toda publicação**: como só entidades publicam, aluno nenhum cria `publicacao` direto. A RPC de criar exige que o chamador seja **responsável ativo** de entidade **ativa**. **Sem limite numérico** de eventos ou criações por dia (decisão do Lucas).
- **Dados pendentes**: um evento pode ser salvo como `rascunho` com data, local e vagas vazios; o banco **não deixa publicar** sem data de início. Nada é preenchido por suposição.
- **Uma base + tabelas 1:1 por tipo** (em vez de uma tabela gigante ou 4 tabelas soltas): RLS, denúncia, expiração e busca ficam num lugar só; colunas tipadas por tipo.
- **Campus em toda linha** (`instituicoes_id` copiado da entidade na criação, imutável): RLS é `instituicoes_id = campus do aluno`, igual ao padrão da migração 19. Fora do campus: só leitura por link, via RPC, como hoje.
- **Escrita só por RPC** com validação (papel, limites, expiração) e `REVOKE` para `anon`; coluna nova lida/gravada pelo cliente recebe `GRANT` de coluna.
- **Tipo de publicação x tipo de entidade** (seletivo só em liga, vaga só em projeto) não cabe em `CHECK` de uma tabela só, porque cruza duas tabelas. Fica garantido na RPC e por um `TRIGGER` de segurança em `seletivos` e `vagas_projeto`.
- **Expiração**: evento passa a `encerrada` depois de `fim_em` (ou `inicio_em` + 1 dia); seletivo e vaga ao fim do prazo; sem prazo, 60 dias (igual ao Mercado). Job de limpeza como o das RPCs de vencimento atuais.
- **Entidade pausada, reprovada ou suspensa** esconde as publicações dela (RLS olha `entidades.status = 'ativa'`).
- **Aprovar, reprovar, pausar e reativar** passam por uma RPC que exige `motivo` não vazio e grava em `entidade_decisoes`. O motivo da reprovação aparece para quem pediu; o da aprovação fica interno.
- **Chat**: `conversas` hoje exige `produto_id/loja_id/comprador/vendedor`. Para "quero participar" e contato com prestador, a tabela precisa de um contexto genérico (`contexto_tipo` + `contexto_id`, mantendo `produto_id` para o Mercado). É a única mudança em tabela existente; fica na Fase 2.
- **Mercado**: sem alteração de esquema. Entra no feed por consulta própria, não por cópia.

### Criação de entidade: pedido, comprovação e dados privados
1. Qualquer aluno verificado abre o pedido: tipo (liga/projeto), nome, descrição, curso/área, contato público, **nome e contato do coordenador do curso** e **anexo com a comprovação de criação** (documento).
2. A entidade nasce `pendente` e o aluno já é **responsável** dela, mas nada dela aparece nem publica até ser aprovada.
3. O aprovador abre a comprovação, confere (e pode ligar para o coordenador; essa ação é dele, o sistema não contata ninguém), e **aprova ou reprova com motivo**.
4. Depois de ativa, o responsável convida outros alunos como membros ou responsáveis.

Armazenamento privado (nada disso é exibido publicamente em nenhuma tela):
- **Bucket novo e privado** no Supabase Storage (ex.: `comprovacoes-entidades`), **sem política de leitura pública** e sem política de leitura para `authenticated`. Os buckets atuais (`lojas`, `produtos`) são de imagens públicas e **não servem** para isso.
- Envio: o app pede uma URL de envio assinada por RPC/rota do servidor, no caminho `{solicitacao_id}/arquivo`; só o próprio solicitante envia, e só uma vez por pedido. Tipos aceitos: PDF, JPG e PNG, até 5 MB, conferindo o tipo real do arquivo (não só a extensão).
- Leitura: só **aprovador/admin**, por URL assinada **curta** (60 s) gerada no servidor depois de checar o papel. O solicitante vê apenas o status do pedido e o motivo da decisão.
- `entidade_solicitacoes` fica com RLS ligada, sem `SELECT` para o aluno comum; leitura só por RPC do aprovador.
- Cada abertura da comprovação por um aprovador gera um registro (quem, quando).

**Prazo de retenção proposto** (precisa constar na Política de Privacidade e passar por revisão jurídica):
| Situação | Documento e contato do coordenador são apagados |
|---|---|
| Pedido reprovado | 30 dias depois da decisão (tempo para o aluno contestar) |
| Entidade aprovada | 12 meses depois da aprovação (tempo para contestar uma aprovação indevida), depois o arquivo é apagado e os campos do coordenador são limpos |
| Entidade encerrada ou removida | 30 dias depois do encerramento |
| Pedido abandonado (sem decisão) | 90 dias depois do envio |
Um job de limpeza apaga o arquivo do bucket, limpa `coordenador_nome` e `coordenador_contato`, e preenche `apagado_em`. `entidade_decisoes` (motivo e decisão) **fica** sem dado pessoal do coordenador.

### Conteúdo marcado: fictício e temporário
Para mostrar como o app fica sem passar exemplo por coisa real, existem duas marcas, **sempre visíveis**:

| Marca | Onde fica | Significa | Como aparece |
|---|---|---|---|
| **[Fictício]** | `entidades.ficticio` e `publicacoes.ficticio` | o item é um exemplo inventado (projeto, evento, vaga) | selo "FICTÍCIO" e prefixo `[Fictício]` no título, em **toda tela** (diretório, perfil, evento, vaga, busca, compartilhamento) |
| **[Temporário]** | `entidades.dados_temporarios` | a entidade é real, mas faltam dados (descrição, contato, logo, responsável) e o que aparece é placeholder | selo "TEMPORÁRIO" no perfil; cada campo vazio mostra `[Temporário] ... a definir`; sem logo falso (usa ícone padrão) |

Regras comuns:
- Item fictício fica **fora** de notificações, de e-mails e de qualquer contagem pública; "vou" e "quero participar" ficam **desligados**; a marca é herdada por tudo que pertence ao item fictício.
- Um comando de admin (com "sim") remove **todos** os itens `ficticio = true` de uma vez.
- Só admin cria item fictício ou temporário (RPC de admin); aluno comum nunca marca essas colunas.
- Contato, logo e responsável **não são inventados**: se não foi informado nem achado em fonte pública verificável, o campo fica vazio com a marca.
- Entidade real **semeada pelo admin** (sem pedido do aluno) entra `ativa`, sem comprovação nem contato de coordenador, com registro em `entidade_decisoes` e motivo "carga inicial feita pelo admin". Quando o Lucas aprova um pedido **feito por ele mesmo**, o log marca `autoaprovada = true` para ficar auditável.
- Risco registrado: evento fictício dentro de uma liga real (LACITE) pode confundir. Mitigação: selo em toda tela, `[Fictício]` no título, sem "vou", e remoção em um comando; alternativa mais segura, se o Lucas preferir, é colocar os eventos de exemplo numa entidade `[Fictício]`.

### Ligas e projetos na mesma tabela `entidades` (confirmado)
Sim: uma tabela, campo `tipo`, **telas e fluxos separados** (diretório, perfil e painel de liga diferentes dos de projeto).
Motivo técnico contra: **nenhum que bloqueie**. Pontos de atenção: (1) as colunas exclusivas de cada tipo ficam anuláveis, com `CHECK` por tipo, o que é aceitável com 2 tipos e poucos campos; (2) a regra "evento nos dois tipos; seletivo só em liga; vaga só em projeto" precisa de `TRIGGER` (item acima) e é uma linha só para liberar seletivo ou vaga nos dois tipos, se o Lucas mudar de ideia; (3) se no futuro os dois tipos divergirem muito (ex.: liga com mensalidade), dá para separar em tabelas filhas `ligas`/`projetos` 1:1 sem quebrar a API, porque o app fala com RPCs. Vantagens: aprovação, membros, denúncia, busca e RLS escritos uma vez só.

## 4. Tipos de post por área e fluxos

### Eventos (Fase 1)
- Tipo: `evento`. **Quem cria:** responsável ativo de uma entidade ativa (liga **ou projeto**, mesmas capacidades). Aluno comum **não cria evento**; ele vê, marca "vou", salva, compartilha e denuncia.
- **Sem limite** de eventos ativos nem de criações por dia (decisão do Lucas). Proteção fica na aprovação da entidade, no filtro de texto, na denúncia e na opção de **pausar a entidade**; se houver abuso, limite entra depois.
- Fluxo: rascunho (pode ter data, local e vagas pendentes) → publicada (exige data de início; filtro Vettly no título/descrição; `block` não publica, `flag` vai para a fila do admin, como em `moderacao.ts`) → encerrada automático.
- Todo evento mostra a entidade que o publicou (selo e link para o perfil).
- Telas: lista por data (próximos, esta semana, por categoria), página do evento, painel "Eventos da minha entidade" para responsáveis.

### Ligas (Fase 1 perfil, Fase 2 seletivos)
- Entidade `tipo = liga`; posts: `aviso` (texto curto), `evento` e `seletivo` (período de inscrição, requisitos, link).
- Fluxo: aluno pede a liga (nome, descrição, contato, **coordenador do curso e comprovação**, ver acima) → **pendente** → aprovador aprova/reprova **com motivo registrado** → ativa. Só então publica.
- Ações do aluno: seguir a liga, "quero participar" do seletivo (abre chat com o responsável), denunciar.
- Telas: diretório de ligas, perfil da liga (sobre, membros que optaram por aparecer, seletivos abertos, próximos eventos), painel do responsável (membros, publicações).

### Projetos (Fase 1 perfil, Fase 2 vagas)
- Entidade `tipo = projeto`; posts: `novidade` (aviso), `evento` (igual ao da liga) e `vaga` (função, requisitos, carga horária, remunerada ou não, prazo).
- Mesmo fluxo de aprovação. Diferença: foco em **vagas abertas** e categoria do projeto (extensão, pesquisa, social, cultural, empreendedorismo).
- Telas: diretório de projetos com filtro "tem vaga aberta", perfil do projeto, painel do responsável.

### Serviços (Fase 3, área própria, só modelada)
- Perfil de prestador (categoria, descrição, faixa de preço em texto livre), criado por **aluno com e-mail institucional**; **pendente** até aprovação.
- Menu próprio ("Serviços"), separado de Mercado, Ligas e Projetos.
- Contato só pelo chat; avaliações reaproveitam `avaliacoes` (hoje presas a loja: generalizar na Fase 3).

### Mercado (já existe)
- Sem funções novas. Vira aba do mesmo menu. Os 180 anúncios da carga fria vencem sozinhos em 30/12 (decisão do Lucas); ver `acoes-que-precisam-de-sim.md` e `conteudo-inicial-proposto.md`.

## 5. Moderação e antiabuso (valem para todas as áreas)
- Texto passa por Vettly antes de publicar (reuso de `src/lib/moderacao.ts`; ampliar `TipoModerado`).
- Denúncia nova do tipo `publicacao` e `entidade` na fila de `/admin/denuncias`.
- Criar entidade: sem limite de eventos/criações por dia; mantida só a proteção da **fila do aprovador** (máximo 2 pedidos pendentes por aluno; sem pedir entidade com conta de menos de 24 h), que o Lucas pode vetar; links externos só no campo próprio; aviso fixo "não pague adiantado" no Mercado.
- Entidade e prestador **pendentes** não aparecem no diretório. Reprovação sempre com motivo visível ao autor.
- A publicação pertence à **entidade**: se o responsável perder o papel ou a conta for suspensa (migração 27), o que já foi publicado continua no ar e só quem foi suspenso deixa de poder publicar. Para tirar conteúdo do ar, pausa-se a entidade ou remove-se a publicação (denúncia/admin).
- Entidade sem nenhum responsável ativo fica `pausada` automaticamente (registrada em `entidade_decisoes` com motivo "sem responsável") e entra na fila do aprovador.
- Risco aceito: sem limite diário, um responsável mal-intencionado pode publicar muito; a resposta é denunciar e **pausar a entidade** (ação do aprovador, com motivo).

## 6. Dados pessoais (LGPD) no novo modelo
- Nenhum dado novo sensível. `interesses_publicacao` guarda o vínculo usuário–post só para contar e para o responsável por uma vaga/seletivo ver quem **pediu** para participar; "vou" é só contador.
- Nome de membro no perfil da entidade só com `exibir_no_perfil = true`, que só passa a valer **depois do aceite do convite** (opt-in).
- **Novos dados pessoais desta rodada:** (1) documento de comprovação de criação da entidade e (2) nome e contato do coordenador do curso (este é **terceiro**, que não é usuário e não consentiu no app). Ficam em bucket privado e tabela sem leitura pública, visíveis só ao aprovador, nunca exibidos em tela pública, com prazo de retenção (item 4) e acesso registrado. Finalidade: verificar que a liga/projeto existe antes de publicar. Base legal sugerida: legítimo interesse (prevenção a fraude), a confirmar na revisão jurídica. A Política de Privacidade precisa citar esses dois dados, a finalidade, o prazo e que o coordenador pode pedir a exclusão.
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

### Domínio novo: situação em 2026-12-18 (autorizado pelo Lucas)
- **Vercel:** `mundinho.eokinha.com.br` **adicionado** ao projeto `circular` e já `verified: true`; configuração sem conflito (`misconfigured: false`). Nenhum domínio foi removido.
- **Cloudflare (feito pelo Lucas, só lido por mim):** existe 1 `CNAME` `mundinho` → `34dd37eea180ece7.vercel-dns-017.com`, com proxy. Nada alterado por mim.
- **Verificação:** o nome resolve, `https://mundinho.eokinha.com.br/` e `/login` respondem **HTTP 200** servidos pela Vercel, com certificado válido na borda (emitido por Google Trust Services, vale até 2027-01-31). O texto ainda diz "Circular" porque a troca de marca é código (Fase 1).
- **ALERTA:** o registro que já existia para `circular` (mesmo ID) aparece agora com o nome `mundinho`, alterado em 2026-12-18 às 17:33 UTC. **`circular.eokinha.com.br` não resolve mais** (erro de DNS). Na Vercel o domínio antigo continua no projeto, mas sem DNS o endereço antigo está fora do ar. Para restaurar, falta **um novo CNAME `circular`** para o mesmo destino da Vercel (ação na Cloudflare, do Lucas, ou minha só com "sim"). Se a ideia era trocar de vez, o certo é um redirecionamento do antigo para o novo depois, não deixar o antigo sem resposta.

### O que precisa mudar para o novo domínio (nada executado além do que está acima)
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
| 1 | marca na tela + menu por áreas + **entidades (pedido com comprovação em bucket privado, aprovação com motivo, painel do responsável, convites com aceite, selo "fictício")** + Eventos + Mercado como aba | 10–13 dias |
| 2 | seletivos (ligas) e vagas (projetos), diretórios com filtros, chat com contexto genérico | 4–6 dias |
| 3 | Serviços (aluno prestador, aprovação, chat) | 4–6 dias |

## 9. Decisões do Lucas incorporadas
1 nome trocado na tela, domínio `mundinho.eokinha.com.br`, repo depois com "sim" por ação · 2 Mercado como aba, sem novidade · 3 áreas separadas: Eventos, Ligas, Projetos (+ Serviços como terceira área) · 4 piloto só Unijorge · 5 aprovador como papel · 6 prestador só aluno com e-mail institucional · 7 carga fria vence sozinha em 30/12; conteúdo novo só real e aprovado antes · 8 auditoria de CPF/telefone/matrícula e atualização de Termos/Privacidade · 9 conteúdo só para logados do campus · 10 **só entidades criam evento, seletivo e vaga; cada entidade tem perfil administrado pelos próprios membros** · 11 **acesso só de aluno com e-mail institucional; ex-aluno fora do escopo** · 12 ligas e projetos na mesma tabela `entidades` com campo `tipo`, telas separadas · 13 **projetos também publicam eventos (confirmado: seletivo só de liga, vaga só de projeto)** · 14 **qualquer aluno verificado pede entidade, com contato do coordenador e comprovação em área privada; quem pede vira responsável e convida membros/responsáveis** · 15 **responsável administra; membro só aparece se aceitar** · 16 **sem limites 10/5** · 17 **aprovador inicial: Lucas; aprovar e reprovar registram motivo** · 18 conteúdo inicial: ligas LACITE e NITE · 19 **busca pública autorizada; sem dado achado, placeholder `[Temporário]`; nunca inventar contato, logo ou responsável** · 20 **"Carrer Day by Lacite" está certo assim; ele e "Lacite Opening" entram como exemplos `[Fictício]`; projetos A e B fictícios** · 21 **responsável inicial das ligas: o Lucas** · 22 **domínio `mundinho.eokinha.com.br` autorizado na Vercel**.

## 10. Pontos que eu assumi (confirmar)
a) **Confirmado pelo Lucas:** projetos e ligas publicam **eventos**; **seletivo só de liga e vaga só de projeto**.
b) Convite de membro **e** de responsável só vale com o aceite do aluno convidado.
c) O pedido de entidade dá ao solicitante o papel de responsável já no pedido, mas **nada publica nem aparece** antes da aprovação.
d) Prazos de retenção da comprovação e do contato do coordenador (30 dias após reprovação, 12 meses após aprovação, 30 dias após encerrar, 90 dias se abandonado): proposta minha, a validar com revisão jurídica.
e) Mantive só a proteção da fila do aprovador (2 pedidos pendentes por aluno, conta com 24 h); se o Lucas quiser sem nenhuma, saem.
f) **Confirmado:** o nome é "Carrer Day by Lacite", como escrito.
g) Os eventos de exemplo ficam **dentro da LACITE** (liga real) com selo `[Fictício]`; se o Lucas achar arriscado, passam para uma entidade `[Fictício]`.
h) Como o Lucas será responsável de LACITE e NITE e também aprovador, a aprovação dele é **autoaprovação** registrada no log.
