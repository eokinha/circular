// Início comum das páginas de área (Eventos, Ligas e Núcleos, Projetos, Serviços):
// só logado, sempre no campus do próprio aluno.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GetServerSidePropsContext, Redirect } from "next";
import { urlLogin } from "@/lib/avisos-login";
import { getResumoUsuarioNavbar } from "@/lib/queries";
import { createServerClient } from "@/lib/supabase";

export async function contextoArea(
  ctx: GetServerSidePropsContext,
  destino: string
): Promise<{ supabase: SupabaseClient; campusId: number; campusNome: string | null } | { redirect: Redirect }> {
  const supabase = createServerClient(ctx);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { redirect: { destination: urlLogin("catalogo", destino), permanent: false } };

  const resumo = await getResumoUsuarioNavbar(supabase).catch(() => null);
  if (!resumo?.instituicoes_id) return { redirect: { destination: "/onboarding", permanent: false } };

  return { supabase, campusId: resumo.instituicoes_id, campusNome: resumo.instituicao_nome };
}
