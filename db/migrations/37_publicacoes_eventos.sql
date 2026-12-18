-- Migração 37: Mundinho Universitário, publicações das entidades (eventos, seletivos de liga, vagas de projeto)
--
-- Depende da 36. Só cria tabelas novas; nada existente muda. Para desfazer: docs/mundinho/rollback-fase1.sql.
--
-- - publicacoes: base de tudo que uma entidade publica. entidade_id NOT NULL: aluno nenhum publica direto.
--     Campus copiado da entidade e imutável. Entidade fictícia só tem publicação fictícia.
-- - eventos / seletivos / vagas_projeto: 1:1 com publicacoes, uma por tipo (colunas tipadas, sem jsonb).
--     Evento em rascunho pode ter data, local e vagas vazios; o banco não deixa PUBLICAR sem data de início.
-- - Regra de tipo cruzada (seletivo só em liga, vaga só em projeto; núcleo só publica evento por enquanto):
--     trigger de segurança, porque o CHECK não enxerga outra tabela. A RPC de criar (Fase 2) valida de novo.
-- - interesses_publicacao: "vou" / "tenho interesse" / "quero participar". Sem leitura direta (sem lista de nomes);
--     o trigger recusa interesse em item fictício. A RPC que grava chega com as telas.
-- - Leitura do aluno: só publicada, do próprio campus e de entidade ativa; o responsável vê os rascunhos da própria
--     entidade. Escrita: nenhuma para anon/authenticated (só RPC, Fase 1/2).

BEGIN;

-- ---------------------------------------------------------------------------
-- 1) Tabelas
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.publicacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instituicoes_id integer NOT NULL REFERENCES public.instituicoes(id),
  entidade_id uuid NOT NULL REFERENCES public.entidades(id) ON DELETE CASCADE,
  autor_id integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  ficticio boolean NOT NULL DEFAULT false,
  tipo text NOT NULL CONSTRAINT publicacoes_tipo_valido CHECK (tipo IN ('evento', 'aviso', 'seletivo', 'vaga')),
  titulo text NOT NULL CONSTRAINT publicacoes_titulo_tamanho CHECK (char_length(btrim(titulo)) BETWEEN 3 AND 140),
  descricao text CONSTRAINT publicacoes_descricao_tamanho CHECK (descricao IS NULL OR char_length(descricao) <= 4000),
  imagem_url text,
  status text NOT NULL DEFAULT 'rascunho' CONSTRAINT publicacoes_status_valido
    CHECK (status IN ('rascunho', 'publicada', 'encerrada', 'removida')),
  publicada_em timestamptz,
  expira_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT publicacoes_publicada_com_data CHECK (status <> 'publicada' OR publicada_em IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS publicacoes_feed_idx ON public.publicacoes (instituicoes_id, status, tipo, publicada_em DESC);
CREATE INDEX IF NOT EXISTS publicacoes_entidade_idx ON public.publicacoes (entidade_id, status);

CREATE TABLE IF NOT EXISTS public.eventos (
  publicacao_id uuid PRIMARY KEY REFERENCES public.publicacoes(id) ON DELETE CASCADE,
  inicio_em timestamptz,
  fim_em timestamptz,
  modalidade text CONSTRAINT eventos_modalidade_valida CHECK (modalidade IS NULL OR modalidade IN ('presencial', 'online', 'hibrido')),
  local_texto text CONSTRAINT eventos_local_tamanho CHECK (local_texto IS NULL OR char_length(local_texto) <= 200),
  link_externo text CONSTRAINT eventos_link_formato CHECK (link_externo IS NULL OR (link_externo ~* '^https://' AND char_length(link_externo) <= 500)),
  vagas integer CONSTRAINT eventos_vagas_valida CHECK (vagas IS NULL OR vagas BETWEEN 1 AND 100000),
  categoria_evento text CONSTRAINT eventos_categoria_tamanho CHECK (categoria_evento IS NULL OR char_length(categoria_evento) <= 60),
  CONSTRAINT eventos_fim_depois_do_inicio CHECK (fim_em IS NULL OR inicio_em IS NULL OR fim_em >= inicio_em)
);

CREATE TABLE IF NOT EXISTS public.seletivos (
  publicacao_id uuid PRIMARY KEY REFERENCES public.publicacoes(id) ON DELETE CASCADE,
  inscricao_ate timestamptz,
  requisitos text CONSTRAINT seletivos_requisitos_tamanho CHECK (requisitos IS NULL OR char_length(requisitos) <= 2000),
  link_inscricao text CONSTRAINT seletivos_link_formato CHECK (link_inscricao IS NULL OR (link_inscricao ~* '^https://' AND char_length(link_inscricao) <= 500)),
  etapas text CONSTRAINT seletivos_etapas_tamanho CHECK (etapas IS NULL OR char_length(etapas) <= 2000)
);

CREATE TABLE IF NOT EXISTS public.vagas_projeto (
  publicacao_id uuid PRIMARY KEY REFERENCES public.publicacoes(id) ON DELETE CASCADE,
  funcao text CONSTRAINT vagas_projeto_funcao_tamanho CHECK (funcao IS NULL OR char_length(funcao) <= 120),
  requisitos text CONSTRAINT vagas_projeto_requisitos_tamanho CHECK (requisitos IS NULL OR char_length(requisitos) <= 2000),
  carga_horaria_semanal integer CONSTRAINT vagas_projeto_carga_valida CHECK (carga_horaria_semanal IS NULL OR carga_horaria_semanal BETWEEN 1 AND 60),
  remunerada boolean,
  prazo timestamptz
);

CREATE TABLE IF NOT EXISTS public.interesses_publicacao (
  id bigserial PRIMARY KEY,
  publicacao_id uuid NOT NULL REFERENCES public.publicacoes(id) ON DELETE CASCADE,
  usuario_id integer NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  tipo text NOT NULL CONSTRAINT interesses_publicacao_tipo_valido CHECK (tipo IN ('vou', 'tenho_interesse', 'quero_participar')),
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publicacao_id, usuario_id, tipo)
);
CREATE INDEX IF NOT EXISTS interesses_publicacao_usuario_idx ON public.interesses_publicacao (usuario_id);

