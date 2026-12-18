-- Migração 36: Mundinho Universitário, base das entidades (ligas, projetos e núcleos)
--
-- Só ENTIDADES publicam no Mundinho (liga, projeto ou núcleo). Esta migração cria só o que é novo; nenhuma tabela
-- existente é alterada (nem os anúncios do Mercado). Para desfazer: docs/mundinho/rollback-fase1.sql.
--
-- - papeis_sistema: papéis de sistema (aprovador, moderador de campus). is_admin() já implica aprovador.
-- - entidades: tipo liga | projeto | nucleo; status pendente | ativa | pausada | reprovada.
--     ficticio        = exemplo inventado (selo e prefixo [Fictício] em toda tela; sem "vou"; removível de uma vez)
--     dados_temporarios = entidade real, mas com campos ainda sem dado (aparece [Temporário] ... a definir)
-- - entidade_membros: responsável (por convite aceito) e membro (opt-in; só aparece no perfil se aceitou).
-- - entidade_solicitacoes: pedido de criação, com nome/contato do coordenador e a comprovação (arquivo no bucket
--     PRIVADO comprovacoes-entidades). Dado pessoal: retenção em reter_ate (ver docs/mundinho/fase0-spec.md, item 6).
-- - entidade_decisoes: log só de inserção (aprovou, reprovou, pausou), com motivo obrigatório.
-- - Escrita: nenhuma tabela dá INSERT/UPDATE/DELETE para anon/authenticated. As RPCs de escrita (pedir entidade,
--     aprovar, convidar…) chegam na Fase 1 com as telas. Hoje só o admin grava (SQL com "sim").
-- - Leitura do aluno: só entidades ATIVAS do próprio campus (e as próprias pendentes). Colunas internas
--     (motivo_moderacao, criado_por, aprovado_por) não têm GRANT. Membros, solicitações e decisões não têm leitura direta.
-- - Bucket comprovacoes-entidades: privado, 5 MB, PDF/JPG/PNG, SEM nenhuma política em storage.objects
--     (nem leitura pública, nem authenticated). Só o servidor com a chave de serviço (URL assinada) acessa.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1) Papéis de sistema
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.papeis_sistema (
  id bigserial PRIMARY KEY,
  usuario_id integer NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  papel text NOT NULL CONSTRAINT papeis_sistema_papel_valido CHECK (papel IN ('aprovador', 'moderador_campus')),
  instituicoes_id integer REFERENCES public.instituicoes(id),   -- NULL = todos os campi
  concedido_por integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  concedido_em timestamptz NOT NULL DEFAULT now(),
  revogado_em timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS papeis_sistema_ativo_uq
  ON public.papeis_sistema (usuario_id, papel, COALESCE(instituicoes_id, 0)) WHERE revogado_em IS NULL;

-- ---------------------------------------------------------------------------
-- 2) Entidades
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.entidades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instituicoes_id integer NOT NULL REFERENCES public.instituicoes(id),
  tipo text NOT NULL CONSTRAINT entidades_tipo_valido CHECK (tipo IN ('liga', 'projeto', 'nucleo')),
  nome text NOT NULL CONSTRAINT entidades_nome_tamanho CHECK (char_length(btrim(nome)) BETWEEN 2 AND 120),
  slug text NOT NULL CONSTRAINT entidades_slug_formato CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  descricao text CONSTRAINT entidades_descricao_tamanho CHECK (descricao IS NULL OR char_length(descricao) <= 2000),
  curso_ou_area text CONSTRAINT entidades_curso_tamanho CHECK (curso_ou_area IS NULL OR char_length(curso_ou_area) <= 120),
  -- só liga e núcleo
  area_academica text CONSTRAINT entidades_area_tamanho CHECK (area_academica IS NULL OR char_length(area_academica) <= 120),
  -- só projeto
  categoria_projeto text CONSTRAINT entidades_categoria_tamanho CHECK (categoria_projeto IS NULL OR char_length(categoria_projeto) <= 80),
  orientador text CONSTRAINT entidades_orientador_tamanho CHECK (orientador IS NULL OR char_length(orientador) <= 120),
  avatar_url text,
  capa_url text,
  contato_publico text CONSTRAINT entidades_contato_tamanho CHECK (contato_publico IS NULL OR char_length(contato_publico) <= 200),
  status text NOT NULL DEFAULT 'pendente' CONSTRAINT entidades_status_valido
    CHECK (status IN ('pendente', 'ativa', 'pausada', 'reprovada')),
  motivo_moderacao text,
  ficticio boolean NOT NULL DEFAULT false,
  dados_temporarios boolean NOT NULL DEFAULT false,
  aprovado_por integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  aprovado_em timestamptz,
  criado_por integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entidades_campos_de_projeto CHECK (tipo = 'projeto' OR (categoria_projeto IS NULL AND orientador IS NULL)),
  CONSTRAINT entidades_campo_de_liga CHECK (tipo IN ('liga', 'nucleo') OR area_academica IS NULL),
  CONSTRAINT entidades_ativa_com_aprovacao CHECK (status <> 'ativa' OR aprovado_em IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS entidades_slug_campus_uq ON public.entidades (instituicoes_id, slug);
CREATE INDEX IF NOT EXISTS entidades_campus_status_idx ON public.entidades (instituicoes_id, tipo, status);
CREATE INDEX IF NOT EXISTS entidades_ficticio_idx ON public.entidades (id) WHERE ficticio;

-- Campus e tipo não mudam depois de criados
CREATE OR REPLACE FUNCTION public.entidades_campos_imutaveis()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.instituicoes_id IS DISTINCT FROM OLD.instituicoes_id OR NEW.tipo IS DISTINCT FROM OLD.tipo THEN
    RAISE EXCEPTION 'Campus e tipo da entidade não mudam depois de criados.' USING ERRCODE = 'PT400';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS entidades_campos_imutaveis ON public.entidades;
CREATE TRIGGER entidades_campos_imutaveis BEFORE UPDATE ON public.entidades
  FOR EACH ROW EXECUTE FUNCTION public.entidades_campos_imutaveis();

-- ---------------------------------------------------------------------------
-- 3) Membros, pedidos de criação e decisões
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.entidade_membros (
  id bigserial PRIMARY KEY,
  entidade_id uuid NOT NULL REFERENCES public.entidades(id) ON DELETE CASCADE,
  usuario_id integer NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  papel text NOT NULL CONSTRAINT entidade_membros_papel_valido CHECK (papel IN ('responsavel', 'membro')),
  status text NOT NULL DEFAULT 'convidado' CONSTRAINT entidade_membros_status_valido
    CHECK (status IN ('convidado', 'ativo', 'recusado')),
  exibir_no_perfil boolean NOT NULL DEFAULT false,
  convidado_por integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entidade_id, usuario_id),
  -- só aparece no perfil quem aceitou
  CONSTRAINT entidade_membros_exibir_so_se_aceitou CHECK (NOT exibir_no_perfil OR status = 'ativo')
);
CREATE INDEX IF NOT EXISTS entidade_membros_usuario_idx ON public.entidade_membros (usuario_id, status);

