# Auditoria de leitura — CPF, telefone, matrícula e senha

Data: 2026-12-18. Base: `main` em 885b025.
**Método:** leitura do código e das migrações do repositório. **Nenhuma consulta foi feita no banco de produção**
(não dá para saber daqui quantas linhas têm valor; isso precisa das consultas do fim, que só rodam com "sim").
Nenhuma coluna, dado ou função foi alterado.

## 1. Colunas de `public.usuarios` com dado pessoal (esquema em `db/setup_completo.sql` e migrações)

| Coluna | Estado no esquema | Quem grava hoje | Quem lê hoje | Conclusão |
|---|---|---|---|---|
| `cpf` (varchar 11, UNIQUE) | existe; `NOT NULL` removido na migração 00; `CHECK` de formato na 18 | **ninguém.** O cadastro envia só `nome`, `sobrenome` e `termos_aceitos` (`src/pages/cadastro.tsx:92`); o gatilho `handle_new_user` (migração 19, 23) não copia mais CPF | nenhuma tela. `validarCPF` em `src/lib/validacoes.ts` só é chamado nos testes; `painel-data.ts:99` tem CPF fictício de demonstração; `src/types/index.ts` ainda declara `cpf`. A RPC `meu_usuario` o devolve (migração 05) | **legado morto no código.** Pode haver CPFs de contas antigas (anteriores à migração 19) |
| `telefone` (varchar) | existe; `NOT NULL` removido na 00; `CHECK` de formato na 18 | **ninguém** (WhatsApp hoje vive em `lojas.whatsapp`/`lojas.contato`, opcional) | `/admin/contas` mostra `u.telefone` (`src/pages/admin/contas.tsx:372`) vindo das RPCs `admin_contas_pagina` (migração 35) e `admin_listar_usuarios` (antiga) | **legado**, mas ainda exibido ao admin |
| `matricula` (varchar ≤ 40) | existe | o aluno digita no onboarding e no perfil (`onboarding.tsx`, `SecaoPerfil.tsx`, `queries.ts:546`, `verificar_matricula_por_email`) | o próprio aluno ("Matrícula registrada"), `/admin/contas` (RPC) | **em uso, opcional**: a verificação real é pelo e-mail confirmado (decisão 2026-11-01); a matrícula é só informativa |
| `matricula_status` / `matricula_validada` | existem | só por RPC (`verificar_matricula_por_email`, gatilhos) | selo "verificado" em perfis e anúncios, regra "só verificado anuncia" (`anunciar.tsx`, migrações 11, 16, 18, 22), admin | **em uso, é o mecanismo de verificação.** Renomear para algo como `verificado` é opção futura, não remoção |
| `password` (varchar) | existe, comentado "provisório" no esquema; `NOT NULL` removido na 00 | **ninguém**: a senha fica no Supabase Auth (`signUp`); o campo do formulário nunca vai à tabela | nenhuma tela. Só aparece em tipos/dados de demonstração | **legado.** Deve estar vazio; confirmar no banco |
| `email` | em uso (login, chat, suporte, admin) | gatilho do cadastro | admin e RPCs | necessário |

Outros campos relacionados: `lojas.contato` e `lojas.whatsapp` (telefone do vendedor, opcional, só sai por RPC `contato_vendedor` a logado do mesmo campus), `privado.registros_acesso` (IP e user-agent, retenção 180 dias, Marco Civil) e `privado.conteudo_retido`.

## 2. Inconsistências encontradas
1. **Política de Privacidade** (`src/pages/privacidade.tsx:60`) diz "E-mail, matrícula, CPF e telefone de cadastro nunca ficam públicos", mas a lista de dados coletados (linhas 18–20) cita só nome, e-mail, senha, instituição e matrícula. CPF e telefone não são mais coletados: o texto deve parar de sugerir que existem.
2. **Dados antigos** podem continuar em `cpf` e `telefone` de contas criadas antes da migração 19 (cadastro antigo). Sem consulta ao banco não dá para saber.
3. **Admin vê telefone e matrícula** de qualquer aluno em `/admin/contas`: acesso desnecessário para moderar, a menos que o suporte precise.
4. `src/types/index.ts` (`Usuario`) ainda tem `password`, `cpf`, `telefone`: tipos enganosos.