-- ---------------------------------------------------------------------------
-- 2) Triggers de segurança
-- ---------------------------------------------------------------------------

-- Publicação herda o campus da entidade; entidade fictícia só tem publicação fictícia; campus e entidade não mudam
CREATE OR REPLACE FUNCTION public.publicacoes_regras()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_ent public.entidades%ROWTYPE;
BEGIN
  SELECT * INTO v_ent FROM public.entidades WHERE id = NEW.entidade_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Entidade não encontrada.' USING ERRCODE = 'PT404';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.entidade_id IS DISTINCT FROM OLD.entidade_id
                           OR NEW.instituicoes_id IS DISTINCT FROM OLD.instituicoes_id
                           OR NEW.tipo IS DISTINCT FROM OLD.tipo) THEN
    RAISE EXCEPTION 'Entidade, campus e tipo da publicação não mudam.' USING ERRCODE = 'PT400';
  END IF;
  IF NEW.instituicoes_id IS DISTINCT FROM v_ent.instituicoes_id THEN
    RAISE EXCEPTION 'O campus da publicação precisa ser o da entidade.' USING ERRCODE = 'PT400';
  END IF;
  IF v_ent.ficticio AND NOT NEW.ficticio THEN
    RAISE EXCEPTION 'Entidade fictícia só publica item fictício.' USING ERRCODE = 'PT400';
  END IF;
  IF NEW.tipo = 'seletivo' AND v_ent.tipo <> 'liga' THEN
    RAISE EXCEPTION 'Seletivo é só de liga.' USING ERRCODE = 'PT400';
  END IF;
  IF NEW.tipo = 'vaga' AND v_ent.tipo <> 'projeto' THEN
    RAISE EXCEPTION 'Vaga é só de projeto.' USING ERRCODE = 'PT400';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS publicacoes_regras ON public.publicacoes;
CREATE TRIGGER publicacoes_regras BEFORE INSERT OR UPDATE ON public.publicacoes
  FOR EACH ROW EXECUTE FUNCTION public.publicacoes_regras();

-- Cada tabela 1:1 só aceita publicação do tipo dela; evento publicado precisa de data de início
CREATE OR REPLACE FUNCTION public.publicacao_tipo_confere()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_tipo text;
  v_esperado text;
BEGIN
  SELECT tipo INTO v_tipo FROM public.publicacoes WHERE id = NEW.publicacao_id;
  v_esperado := CASE TG_TABLE_NAME
    WHEN 'eventos' THEN 'evento' WHEN 'seletivos' THEN 'seletivo' WHEN 'vagas_projeto' THEN 'vaga' END;
  IF v_tipo IS DISTINCT FROM v_esperado THEN
    RAISE EXCEPTION 'O tipo da publicação não confere com %.', TG_TABLE_NAME USING ERRCODE = 'PT400';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS eventos_tipo_confere ON public.eventos;
CREATE TRIGGER eventos_tipo_confere BEFORE INSERT OR UPDATE ON public.eventos
  FOR EACH ROW EXECUTE FUNCTION public.publicacao_tipo_confere();
DROP TRIGGER IF EXISTS seletivos_tipo_confere ON public.seletivos;
CREATE TRIGGER seletivos_tipo_confere BEFORE INSERT OR UPDATE ON public.seletivos
  FOR EACH ROW EXECUTE FUNCTION public.publicacao_tipo_confere();
DROP TRIGGER IF EXISTS vagas_projeto_tipo_confere ON public.vagas_projeto;
CREATE TRIGGER vagas_projeto_tipo_confere BEFORE INSERT OR UPDATE ON public.vagas_projeto
  FOR EACH ROW EXECUTE FUNCTION public.publicacao_tipo_confere();

