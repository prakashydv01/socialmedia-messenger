import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import { graph } from "@/lib/meta";
import { canManage, getMe } from "@/lib/org";

export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me?.orgId || !canManage(me.role)) {
    return NextResponse.json({ error: "Only owners and admins can disconnect accounts." }, { status: 403 });
  }
  const { connectionId } = await req.json();
  const db = supabaseAdmin();
  const { data: conn } = await db.from("channel_connections")
    .select("id, page_id, access_token_encrypted").eq("id", connectionId).eq("org_id", me.orgId).maybeSingle();
  if (!conn) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  // Deleting the connection also deletes its conversations and messages (cascade).
  await db.from("channel_connections").delete().eq("id", conn.id);

  // Remove contacts that no longer have any conversation in this workspace.
  const { data: keep } = await db.from("conversations").select("contact_id").eq("org_id", me.orgId);
  const ids = (keep ?? []).map((c) => c.contact_id);
  const del = db.from("contacts").delete().eq("org_id", me.orgId);
  await (ids.length ? del.not("id", "in", `(${ids.join(",")})`) : del);

  // Stop Meta sending events once no connection (Facebook or Instagram) uses this Page.
  if (conn.page_id) {
    const { count } = await db.from("channel_connections").select("id", { count: "exact", head: true }).eq("page_id", conn.page_id);
    if (!count) {
      try { await graph(`/${conn.page_id}/subscribed_apps`, decrypt(conn.access_token_encrypted), { method: "DELETE" }); } catch {}
    }
  }
  return NextResponse.json({ ok: true });
}