## 3. Proposta (nada executado)
| # | Ação | Tipo | Precisa de "sim" |
|---|---|---|---|
| A | Rodar as consultas de contagem (seção 4) no banco | leitura em produção | **sim** |
| B | Corrigir texto de Privacidade/Termos e tirar `cpf`, `telefone`, `password` dos tipos e de `painel-data.ts` | código em branch | não (PR depois, o Lucas revisa) |
| C | Tirar `telefone` e `matricula` da tela do admin e das RPCs `admin_*` (migração nova) | migração | **sim** |
| D | Se A mostrar que as colunas estão vazias: `DROP COLUMN password, cpf, telefone` (migração nova + backup antes) | migração destrutiva | **sim, com backup e lista do que seria apagado** |
| E | Se A mostrar dados antigos: anonimizar (`UPDATE ... SET cpf = NULL, telefone = NULL`) em vez de manter | UPDATE em produção | **sim, com backup e contagem** |
| F | Manter `matricula` como opcional ou remover do cadastro? Hoje só informa; sem ela o fluxo de verificação continua igual | decisão de produto | decisão do Lucas |

## 4. Consultas de leitura que eu pretendo rodar (só `SELECT`/contagem, nada de valores)
Só rodam depois do "sim". Não retornam CPF, telefone ou matrícula, apenas quantidades.

```sql
-- quantas linhas têm cada dado (sem mostrar o dado)
SELECT count(*)                                         AS usuarios,
       count(*) FILTER (WHERE cpf IS NOT NULL AND cpf <> '')                AS com_cpf,
       count(*) FILTER (WHERE telefone IS NOT NULL AND telefone <> '')      AS com_telefone,
       count(*) FILTER (WHERE matricula IS NOT NULL AND matricula <> '')    AS com_matricula,
       count(*) FILTER (WHERE password IS NOT NULL AND password <> '')      AS com_password
FROM public.usuarios;

-- colunas reais, tipos e permissões (confere esta auditoria com o banco)
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'usuarios'
ORDER BY ordinal_position;

SELECT grantee, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'usuarios'
  AND column_name IN ('cpf','telefone','matricula','password','email')
  AND grantee IN ('anon','authenticated');

-- quais funções ainda devolvem esses campos
SELECT p.proname
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND pg_get_functiondef(p.oid) ~* '\m(cpf|telefone|password)\M';
```


## 5. Resultado da leitura no banco (2026-12-18, autorizada pelo Lucas)

Feita só com `SELECT` de contagem em `public.usuarios`, sem mostrar valores e sem alterar nada. Projeto Supabase `circular`.

| Medida | Total |
|---|---|
| Contas na tabela `usuarios` | 7 |
| Contas com **CPF** preenchido | 5 |
| Contas com **telefone** preenchido | 5 |
| Contas com CPF **ou** telefone | 5 |
| Contas com CPF **e** telefone | 5 |
| Dessas 5, contas com e-mail `@example.com` (contas fictícias da carga fria) | 5 |
| Contas **reais** com CPF | 0 |
| Contas com `password` preenchido (campo legado) | 5 |
| Contas com matrícula | 5 |

Leitura: os 5 registros com CPF, telefone, senha legada e matrícula são as contas fictícias das lojas 1 a 5. **Nenhuma conta de aluno real guarda CPF ou telefone.**
Isso reduz o risco LGPD, mas as colunas continuam existindo e a RPC `meu_usuario` ainda devolve `cpf`. Remover coluna ou limpar esses 5 registros continua dependendo de "sim" separado (B6), com backup. Observação: se a carga fria for apagada no futuro, esses 5 registros saem junto; por ora ficam, porque o Lucas escolheu deixar vencer.


## 6. Novos dados pessoais previstos no Mundinho (rev 3)

| Dado | De quem | Onde fica | Quem vê | Retenção proposta |
|---|---|---|---|---|
| Documento de comprovação de criação da liga/projeto | aluno solicitante (e quem consta no documento) | bucket **privado**, sem leitura pública | só aprovador/admin, por URL assinada de 60 s, com registro de acesso | 30 dias após reprovar; 12 meses após aprovar; 30 dias após encerrar; 90 dias se abandonado |
| Nome e contato do coordenador do curso | **terceiro** (não é usuário e não consentiu no app) | `entidade_solicitacoes`, sem `SELECT` para aluno | só aprovador/admin | mesmos prazos (apagados ou limpos pelo job) |
| Motivo de aprovação/reprovação | decisão do aprovador | `entidade_decisoes` (só inserção) | aprovador; motivo da reprovação também ao solicitante | mantido, **sem** dado pessoal do coordenador |

Nunca exibidos em tela pública. A Política de Privacidade precisa citar os dois primeiros, a finalidade (confirmar que a entidade existe antes de publicar), o prazo e o canal para o coordenador pedir exclusão. Revisão jurídica antes de divulgar.
