# Home B do Mundinho: atalhos, carrosséis por seção e feed

Escolhida por Lucas (proposta B). Branch `feat/home-b`. Nada aqui vai para produção sem o "sim" dele.

Mote: **Mundinho: seu lugar no campus**. A marca é só texto (sem símbolo circular).

## 1. O que o visitante vê

Só a tela de entrada (`EntradaVisitante`): mote, frase de convite, botão **Entrar com e-mail da faculdade** (única ação em terracota), botão secundário **Criar conta** e a nota "Só para alunos com e-mail institucional".
Nenhuma consulta ao banco é feita para visitante (as tabelas novas nem têm acesso para `anon`). As páginas `/eventos`, `/ligas`, `/projetos` e `/servicos` mandam o visitante ao login (middleware e `contextoArea`).

## 2. A home do aluno logado, de cima para baixo

| # | Bloco | Conteúdo | "Ver todos" |
|---|-------|----------|-------------|
| 1 | Atalhos | Eventos, Ligas e Núcleos, Projetos, Serviços, Mercado (5 botões, nessa ordem) | n/a |
| 2 | Carrossel **Ligas e Núcleos** | ligas e núcleos ativos do campus, mais novos primeiro | `/ligas` |
| 3 | Carrossel **Eventos da semana** | eventos que começam nos próximos 7 dias, do mais próximo ao mais distante | `/eventos` |
| 4 | Carrossel **Projetos com vagas** | vagas abertas de projetos, mais recentes primeiro | `/projetos` |
| 5 | Carrossel **Serviços** | anúncios de alunos nas categorias de serviço, mais novos primeiro | `/servicos` |
| 6 | **Novidades do campus** (feed, estilo blog) | evento, vaga, nova liga/núcleo e serviço, misturados, numa coluna só | rolagem infinita |

O atalho Mercado leva a `/listagem` (anúncios de produtos, sem função nova).

### Regras
- **Bloco vazio some** (carrossel e feed). Se tudo estiver vazio, aparece uma mensagem com o botão "Ver o Mercado".
- **Carrossel: no máximo 10 itens** e link "Ver todos" no cabeçalho. A faixa rola por dentro da largura do conteúdo (`max-w-6xl`) e nunca passa da largura da página; em telas médias e grandes aparecem setas quando há mais de 4 cards.
- **Eventos da semana**: se não houver evento nos próximos 7 dias, o bloco vira **Próximos eventos** (os mais próximos, até 10), para não sumir à toa. Evento já passado nunca aparece.
- **Feed: 20 por página**, ordenado por **data de publicação** (mais novo primeiro). Paginação por cursor `(data, chave)`, sem repetir nem pular item. **Estilo blog: uma coluna só, na mesma largura dos carrosséis (`max-w-6xl`), com mais conteúdo surgindo conforme o aluno rola** (rolagem infinita: ao chegar perto do fim, o navegador busca os próximos 20). Se a busca falhar, aparece "Tentar de novo"; no fim aparece "Isso é tudo por enquanto". Evento no feed mostra capa (se houver) e descrição; em tela média ou maior a capa fica ao lado do texto. Serviço mantém largura limitada (foto quadrada).
- **Destaque de evento próximo**: na primeira página, até 3 eventos que começam em até 7 dias sobem para o topo (borda petróleo e etiqueta "Em breve"). Eles ocupam vagas dos 20 e não se repetem nas páginas seguintes.
- Data do item no feed: evento e vaga = `publicacoes.publicada_em`; liga/núcleo = `entidades.criado_em`; serviço = `produtos.criado_em`.
- Vaga com `prazo` vencido não aparece, mesmo que ainda esteja "publicada" no banco.
- Dado de teste mostra a etiqueta **Fictício** (ou **Temporário**), sem duplicar quando o título já tem "[Fictício]".
- Cards de evento, liga e projeto **não são links** (ainda não existem páginas de detalhe, isso é Fase 1). Cards de serviço usam o `CardProduto` e levam ao anúncio.
- Uma consulta que falha vira bloco vazio (com `console.error`); a home nunca quebra por causa de um bloco.

## 3. Consultas (Fase 1, só com aluno logado)

Todas rodam com o cliente do aluno (RLS ligada) e com filtro explícito de campus (`instituicoes_id`), então o filtro vale duas vezes. Arquivo: `src/lib/home-queries.ts`.

| Bloco | Tabela e colunas lidas | Filtros | RLS que protege |
|-------|------------------------|---------|-----------------|
| Ligas/Núcleos/Projetos | `entidades`: id, tipo, nome, slug, descricao, curso_ou_area, area_academica, categoria_projeto, avatar_url, ficticio, dados_temporarios, criado_em | `tipo in (...)`, `status = 'ativa'`, `instituicoes_id = campus` | ativa + mesmo campus (`meu_campus_id()`), ou responsável, ou aprovador |
| Eventos | `eventos`: inicio_em, fim_em, modalidade, local_texto, vagas; junção com `publicacoes` (id, entidade_id, titulo, descricao, imagem_url, ficticio, publicada_em, status, expira_em, instituicoes_id) e `entidades` (nome, slug, avatar_url) | `inicio_em >= agora`, `status = 'publicada'`, campus, não expirada; ordem `inicio_em` crescente | `publicacao_visivel(id)`: publicada + mesmo campus + entidade ativa |
| Vagas | `publicacoes` (`tipo = 'vaga'`) + `vagas_projeto`: funcao, remunerada, carga_horaria_semanal, prazo + `entidades` | publicada, campus, não expirada; prazo vencido descartado no código | idem |
| Serviços | `produtos` (+ `categorias`, `lojas`) via `getProdutosFiltrados` com `categoria_ids` | ativo, renovado dentro da validade, campus | RLS atual dos anúncios |
| Feed | as quatro fontes acima, cada uma com limite 24 (20 + 3 fixados + 1 para saber se há mais), mescladas em `montarPaginaFeed` | cursor por data de publicação | as mesmas |

