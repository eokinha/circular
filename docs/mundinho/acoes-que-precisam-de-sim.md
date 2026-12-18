# Ações que precisam do "sim" do Lucas (uma a uma)

Regra desta etapa: **nada abaixo foi executado**. Cada linha pede o "sim" separado, com o passo a passo antes.
Branch de trabalho: `feat/mundinho-fase0` (só local; não foi enviada ao GitHub).

## A. Marca, domínio e repositório (decisão 1)

| # | Ação | Onde | Impacto / risco | Como desfazer |
|---|---|---|---|---|
| A1 | Trocar "Circular" por "Mundinho Universitário (M.U)" nos textos da tela | código (branch + PR) | só texto; ~185 linhas em 75 arquivos | revert do PR |
| A2 | Escolher o **novo domínio** (ex.: o Lucas define) | decisão | sem domínio definido não dá para seguir A4–A7 | — |
| A3 | Renomear o repositório `eokinha/circular` no GitHub | GitHub | o GitHub redireciona o nome antigo; remotes locais e integrações (Vercel) precisam ser conferidos | renomear de volta |
| A4 | Renomear o projeto na Vercel e adicionar o domínio novo | Vercel | produção continua no domínio antigo até o novo estar verificado | remover o domínio novo |
| A5 | Registro DNS do domínio novo (provedor/Cloudflare) | DNS | propagação; erro derruba só o domínio novo se o antigo for mantido | apagar o registro |
| A6 | Trocar o host fixo `circular.eokinha.com.br` em `next.config.ts` e `_app.tsx` (AdSense só no domínio de produção) e `ads.txt` | código | AdSense precisa do domínio novo aprovado | revert |
| A7 | Remetente de e-mail (`Circular <nao-responda@eokinha.com.br>`), `suporte@` e templates de e-mail do Supabase Auth (`db/emails/*.html`) | Resend + Supabase Auth (painel) | domínio novo exige verificar SPF/DKIM no Resend; e-mails de confirmação com a marca antiga até lá | restaurar templates |
| A8 | Coolify | — | o site roda na Vercel; **não usa Coolify**. Só entra se o Lucas decidir migrar de hospedagem | — |

## B. Banco (Supabase) — cada migração é uma ação

| # | Ação | Impacto | Antes de rodar |
|---|---|---|---|
| B1 | Consultas de **leitura** da auditoria (`auditoria-dados-pessoais.md`, seção 4) | só contagens, sem valores | confirmar projeto e ambiente alvo |
| B2 | Migração 37: `usuarios.vinculo`, `papeis_sistema`, `entidades`, `entidade_membros` | cria tabelas; baixo risco | testar em transação desfeita simulando aluno (padrão do repo), rodar advisors |
| B3 | Migração 38: `publicacoes`, `eventos`, `interesses_publicacao` + RPCs e RLS | idem | idem |
| B4 | Migração: `conversas` com contexto genérico (Fase 2) | altera tabela existente em uso | backup + teste com conversas reais |
| B5 | Conceder o papel de **aprovador** a uma ou mais pessoas | quem recebe aprova ligas/projetos/prestadores | o Lucas diz quem |
| B6 | Remoção/anonimização de CPF, telefone, senha (D e E da auditoria) | **destrutivo** | backup + lista exata do que seria afetado |

## C. Carga fria: 180 anúncios (decisão 7)

Estado documentado em `docs/produto/decisoes.md` e `metricas.md`: lojas 1 a 5 (contas `*@example.com`), 108 anúncios na Unijorge e 72 na Zarns, todos vencendo em **2026-12-30**.
Eu **não** rodei nada no banco; as contagens abaixo precisam de B1-estilo (leitura) e do "sim":

1. Mostrar o que seria afetado (somente leitura):
```sql
SELECT l.id AS loja_id, l.nome, l.status, count(p.id) AS anuncios,
       count(*) FILTER (WHERE p.status = 'ativo') AS ativos
FROM public.lojas l
LEFT JOIN public.produtos p ON p.loja_id = l.id
WHERE l.id BETWEEN 1 AND 5
GROUP BY l.id, l.nome, l.status ORDER BY l.id;
```
2. Opções para depois do "sim", da menos para a mais destrutiva:
   - **C1 (recomendada):** não fazer nada; deixar vencerem sozinhos em 30/12 (sem `UPDATE`/`DELETE`). A aba Mercado fica vazia até haver anúncios reais.
   - **C2:** pausar (não apagar): `UPDATE public.produtos SET status = 'pausado' WHERE loja_id BETWEEN 1 AND 5 AND status = 'ativo';` (reversível).
   - **C3:** apagar (irreversível sem backup): `DELETE FROM public.produtos WHERE loja_id BETWEEN 1 AND 5;` seguido de pausar as lojas 1–5.
3. Backup antes de C2/C3: `pg_dump` das tabelas `lojas` e `produtos` filtrado por `loja_id` 1–5, mais o bucket de imagens (as fotos são CC0 e podem ser recriadas).
4. Eventos "novos" no lugar: **conteúdo real** precisa vir da faculdade/ligas; eu não crio eventos inventados em produção. Para a vitrine de teste, só em ambiente local com dados fictícios.

## D. Publicação

| # | Ação | Observação |
|---|---|---|
| D1 | Enviar a branch `feat/mundinho-fase0` ao GitHub | gera preview na Vercel se o projeto estiver ligado ao repo; confirmar antes |
| D2 | Merge na `main` (publica em produção por padrão: `CLAUDE.md`) | só com o ok do Lucas, por PR |
| D3 | Novos Termos e Privacidade no ar | revisão jurídica antes de divulgar (pendente no roadmap) |
| D4 | Contas de serviços novas ou pagas (Vettly para mais texto, push OneSignal) | custo; só com autorização |

## E. O que já está descartado nesta etapa
Produção, DNS, Vercel, Supabase (escrita), Coolify e GitHub (rename/push) **não foram tocados**.
