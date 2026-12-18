-- Desfaz as migrações 36 e 37 (Mundinho, base de entidades e publicações).
-- Só remove objetos NOVOS criados por elas; nada do Mercado (produtos, lojas, usuarios, 180 anúncios) é tocado.
-- ATENÇÃO: apaga os dados de entidades, eventos e decisões que existirem. Rodar só com "sim" do Lucas.
-- Depois de rodar, apagar também os registros das migrações 36 e 37 no histórico do Supabase (supabase_migrations.schema_migrations).

BEGIN;

-- A 37
DROP TABLE IF EXISTS public.interesses_publicacao;
DROP TABLE IF EXISTS public.vagas_projeto;
DROP TABLE IF EXISTS public.seletivos;
DROP TABLE IF EXISTS public.eventos;
SELECT set_config('mundinho.remocao_ficticio', 'sim', true);   -- permite apagar o log de decisões só nesta transação
DROP TABLE IF EXISTS public.publicacoes;
DROP FUNCTION IF EXISTS public.publicacao_visivel(uuid);
DROP FUNCTION IF EXISTS public.publicacoes_regras();
DROP FUNCTION IF EXISTS public.publicacao_tipo_confere();
DROP FUNCTION IF EXISTS public.evento_publicado_exige_inicio();
DROP FUNCTION IF EXISTS public.interesse_recusa_ficticio();

-- A 36
DROP TABLE IF EXISTS public.entidade_decisoes;
DROP TABLE IF EXISTS public.entidade_solicitacoes;
DROP TABLE IF EXISTS public.entidade_membros;
DROP TABLE IF EXISTS public.entidades;
DROP TABLE IF EXISTS public.papeis_sistema;
DROP FUNCTION IF EXISTS public.sou_aprovador(integer);
DROP FUNCTION IF EXISTS public.sou_responsavel_da_entidade(uuid);
DROP FUNCTION IF EXISTS public.entidade_ativa(uuid);
DROP FUNCTION IF EXISTS public.entidades_campos_imutaveis();
DROP FUNCTION IF EXISTS public.entidade_decisoes_so_insercao();

-- Bucket privado comprovacoes-entidades: o Supabase NÃO deixa apagar bucket por SQL (testado: erro 42501
-- "Direct deletion from storage tables is not allowed"). Para remover: painel do Supabase > Storage >
-- comprovacoes-entidades > Delete bucket (ou a API de Storage). Vazio e sem política, ele não expõe nada se ficar.

COMMIT;