Não são lidas: `interesses_publicacao` (sem SELECT), `entidades.aprovado_em` e outras colunas fora do GRANT, dados pessoais de usuários. Nenhuma tabela nova tem política ou GRANT para `anon`.

Categorias de serviço (banco): "Serviços" (id 17, pai) e as filhas 37 a 42 (Aulas Particulares & Monitoria, Revisão de TCC & Textos, Design & Criação, Programação & Suporte, Fotografia & Vídeo, Outros Serviços). O código descobre o pai pelo nome e junta as filhas pelo `parent_id`.

## 4. Premissas (decididas sem resposta do Lucas; podem mudar)

1. **Premissa: Serviços = anúncios de alunos do tipo serviço** (categoria "Serviços" e filhas), sem tabela nova. Se Serviços virar outra coisa (prestadores cadastrados, por exemplo), muda só `getServicos`.
2. **Premissa: ícone da aba = "M" branco sobre quadrado petróleo** (`public/icon.svg`, `favicon.ico` 48x48 e `apple-touch-icon.png` 180x180 gerados a partir dele).
3. **Premissa: a marca é só texto** ("Mundinho" em Plus Jakarta Sans extrabold, petróleo; branco no rodapé). Os três SVGs antigos do símbolo circular foram removidos de `public/brand/`.
4. **Premissa (minha): a home deixa de mostrar "Impulsionados" e "Trocas".** Esses anúncios continuam em `/listagem` (Mercado). Se "Impulsionados" for fonte de receita, dá para devolver um carrossel dele.
5. **Premissa (minha): "Eventos da semana" cai para "Próximos eventos"** quando a semana está vazia. Os dois eventos de teste (março de 2027) só aparecem assim.
6. **Premissa (minha): "Ver todos" de Ligas e Núcleos, Eventos, Projetos e Serviços abre páginas simples** (`/eventos`, `/ligas`, `/projetos`, `/servicos`) com grade de cards, até 60 itens, sem filtros nem busca (vêm na Fase 1).
7. **Premissa (minha): sem campus no perfil**, a home mostra só os atalhos e a mensagem de vazio (as páginas de área mandam para `/onboarding`).

## 5. Arquivos

- Regras puras e testadas: `src/lib/home.ts` (+ `src/lib/__tests__/home.test.ts`, 17 testes).
- Consultas: `src/lib/home-queries.ts`; `src/lib/queries.ts` ganhou `categoria_ids` e `criado_antes` em `getProdutosFiltrados` (aditivo) e `criado_em` opcional em `ProdutoListagem`.
- Componentes: `src/components/home/` (AtalhosAreas, SecaoCarrossel, CardEntidade, CardEvento, CardVaga, CardFeed, FeedHome, EntradaVisitante, PaginaArea, Selo).
- Páginas: `src/pages/index.tsx` (reescrita), `eventos.tsx`, `ligas.tsx`, `projetos.tsx`, `servicos.tsx`; `src/lib/area-pagina.ts`.
- Middleware: as quatro rotas novas exigem login. Títulos: `src/lib/titulos.ts`.
- Marca: `src/components/Logo.tsx` (texto), Navbar, Footer, telas de login/cadastro, `public/icon.svg`, `favicon.ico`, `apple-touch-icon.png`.

## 6. Limites desta entrega

- Sem `node_modules` no servidor, `tsc` e `eslint` não rodaram localmente; a checagem de tipos é o build do preview na Vercel.
- As consultas com junção (PostgREST) não puderam ser executadas aqui (precisam de um aluno logado). A conferência real é no preview, logado como Lucas.
- `HeroSection`, `SecaoTrocas` e `public/hero/` ficaram sem uso na home; remoção em limpeza posterior.
- Os eventos e projetos de teste são fictícios (etiqueta "Fictício"); remoção com `docs/mundinho/remover-ficticios.sql`, que exige "sim".

## Filtro por área de atuação (página Ligas e Núcleos)

- Em `/ligas` aparece uma fileira de botões: **Todas** + uma por área existente + **Sem área definida** (se houver ligas sem área). Clicar na área ativa de novo volta para Todas.
- A área vem de `entidades.area_academica`; se vazia, usa `curso_ou_area`. É texto livre, então "Saúde", "saude " e "SAÚDE" contam como a mesma área (sem acento, sem diferença de maiúscula).
- Sem mudança de banco: as opções saem das até 60 entidades já carregadas e o filtro roda no navegador. Se as ligas passarem de 60, o filtro passa a ser feito na consulta.
- O filtro só aparece quando há mais de um grupo para escolher. Hoje LACITE e NITE (fictícias) não têm área preenchida, então ele fica escondido até alguma ter.
- Lógica pura e testada em `src/lib/home.ts` (`chaveArea`, `areaDaEntidade`, `opcoesArea`, `filtrarPorArea`); botões em `src/components/home/FiltroArea.tsx`.
