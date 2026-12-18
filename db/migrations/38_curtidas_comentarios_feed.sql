-- Migração 38: Mundinho Universitário, curtidas e comentários nas publicações do feed (eventos e vagas)
--
-- RASCUNHO: NÃO APLICADA e NÃO TESTADA (sem Postgres local). Só aplicar com o "sim" do Lucas, depois de testar
-- numa transação com ROLLBACK ou num branch do Supabase, e de confirmar o backup. Desfazer: docs/mundinho/rollback-38.sql.
--
-- Depende da 24 (exigir_aluno_ativo), 36 (sou_aprovador, sou_responsavel_da_entidade) e 37 (publicacoes, publicacao_visivel).
-- Só cria tabelas e funções novas; nada existente muda.
--
-- Regras (spec: docs/mundinho/interacoes-feed-spec.md):
-- - Conteúdo do feed é controlado: o aluno NÃO cria posts, só curte e comenta publicação já publicada, do próprio campus.
-- - Só eventos e vagas na primeira versão (publicacoes.tipo IN ('evento', 'vaga')).
-- - Curtida: uma por aluno e publicação. Ninguém lê a lista de quem curtiu (sem SELECT direto); só a contagem e o "eu curti".
-- - Comentário: texto de 1 a 500 caracteres, sem link, aparece na hora (status 'publicado'). Máximo 30 por aluno por dia.
-- - Moderação: o autor apaga o próprio; admin/aprovador e o responsável da entidade ocultam; qualquer aluno denuncia
--     (10 por dia). Com 3 denúncias abertas de alunos diferentes o comentário é ocultado sozinho até alguém revisar.
-- - Nenhuma tabela nova tem GRANT ou política para anon/authenticated: tudo passa pelas funções abaixo (SECURITY DEFINER).
-- - Item fictício aceita curtida e comentário (para testar); ao remover o fictício, tudo some junto (ON DELETE CASCADE).

BEGIN;

-- ---------------------------------------------------------------------------
-- 1) Tabelas
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.curtidas_publicacao (
  publicacao_id uuid NOT NULL REFERENCES public.publicacoes(id) ON DELETE CASCADE,
  usuario_id integer NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (publicacao_id, usuario_id)
);
CREATE INDEX IF NOT EXISTS curtidas_publicacao_usuario_idx ON public.curtidas_publicacao (usuario_id);

