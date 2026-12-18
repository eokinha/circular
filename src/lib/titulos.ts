// Título da aba por rota (aplicado no _app). Páginas com título dinâmico (anúncio, perfil, painel,
// anunciar) definem o próprio <title>, que tem prioridade. Rota nova: adicionar aqui.
export const TITULO_PADRAO = "Mundinho: seu lugar no campus";

const TITULOS_POR_ROTA: Record<string, string> = {
  "/": TITULO_PADRAO,
  "/listagem": "Anúncios do seu campus • Mundinho Universitário",
  "/eventos": "Eventos • Mundinho Universitário",
  "/ligas": "Ligas e Núcleos • Mundinho Universitário",
  "/projetos": "Projetos • Mundinho Universitário",
  "/servicos": "Serviços • Mundinho Universitário",
  "/login": "Entrar • Mundinho Universitário",
  "/cadastro": "Criar conta • Mundinho Universitário",
  "/esqueci-senha": "Recuperar senha • Mundinho Universitário",
  "/redefinir-senha": "Nova senha • Mundinho Universitário",
  "/confirmar-email": "Confirmar e-mail • Mundinho Universitário",
  "/onboarding": "Boas-vindas • Mundinho Universitário",
  "/anunciar": "Anunciar • Mundinho Universitário",
  "/ajuda": "Ajuda • Mundinho Universitário",
  "/termos": "Termos de Uso • Mundinho Universitário",
  "/privacidade": "Política de Privacidade • Mundinho Universitário",
  "/painel": "Painel • Mundinho Universitário",
  "/painel/suporte": "Suporte • Mundinho Universitário",
  "/mensagens": "Mensagens • Mundinho Universitário",
  "/admin/contas": "Contas • Admin Mundinho",
  "/admin/lojas": "Lojas e destaques • Admin Mundinho",
  "/admin/imagens": "Imagens • Admin Mundinho",
  "/admin/denuncias": "Denúncias • Admin Mundinho",
  "/admin/comentarios": "Comentários • Admin Mundinho",
  "/admin/suporte": "Suporte • Admin Mundinho",
  "/404": "Página não encontrada • Mundinho Universitário",
};

// Recebe router.pathname (ex.: "/anuncio/[id]"); rota sem título próprio fica com o padrão
export function tituloDaRota(pathname: string): string {
  return TITULOS_POR_ROTA[pathname] ?? TITULO_PADRAO;
}