-- Evento publicado precisa de início (rascunho pode ficar sem). Cobre os dois lados: mudar o evento e mudar o status.
CREATE OR REPLACE FUNCTION public.evento_publicado_exige_inicio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_status text;
  v_tipo text;
  v_inicio timestamptz;
BEGIN
  IF TG_TABLE_NAME = 'eventos' THEN
    SELECT status INTO v_status FROM public.publicacoes WHERE id = NEW.publicacao_id;
    v_inicio := NEW.inicio_em;
    v_tipo := 'evento';
  ELSE
    v_status := NEW.status;
    v_tipo := NEW.tipo;
    SELECT inicio_em INTO v_inicio FROM public.eventos WHERE publicacao_id = NEW.id;
  END IF;
  IF v_tipo = 'evento' AND v_status = 'publicada' AND v_inicio IS NULL THEN
    RAISE EXCEPTION 'Evento publicado precisa de data de início.' USING ERRCODE = 'PT400';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS eventos_exige_inicio ON public.eventos;
CREATE TRIGGER eventos_exige_inicio BEFORE INSERT OR UPDATE ON public.eventos
  FOR EACH ROW EXECUTE FUNCTION public.evento_publicado_exige_inicio();
DROP TRIGGER IF EXISTS publicacoes_evento_exige_inicio ON public.publicacoes;
CREATE TRIGGER publicacoes_evento_exige_inicio BEFORE UPDATE ON public.publicacoes
  FOR EACH ROW EXECUTE FUNCTION public.evento_publicado_exige_inicio();

-- Item fictício não recebe "vou" nem "quero participar"
CREATE OR REPLACE FUNCTION public.interesse_recusa_ficticio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.publicacoes p WHERE p.id = NEW.publicacao_id AND p.ficticio) THEN
    RAISE EXCEPTION 'Item fictício não recebe interesse.' USING ERRCODE = 'PT403';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS interesse_recusa_ficticio ON public.interesses_publicacao;
CREATE TRIGGER interesse_recusa_ficticio BEFORE INSERT ON public.interesses_publicacao
  FOR EACH ROW EXECUTE FUNCTION public.interesse_recusa_ficticio();

REVOKE EXECUTE ON FUNCTION public.publicacoes_regras(), public.publicacao_tipo_confere(),
  public.evento_publicado_exige_inicio(), public.interesse_recusa_ficticio() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) Helper de leitura, RLS e grants
-- ---------------------------------------------------------------------------

-- Publicada, entidade ativa e mesmo campus de quem lê; ou responsável da entidade; ou aprovador
CREATE OR REPLACE FUNCTION public.publicacao_visivel(p_publicacao_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.publicacoes p
    WHERE p.id = p_publicacao_id
      AND (
        (p.status = 'publicada' AND p.instituicoes_id = public.meu_campus_id() AND public.entidade_ativa(p.entidade_id))
        OR public.sou_responsavel_da_entidade(p.entidade_id)
        OR public.sou_aprovador(p.instituicoes_id)
      )
  );
$$;
REVOKE EXECUTE ON FUNCTION public.publicacao_visivel(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publicacao_visivel(uuid) TO authenticated;

ALTER TABLE public.publicacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seletivos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vagas_projeto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interesses_publicacao ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.publicacoes, public.eventos, public.seletivos, public.vagas_projeto,
  public.interesses_publicacao FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.interesses_publicacao_id_seq FROM PUBLIC, anon, authenticated;

-- Colunas públicas (sem autor_id)
GRANT SELECT (id, instituicoes_id, entidade_id, ficticio, tipo, titulo, descricao, imagem_url, status,
              publicada_em, expira_em, criado_em) ON public.publicacoes TO authenticated;
GRANT SELECT ON public.eventos, public.seletivos, public.vagas_projeto TO authenticated;

DROP POLICY IF EXISTS publicacoes_leitura ON public.publicacoes;
CREATE POLICY publicacoes_leitura ON public.publicacoes FOR SELECT TO authenticated
  USING ((SELECT public.publicacao_visivel(id)));
DROP POLICY IF EXISTS eventos_leitura ON public.eventos;
CREATE POLICY eventos_leitura ON public.eventos FOR SELECT TO authenticated
  USING ((SELECT public.publicacao_visivel(publicacao_id)));
DROP POLICY IF EXISTS seletivos_leitura ON public.seletivos;
CREATE POLICY seletivos_leitura ON public.seletivos FOR SELECT TO authenticated
  USING ((SELECT public.publicacao_visivel(publicacao_id)));
DROP POLICY IF EXISTS vagas_projeto_leitura ON public.vagas_projeto;
CREATE POLICY vagas_projeto_leitura ON public.vagas_projeto FOR SELECT TO authenticated
  USING ((SELECT public.publicacao_visivel(publicacao_id)));

COMMIT;