CREATE TABLE IF NOT EXISTS public.comentarios_publicacao (
  id bigserial PRIMARY KEY,
  publicacao_id uuid NOT NULL REFERENCES public.publicacoes(id) ON DELETE CASCADE,
  autor_id integer NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  texto text NOT NULL CONSTRAINT comentarios_publicacao_texto_tamanho CHECK (char_length(btrim(texto)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'publicado' CONSTRAINT comentarios_publicacao_status_valido
    CHECK (status IN ('publicado', 'oculto')),
  oculto_por integer REFERENCES public.usuarios(id) ON DELETE SET NULL,  -- NULL com status oculto = ocultado pelas denúncias
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comentarios_publicacao_lista_idx ON public.comentarios_publicacao (publicacao_id, status, id DESC);
CREATE INDEX IF NOT EXISTS comentarios_publicacao_autor_idx ON public.comentarios_publicacao (autor_id, criado_em);

CREATE TABLE IF NOT EXISTS public.denuncias_comentario_publicacao (
  id bigserial PRIMARY KEY,
  comentario_id bigint REFERENCES public.comentarios_publicacao(id) ON DELETE SET NULL,
  denunciante_id integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  motivo text NOT NULL CONSTRAINT denuncias_comentario_motivo_valido CHECK (motivo IN ('proibido', 'golpe', 'ofensivo', 'falso', 'outro')),
  detalhes text CONSTRAINT denuncias_comentario_detalhes_tamanho CHECK (detalhes IS NULL OR char_length(detalhes) <= 1000),
  conteudo text NOT NULL,  -- cópia do texto denunciado: fica como prova mesmo se o autor apagar
  status text NOT NULL DEFAULT 'aberta' CONSTRAINT denuncias_comentario_status_valido
    CHECK (status IN ('aberta', 'resolvida', 'descartada')),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS denuncias_comentario_uma_aberta_idx
  ON public.denuncias_comentario_publicacao (denunciante_id, comentario_id) WHERE status = 'aberta';
CREATE INDEX IF NOT EXISTS denuncias_comentario_fila_idx ON public.denuncias_comentario_publicacao (status, criado_em);
CREATE INDEX IF NOT EXISTS denuncias_comentario_denunciante_idx ON public.denuncias_comentario_publicacao (denunciante_id, criado_em);

ALTER TABLE public.curtidas_publicacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comentarios_publicacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.denuncias_comentario_publicacao ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.curtidas_publicacao, public.comentarios_publicacao, public.denuncias_comentario_publicacao
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.comentarios_publicacao_id_seq, public.denuncias_comentario_publicacao_id_seq
  FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2) Helper interno: publicação que aceita interação (publicada, evento ou vaga, visível para quem chama)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.publicacao_aceita_interacao(p_publicacao_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.publicacoes p
    WHERE p.id = p_publicacao_id
      AND p.status = 'publicada'
      AND p.tipo IN ('evento', 'vaga')
      AND public.publicacao_visivel(p.id)
  );
$$;
REVOKE EXECUTE ON FUNCTION public.publicacao_aceita_interacao(uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) Curtir / descurtir (idempotente: curtir duas vezes não dá erro nem duplica)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.curtir_publicacao(p_publicacao_id uuid, p_curtir boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.exigir_aluno_ativo();
BEGIN
  IF NOT public.publicacao_aceita_interacao(p_publicacao_id) THEN
    RAISE EXCEPTION 'Publicação não encontrada' USING ERRCODE = 'PT404';
  END IF;
  IF p_curtir THEN
    INSERT INTO public.curtidas_publicacao (publicacao_id, usuario_id)
    VALUES (p_publicacao_id, v_usuario)
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.curtidas_publicacao WHERE publicacao_id = p_publicacao_id AND usuario_id = v_usuario;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4) Contagens para o feed (várias publicações de uma vez: uma ida ao banco por página)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.interacoes_das_publicacoes(p_ids uuid[])
RETURNS TABLE (publicacao_id uuid, curtidas bigint, comentarios bigint, curti boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.meu_usuario_id();
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Faça login para continuar' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(array_length(p_ids, 1), 0) > 60 THEN
    RAISE EXCEPTION 'Muitas publicações de uma vez' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT p.id,
         (SELECT count(*) FROM public.curtidas_publicacao c WHERE c.publicacao_id = p.id),
         (SELECT count(*) FROM public.comentarios_publicacao m
            JOIN public.usuarios u ON u.id = m.autor_id
          WHERE m.publicacao_id = p.id AND m.status = 'publicado' AND u.status = 'ativo'),
         EXISTS (SELECT 1 FROM public.curtidas_publicacao c WHERE c.publicacao_id = p.id AND c.usuario_id = v_usuario)
  FROM public.publicacoes p
  WHERE p.id = ANY (p_ids) AND public.publicacao_aceita_interacao(p.id);
END;
$$;

-- ---------------------------------------------------------------------------
-- 5) Comentar
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.comentar_publicacao(p_publicacao_id uuid, p_texto text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.exigir_aluno_ativo();
  v_texto TEXT := btrim(COALESCE(p_texto, ''));
  v_id BIGINT;
BEGIN
  IF NOT public.publicacao_aceita_interacao(p_publicacao_id) THEN
    RAISE EXCEPTION 'Publicação não encontrada' USING ERRCODE = 'PT404';
  END IF;
  IF char_length(v_texto) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'O comentário precisa ter de 1 a 500 caracteres' USING ERRCODE = '22023';
  END IF;
  IF v_texto ~* '(https?://|www\.|\.com\b|\.br\b)' THEN
    RAISE EXCEPTION 'Comentários não aceitam links' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.comentarios_publicacao
      WHERE autor_id = v_usuario AND criado_em > now() - interval '1 day') >= 30 THEN
    RAISE EXCEPTION 'Você atingiu o limite de comentários de hoje. Tente amanhã.' USING ERRCODE = 'PT429';
  END IF;
  IF EXISTS (SELECT 1 FROM public.comentarios_publicacao
             WHERE autor_id = v_usuario AND criado_em > now() - interval '10 seconds') THEN
    RAISE EXCEPTION 'Espere alguns segundos para comentar de novo.' USING ERRCODE = 'PT429';
  END IF;

  INSERT INTO public.comentarios_publicacao (publicacao_id, autor_id, texto)
  VALUES (p_publicacao_id, v_usuario, v_texto)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6) Listar comentários de uma publicação (mais novo primeiro; paginação por id, 20 por vez)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.comentarios_da_publicacao(
  p_publicacao_id uuid, p_antes_de bigint DEFAULT NULL, p_limite integer DEFAULT 20
)
RETURNS TABLE (id bigint, texto text, autor_nome text, criado_em timestamptz, meu boolean, pode_ocultar boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.meu_usuario_id();
  v_moderador BOOLEAN;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Faça login para continuar' USING ERRCODE = '42501';
  END IF;
  IF NOT public.publicacao_aceita_interacao(p_publicacao_id) THEN
    RETURN;
  END IF;
  SELECT public.sou_aprovador(p.instituicoes_id) OR public.sou_responsavel_da_entidade(p.entidade_id)
    INTO v_moderador
  FROM public.publicacoes p WHERE p.id = p_publicacao_id;

  RETURN QUERY
  SELECT m.id, m.texto, COALESCE(l.nome, 'Aluno'), m.criado_em, m.autor_id = v_usuario, COALESCE(v_moderador, false)
  FROM public.comentarios_publicacao m
  JOIN public.usuarios u ON u.id = m.autor_id
  LEFT JOIN public.lojas l ON l.usuario_id = m.autor_id
  WHERE m.publicacao_id = p_publicacao_id
    AND m.status = 'publicado' AND u.status = 'ativo'
    AND (p_antes_de IS NULL OR m.id < p_antes_de)
  ORDER BY m.id DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limite, 20), 1), 50);
