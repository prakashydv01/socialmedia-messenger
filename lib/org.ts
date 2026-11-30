import { supabaseServer } from "@/lib/supabase/server";

// Signed-in user plus their workspace and role (RLS lets them read their own membership).
export async function getMe() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: m } = await sb.from("org_members").select("org_id, role").eq("user_id", user.id).limit(1).maybeSingle();
  return { user, orgId: m?.org_id as string | undefined, role: m?.role as string | undefined };
}

export const canManage = (role?: string) => role === "owner" || role === "admin";
