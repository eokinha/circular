-- Mundinho Universitário: carga inicial (Fase 1), feita pelo admin com "sim" do Lucas.
-- Só INSERT, num bloco único (tudo ou nada). Não toca em nenhuma tabela antiga (produtos, lojas, usuarios...).
-- Campus 5 (Unijorge), responsável/aprovador: usuarios.id = 24 (Lucas).
--
-- Reais, marcadas [Temporário] (nome por extenso, descrição, logo, contato e responsáveis ainda a definir):
--   LACITE (liga), NITE (núcleo)
-- Exemplos inventados, marcados [Fictício] (ficticio = true; não recebem "vou" nem "quero participar"):
--   2 projetos, 1 vaga de projeto, 2 eventos publicados na LACITE
--
-- Para remover só os fictícios: docs/mundinho/remover-ficticios.sql

DO $$
DECLARE
  c_campus constant integer := 5;
  c_admin  constant integer := 24;
  v_lacite uuid; v_nite uuid; v_pa uuid; v_pb uuid;
  v_ev1 uuid; v_ev2 uuid; v_vaga uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.usuarios WHERE id = c_admin AND instituicoes_id = c_campus) THEN
    RAISE EXCEPTION 'Usuário admin % do campus % não encontrado; carga cancelada.', c_admin, c_campus;
  END IF;
  IF EXISTS (SELECT 1 FROM public.entidades WHERE instituicoes_id = c_campus
             AND slug IN ('lacite', 'nite', 'ficticio-projeto-exemplo-a', 'ficticio-projeto-exemplo-b')) THEN
    RAISE EXCEPTION 'Carga inicial já existe; nada foi inserido.';
  END IF;

  -- Entidades reais (dados temporários)
  INSERT INTO public.entidades (instituicoes_id, tipo, nome, slug, descricao, status, dados_temporarios,
                                aprovado_por, aprovado_em, criado_por)
  VALUES (c_campus, 'liga', 'LACITE', 'lacite', '[Temporário] Descrição a definir pelo responsável.',
          'ativa', true, c_admin, now(), c_admin)
  RETURNING id INTO v_lacite;

  INSERT INTO public.entidades (instituicoes_id, tipo, nome, slug, descricao, status, dados_temporarios,
                                aprovado_por, aprovado_em, criado_por)
  VALUES (c_campus, 'nucleo', 'NITE', 'nite', '[Temporário] Descrição a definir pelo responsável.',
          'ativa', true, c_admin, now(), c_admin)
  RETURNING id INTO v_nite;

  -- Projetos fictícios
  INSERT INTO public.entidades (instituicoes_id, tipo, nome, slug, descricao, status, ficticio,
                                aprovado_por, aprovado_em, criado_por)
  VALUES (c_campus, 'projeto', '[Fictício] Projeto Exemplo A', 'ficticio-projeto-exemplo-a',
          '[Fictício] Projeto de exemplo para demonstração. Nada aqui é real.', 'ativa', true, c_admin, now(), c_admin)
  RETURNING id INTO v_pa;

  INSERT INTO public.entidades (instituicoes_id, tipo, nome, slug, descricao, status, ficticio,
                                aprovado_por, aprovado_em, criado_por)
  VALUES (c_campus, 'projeto', '[Fictício] Projeto Exemplo B', 'ficticio-projeto-exemplo-b',
          '[Fictício] Projeto de exemplo para demonstração. Nada aqui é real.', 'ativa', true, c_admin, now(), c_admin)
  RETURNING id INTO v_pb;

  -- Responsável das entidades reais
  INSERT INTO public.entidade_membros (entidade_id, usuario_id, papel, status, convidado_por)
  VALUES (v_lacite, c_admin, 'responsavel', 'ativo', c_admin),
         (v_nite,   c_admin, 'responsavel', 'ativo', c_admin);

  -- Registro de decisão (obrigatório e só de inserção)
  INSERT INTO public.entidade_decisoes (entidade_id, decisao, motivo, decidido_por) VALUES
    (v_lacite, 'aprovada', 'carga inicial feita pelo admin', c_admin),
    (v_nite,   'aprovada', 'carga inicial feita pelo admin', c_admin),
    (v_pa,     'aprovada', 'carga inicial feita pelo admin (exemplo fictício)', c_admin),
    (v_pb,     'aprovada', 'carga inicial feita pelo admin (exemplo fictício)', c_admin);

  -- Vaga fictícia no Projeto Exemplo B
  INSERT INTO public.publicacoes (instituicoes_id, entidade_id, autor_id, ficticio, tipo, titulo, descricao, status, publicada_em)
  VALUES (c_campus, v_pb, c_admin, true, 'vaga', '[Fictício] Vaga de exemplo',
          '[Fictício] Vaga de exemplo para demonstração. Nada aqui é real.', 'publicada', now())
  RETURNING id INTO v_vaga;
  INSERT INTO public.vagas_projeto (publicacao_id, funcao) VALUES (v_vaga, '[Fictício] Função de exemplo');

  -- Eventos fictícios publicados pela LACITE (a entidade é real; os eventos é que são exemplos)
  INSERT INTO public.publicacoes (instituicoes_id, entidade_id, autor_id, ficticio, tipo, titulo, descricao, status, publicada_em)
  VALUES (c_campus, v_lacite, c_admin, true, 'evento', '[Fictício] Lacite Opening',
          '[Fictício] Evento de exemplo para demonstração. Nada aqui é real.', 'publicada', now())
  RETURNING id INTO v_ev1;
  INSERT INTO public.eventos (publicacao_id, inicio_em, modalidade, local_texto, vagas)
  VALUES (v_ev1, timestamptz '2027-03-10 19:00:00-03', 'presencial', '[Fictício] Auditório de exemplo', 50);

  INSERT INTO public.publicacoes (instituicoes_id, entidade_id, autor_id, ficticio, tipo, titulo, descricao, status, publicada_em)
  VALUES (c_campus, v_lacite, c_admin, true, 'evento', '[Fictício] Carrer Day by Lacite',
          '[Fictício] Evento de exemplo para demonstração. Nada aqui é real.', 'publicada', now())
  RETURNING id INTO v_ev2;
  INSERT INTO public.eventos (publicacao_id, inicio_em, modalidade, local_texto, vagas)
  VALUES (v_ev2, timestamptz '2027-03-24 18:30:00-03', 'presencial', '[Fictício] Espaço de exemplo', 80);
END
$$;