END;
$$;

-- ---------------------------------------------------------------------------
-- 7) Apagar o próprio comentário e ocultar (moderação)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.excluir_meu_comentario_publicacao(p_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.exigir_aluno_ativo();
BEGIN
  DELETE FROM public.comentarios_publicacao WHERE id = p_id AND autor_id = v_usuario;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comentário não encontrado' USING ERRCODE = 'PT404';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.ocultar_comentario_publicacao(p_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.exigir_aluno_ativo();
  v_campus INT;
  v_entidade UUID;
BEGIN
  SELECT p.instituicoes_id, p.entidade_id INTO v_campus, v_entidade
  FROM public.comentarios_publicacao m JOIN public.publicacoes p ON p.id = m.publicacao_id
  WHERE m.id = p_id;
  IF NOT FOUND OR NOT (public.sou_aprovador(v_campus) OR public.sou_responsavel_da_entidade(v_entidade)) THEN
    RAISE EXCEPTION 'Comentário não encontrado' USING ERRCODE = 'PT404';
  END IF;
  UPDATE public.comentarios_publicacao SET status = 'oculto', oculto_por = v_usuario WHERE id = p_id;
  UPDATE public.denuncias_comentario_publicacao SET status = 'resolvida' WHERE comentario_id = p_id AND status = 'aberta';
END;
$$;

-- ---------------------------------------------------------------------------
-- 8) Denunciar (qualquer aluno ativo; não denuncia o próprio; 10 por dia; 3 denúncias ocultam sozinho)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.denunciar_comentario_publicacao(p_id bigint, p_motivo text, p_detalhes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario INT := public.exigir_aluno_ativo();
  v_publicacao UUID;
  v_autor INT;
  v_texto TEXT;
BEGIN
  IF p_motivo NOT IN ('proibido', 'golpe', 'ofensivo', 'falso', 'outro') THEN
    RAISE EXCEPTION 'Motivo inválido' USING ERRCODE = '22023';
  END IF;
  SELECT m.publicacao_id, m.autor_id, m.texto INTO v_publicacao, v_autor, v_texto
  FROM public.comentarios_publicacao m WHERE m.id = p_id AND m.status = 'publicado';
  IF NOT FOUND OR NOT public.publicacao_aceita_interacao(v_publicacao) THEN
    RAISE EXCEPTION 'Comentário não encontrado' USING ERRCODE = 'PT404';
  END IF;
  IF v_autor = v_usuario THEN
    RAISE EXCEPTION 'Você não pode denunciar o próprio comentário' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.denuncias_comentario_publicacao
      WHERE denunciante_id = v_usuario AND criado_em > now() - interval '1 day') >= 10 THEN
    RAISE EXCEPTION 'Você atingiu o limite de denúncias de hoje. Tente amanhã.' USING ERRCODE = 'PT429';
  END IF;

  INSERT INTO public.denuncias_comentario_publicacao (comentario_id, denunciante_id, motivo, detalhes, conteudo)
  VALUES (p_id, v_usuario, p_motivo, NULLIF(left(btrim(COALESCE(p_detalhes, '')), 1000), ''), v_texto)
  ON CONFLICT DO NOTHING;  -- já tem denúncia aberta sua para esse comentário

  IF (SELECT count(DISTINCT denunciante_id) FROM public.denuncias_comentario_publicacao
      WHERE comentario_id = p_id AND status = 'aberta') >= 3 THEN
    UPDATE public.comentarios_publicacao SET status = 'oculto' WHERE id = p_id AND status = 'publicado';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 9) Permissões: só aluno logado executa; visitante (anon) não
-- ---------------------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION
  public.curtir_publicacao(uuid, boolean),
  public.interacoes_das_publicacoes(uuid[]),
  public.comentar_publicacao(uuid, text),
  public.comentarios_da_publicacao(uuid, bigint, integer),
  public.excluir_meu_comentario_publicacao(bigint),
  public.ocultar_comentario_publicacao(bigint),
  public.denunciar_comentario_publicacao(bigint, text, text)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.curtir_publicacao(uuid, boolean),
  public.interacoes_das_publicacoes(uuid[]),
  public.comentar_publicacao(uuid, text),
  public.comentarios_da_publicacao(uuid, bigint, integer),
  public.excluir_meu_comentario_publicacao(bigint),
  public.ocultar_comentario_publicacao(bigint),
  public.denunciar_comentario_publicacao(bigint, text, text)
TO authenticated;

COMMIT;
