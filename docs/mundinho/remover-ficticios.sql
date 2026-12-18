-- Mundinho Universitário: remove SÓ os itens fictícios da carga inicial (entidades e publicações com ficticio = true).
-- Não toca em LACITE nem NITE (reais). Confirmar com o Lucas antes de rodar em produção.
-- Os eventos fictícios da LACITE saem junto com as publicações fictícias (ficticio = true).
-- Um bloco único (tudo ou nada). Libera a exclusão do log de decisões só dentro desta transação.

DO $$
BEGIN
  PERFORM set_config('mundinho.remocao_ficticio', 'sim', true);
  DELETE FROM public.publicacoes WHERE ficticio = true;          -- eventos, vagas e interesses saem em cascata
  DELETE FROM public.entidades   WHERE ficticio = true;          -- decisões e membros saem em cascata
END
$$;
