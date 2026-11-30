import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getMe } from "@/lib/org";

export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { token } = await req.json();
  const db = supabaseAdmin();

  const { data: inv } = await db.from("invitations").select("*").eq("token", token).maybeSingle();
  if (!inv || inv.accepted_at || new Date(inv.expires_at) < new Date()) {
    return NextResponse.json({ error: "This invitation is invalid or has expired." }, { status: 400 });
  }
  if ((me.user.email ?? "").toLowerCase() !== inv.email) {
    return NextResponse.json({ error: `This invitation is for ${inv.email}.` }, { status: 403 });
  }

  // Each account belongs to one workspace. Only an empty, solo workspace can be replaced.
  const { data: mine } = await db.from("org_members").select("org_id").eq("user_id", me.user.id);
  const others = (mine ?? []).filter((m) => m.org_id !== inv.org_id);
  for (const m of others) {
    const [{ count: conns }, { count: people }] = await Promise.all([
      db.from("channel_connections").select("id", { count: "exact", head: true }).eq("org_id", m.org_id),
      db.from("org_members").select("user_id", { count: "exact", head: true }).eq("org_id", m.org_id),
    ]);
    if ((conns ?? 0) > 0 || (people ?? 0) > 1) {
      return NextResponse.json({ error: "This account already has its own workspace. Use a different email for this invitation." }, { status: 409 });
    }
  }
  for (const m of others) await db.from("organizations").delete().eq("id", m.org_id);

  if (!(mine ?? []).some((m) => m.org_id === inv.org_id)) {
    await db.from("org_members").insert({ org_id: inv.org_id, user_id: me.user.id, role: inv.role });
  }
  await db.from("invitations").update({ accepted_at: new Date().toISOString() }).eq("id", inv.id);
  return NextResponse.json({ ok: true });
}