CREATE TABLE IF NOT EXISTS public.entidade_solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entidade_id uuid NOT NULL REFERENCES public.entidades(id) ON DELETE CASCADE,
  solicitante_id integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  coordenador_nome text CONSTRAINT entidade_solic_coord_nome_tamanho CHECK (coordenador_nome IS NULL OR char_length(coordenador_nome) <= 120),
  coordenador_contato text CONSTRAINT entidade_solic_coord_contato_tamanho CHECK (coordenador_contato IS NULL OR char_length(coordenador_contato) <= 200),
  comprovacao_path text,            -- caminho no bucket PRIVADO comprovacoes-entidades: {id}/arquivo
  comprovacao_tipo text CONSTRAINT entidade_solic_tipo_valido
    CHECK (comprovacao_tipo IS NULL OR comprovacao_tipo IN ('application/pdf', 'image/jpeg', 'image/png')),
  enviado_em timestamptz NOT NULL DEFAULT now(),
  reter_ate timestamptz,            -- quando o arquivo e o contato do coordenador devem ser apagados
  apagado_em timestamptz
);
CREATE INDEX IF NOT EXISTS entidade_solicitacoes_entidade_idx ON public.entidade_solicitacoes (entidade_id);
CREATE INDEX IF NOT EXISTS entidade_solicitacoes_reter_idx ON public.entidade_solicitacoes (reter_ate) WHERE apagado_em IS NULL;

