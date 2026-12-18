# Curtidas e comentários no feed do Mundinho

Estado: **migração 38 (`db/migrations/38_curtidas_comentarios_feed.sql`) aplicada no Supabase de produção em 18/12/2026 a pedido do Lucas, depois de testada numa transação desfeita; telas prontas no código. Desfazer: `docs/mundinho/rollback-38.sql`.**
Enquanto a 38 não estiver no banco, o feed funciona como antes e os botões de curtir e comentar simplesmente não aparecem (a consulta de contagens falha em silêncio).
Ligada à home B (`home-b-spec.md`): o feed "Novidades do campus" ganha interação, mas o conteúdo continua controlado.

## Decisões do Lucas

| Pergunta | Resposta |
|---|---|
| Quem publica no feed? | Só conteúdo controlado: eventos, vagas e afins vindos das entidades (liga, núcleo, projeto). **Aluno não cria post.** |
| O que o aluno faz? | **Curte e comenta.** |
| Comentário aparece quando? | **Na hora**, com denúncia (e ocultação por denúncia). |
| Quais itens na v1? | **Eventos e vagas** (tabela `publicacoes`). Ligas novas e serviços ficam sem interação por enquanto. |
| Banco | **Fica no Postgres/Supabase** (sem Firebase): relações, RLS por campus e moderação já existem. |

## Regras

- Só aluno **ativo** e do **mesmo campus** da publicação interage (`exigir_aluno_ativo` + `publicacao_visivel`). Visitante não vê nem chama nada.
- Só publicação **publicada**, tipo `evento` ou `vaga`.
- **Curtida:** uma por aluno e publicação; curtir de novo não duplica. Ninguém lê a lista de quem curtiu, só a contagem e se **eu** curti.
- **Comentário:** 1 a 500 caracteres, **sem link**, 30 por aluno por dia, 10 segundos entre um e outro. Sem foto, sem resposta em árvore (lista simples, mais novo primeiro, 20 por vez).
- **Nome exibido** do autor: o mesmo nome público que já aparece nas perguntas dos anúncios (`lojas.nome`).
- **Moderação**
  - Autor apaga o próprio comentário.
  - Admin, aprovador do campus e **responsável da entidade** ocultam comentários nas publicações da própria entidade.
  - Qualquer aluno denuncia (10 por dia, não denuncia o próprio). **3 denúncias abertas de alunos diferentes ocultam o comentário sozinho** até alguém revisar.
  - A denúncia guarda uma cópia do texto, para existir prova mesmo se o autor apagar.
- Conta bloqueada: os comentários dela somem da lista e ela não interage.
- Item **fictício** aceita curtida e comentário (para testar). `docs/mundinho/remover-ficticios.sql` apaga tudo em cascata.

## Banco (migração 38, aplicada)

| Tabela | Para quê | Acesso direto |
|---|---|---|
| `curtidas_publicacao` | (publicação, aluno) | nenhum |
| `comentarios_publicacao` | texto, status `publicado`/`oculto`, quem ocultou | nenhum |
| `denuncias_comentario_publicacao` | fila de denúncias, com cópia do texto | nenhum |

Tudo passa por funções `SECURITY DEFINER`, liberadas só para `authenticated`:
`curtir_publicacao`, `interacoes_das_publicacoes` (contagens de até 60 itens numa chamada), `comentar_publicacao`, `comentarios_da_publicacao`, `excluir_meu_comentario_publicacao`, `ocultar_comentario_publicacao`, `denunciar_comentario_publicacao`.

Desfazer: `docs/mundinho/rollback-38.sql` (apaga as 3 tabelas e as funções; apaga as curtidas e comentários gravados).

## Telas (depois da migração aplicada)

- `CardEvento` e `CardVaga` no feed ganham um rodapé: botão **Curtir** (coração, com contagem) e **Comentar** (balão, com contagem). Alvo de toque de 44px, `aria-pressed` no curtir.
- Curtir: atualiza na hora na tela e confirma no servidor; se falhar, volta o estado e avisa.
- Comentar: abre a lista **no próprio card** (sem trocar de página), com campo de texto (contador de 500) e botão principal "Comentar". "Ver mais comentários" busca os próximos 20. Cada comentário tem "Denunciar" (de outros) ou "Apagar" (meu), e "Ocultar" para o moderador.
- Contagens do feed vêm de **uma** chamada `interacoes_das_publicacoes` por página de 20.
- Os carrosséis da home **não** ganham curtida nem comentário (só o feed).

## O que já está no código (branch `feat/interacoes-feed`)

- `src/lib/interacoes.ts` (lógica pura, 14 testes novos em `__tests__/interacoes.test.ts`): mapeamento das respostas do banco, curtida otimista e idempotente, validação do comentário (mesmas regras do banco), rótulos, tempo relativo, mensagens de erro.
- `src/lib/interacoes-queries.ts`: chamadas às 7 funções da migração 38 (contagens em pedaços de 60).
- `src/components/home/BarraInteracao.tsx` (Curtir e Comentar com contagens) e `ComentariosPublicacao.tsx` (lista de 20 em 20, comentar, apagar, denunciar com motivo, ocultar para moderador).
- `CardEvento` e `CardVaga` aceitam `rodape`; `CardFeed` só coloca a barra quando o banco devolveu as contagens; `FeedHome` pede as contagens de cada página de itens (uma chamada).
- Testado no banco (transação desfeita, com alunos e publicação fictícios): curtir duas vezes sem duplicar, contagens, comentar, bloqueio de 2 comentários seguidos, de link, de texto vazio e de publicação inexistente, listar, não denunciar o próprio, denúncia duplicada ignorada, apagar o próprio, `anon` sem acesso a nada, `authenticated` sem acesso direto às tabelas. Achado e corrigido: `lojas.nome` é `varchar`, a função de listar precisou de `::text`.
- Não confere ainda: o visual logado e o fluxo completo pelo navegador (ocultar por moderador e ocultar automático com 3 denúncias não foram exercitados).

## Pendências e riscos (honestos)

1. **Backup:** a migração só cria tabelas e funções novas (nada existente mudou), e o desfazer está em `rollback-38.sql`. Conferir backup/PITR do Supabase segue pendente com o Lucas.
2. **Fila de denúncias do admin:** as denúncias novas ficam em tabela própria. A tela de admin de hoje (`admin_listar_denuncias`) **não** as mostra ainda; precisa de uma função/tela de admin (ou unificar com a tabela `denuncias`, o que altera função existente).
3. **Filtro de link** é uma expressão simples (`http://`, `www.`, `.com`, `.br`): pode barrar texto legítimo e deixar passar disfarce. Ajustável depois de ver o uso real.
4. **LGPD:** comentário é dado pessoal do aluno. Falta prever no texto da Política de Privacidade (revisão jurídica já pendente) e definir retenção dos comentários ocultos/denunciados.
5. **Notificar** o responsável da entidade sobre comentário novo ou denúncia: fora da v1.
6. **Ordem de entrega:** (a) testar e aplicar a 38 com "sim", (b) funções de consulta em `src/lib`, com testes, (c) componentes, (d) preview para o Lucas validar logado.
