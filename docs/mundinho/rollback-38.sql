-- Desfaz a migração 38 (curtidas e comentários do feed). Apaga as curtidas e os comentários gravados: só rodar com "sim".
-- Não mexe em publicacoes, eventos, vagas nem em nada anterior.
BEGIN;

DROP FUNCTION IF EXISTS public.denunciar_comentario_publicacao(bigint, text, text);
DROP FUNCTION IF EXISTS public.ocultar_comentario_publicacao(bigint);
DROP FUNCTION IF EXISTS public.excluir_meu_comentario_publicacao(bigint);
DROP FUNCTION IF EXISTS public.comentarios_da_publicacao(uuid, bigint, integer);
DROP FUNCTION IF EXISTS public.comentar_publicacao(uuid, text);
DROP FUNCTION IF EXISTS public.interacoes_das_publicacoes(uuid[]);
DROP FUNCTION IF EXISTS public.curtir_publicacao(uuid, boolean);
DROP FUNCTION IF EXISTS public.publicacao_aceita_interacao(uuid);

DROP TABLE IF EXISTS public.denuncias_comentario_publicacao;
DROP TABLE IF EXISTS public.comentarios_publicacao;
DROP TABLE IF EXISTS public.curtidas_publicacao;

COMMIT;