CREATE TABLE IF NOT EXISTS public.entidade_decisoes (
  id bigserial PRIMARY KEY,
  entidade_id uuid NOT NULL REFERENCES public.entidades(id) ON DELETE CASCADE,
  decisao text NOT NULL CONSTRAINT entidade_decisoes_decisao_valida
    CHECK (decisao IN ('aprovada', 'reprovada', 'pausada', 'reativada')),
  motivo text NOT NULL CONSTRAINT entidade_decisoes_motivo_obrigatorio CHECK (char_length(btrim(motivo)) BETWEEN 3 AND 1000),
  decidido_por integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  decidido_em timestamptz NOT NULL DEFAULT now(),
  autoaprovada boolean NOT NULL DEFAULT false      -- quem decidiu é o próprio solicitante
);
CREATE INDEX IF NOT EXISTS entidade_decisoes_entidade_idx ON public.entidade_decisoes (entidade_id, decidido_em DESC);

-- Log só de inserção: ninguém edita. Apagar só junto com a remoção de itens fictícios (RPC de admin liga
-- mundinho.remocao_ficticio = 'sim' dentro da própria transação).
CREATE OR REPLACE FUNCTION public.entidade_decisoes_so_insercao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('mundinho.remocao_ficticio', true) = 'sim' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'O registro de decisões só aceita inserção.' USING ERRCODE = 'PT403';
END;
$$;
DROP TRIGGER IF EXISTS entidade_decisoes_so_insercao ON public.entidade_decisoes;
CREATE TRIGGER entidade_decisoes_so_insercao BEFORE UPDATE OR DELETE ON public.entidade_decisoes
  FOR EACH ROW EXECUTE FUNCTION public.entidade_decisoes_so_insercao();
DROP TRIGGER IF EXISTS entidade_decisoes_sem_truncate ON public.entidade_decisoes;
CREATE TRIGGER entidade_decisoes_sem_truncate BEFORE TRUNCATE ON public.entidade_decisoes
  FOR EACH STATEMENT EXECUTE FUNCTION public.entidade_decisoes_so_insercao();

-- ---------------------------------------------------------------------------
-- 4) Helpers (SECURITY DEFINER: evitam recursão nas políticas)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sou_aprovador(p_campus integer DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.papeis_sistema p
    WHERE p.usuario_id = public.meu_usuario_id() AND p.papel = 'aprovador' AND p.revogado_em IS NULL
      AND (p.instituicoes_id IS NULL OR p.instituicoes_id = p_campus)
  );
$$;

CREATE OR REPLACE FUNCTION public.sou_responsavel_da_entidade(p_entidade_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.entidade_membros m
    WHERE m.entidade_id = p_entidade_id AND m.usuario_id = public.meu_usuario_id()
      AND m.papel = 'responsavel' AND m.status = 'ativo'
  );
$$;

CREATE OR REPLACE FUNCTION public.entidade_ativa(p_entidade_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.entidades e WHERE e.id = p_entidade_id AND e.status = 'ativa');
$$;

REVOKE EXECUTE ON FUNCTION public.sou_aprovador(integer), public.sou_responsavel_da_entidade(uuid),
  public.entidade_ativa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sou_aprovador(integer), public.sou_responsavel_da_entidade(uuid),
  public.entidade_ativa(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.entidades_campos_imutaveis(), public.entidade_decisoes_so_insercao()
  FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5) RLS e grants
-- ---------------------------------------------------------------------------

ALTER TABLE public.papeis_sistema ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entidade_membros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entidade_solicitacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entidade_decisoes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.papeis_sistema, public.entidades, public.entidade_membros,
  public.entidade_solicitacoes, public.entidade_decisoes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.papeis_sistema_id_seq, public.entidade_membros_id_seq,
  public.entidade_decisoes_id_seq FROM PUBLIC, anon, authenticated;

-- Entidades: só as colunas públicas (sem motivo_moderacao, criado_por, aprovado_por)
GRANT SELECT (id, instituicoes_id, tipo, nome, slug, descricao, curso_ou_area, area_academica, categoria_projeto,
              orientador, avatar_url, capa_url, contato_publico, status, ficticio, dados_temporarios, criado_em)
  ON public.entidades TO authenticated;

DROP POLICY IF EXISTS entidades_leitura_campus ON public.entidades;
CREATE POLICY entidades_leitura_campus ON public.entidades FOR SELECT TO authenticated
  USING (
    (status = 'ativa' AND instituicoes_id = (SELECT public.meu_campus_id()))
    OR (SELECT public.sou_responsavel_da_entidade(id))
    OR (SELECT public.sou_aprovador(instituicoes_id))
  );

-- ---------------------------------------------------------------------------
-- 6) Bucket PRIVADO das comprovações (sem nenhuma política em storage.objects)
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('comprovacoes-entidades', 'comprovacoes-entidades', false, 5242880,
        ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

COMMIT;
