import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { canManage, getMe } from "@/lib/org";
import TeamClient from "./TeamClient";

export default async function TeamPage() {
  const me = await getMe();
  if (!me?.orgId) redirect("/inbox");
  const db = supabaseAdmin();

  const { data: ms } = await db.from("org_members").select("user_id, role").eq("org_id", me.orgId);
  const members = await Promise.all((ms ?? []).map(async (m) => ({
    ...m, email: (await db.auth.admin.getUserById(m.user_id)).data.user?.email ?? "unknown",
  })));
  const { data: invs } = await db.from("invitations").select("id, email, role, token")
    .eq("org_id", me.orgId).is("accepted_at", null).gt("expires_at", new Date().toISOString());
  const invites = (invs ?? []).map((i) => ({ id: i.id, email: i.email, role: i.role, link: `${process.env.APP_URL}/invite/${i.token}` }));

  return (
    <main className="page">
      <a href="/inbox">&larr; Back to inbox</a>
      <h1 style={{ marginTop: 12 }}>Team</h1>
      <p style={{ color: "var(--muted)", margin: 0 }}>Everyone here shares this workspace's inbox and connected accounts.</p>
      <TeamClient members={members} invites={invites} manage={canManage(me.role)} myId={me.user.id} myRole={me.role ?? "staff"} />
    </main>
  );
}
