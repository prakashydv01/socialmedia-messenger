import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { canManage, getMe } from "@/lib/org";

export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me?.orgId || !canManage(me.role)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const { userId } = await req.json();
  const db = supabaseAdmin();
  const { data: target } = await db.from("org_members").select("role").eq("org_id", me.orgId).eq("user_id", userId).maybeSingle();
  if (!target) return NextResponse.json({ error: "Member not found." }, { status: 404 });
  if (target.role === "owner") return NextResponse.json({ error: "The owner cannot be removed." }, { status: 400 });
  if (target.role === "admin" && me.role !== "owner") return NextResponse.json({ error: "Only the owner can remove an admin." }, { status: 403 });

  await db.from("org_members").delete().eq("org_id", me.orgId).eq("user_id", userId);

  // Give the removed person a fresh, empty workspace so they are not locked out.
  const { data: u } = await db.auth.admin.getUserById(userId);
  const { data: org } = await db.from("organizations")
    .insert({ name: `${(u.user?.email ?? "user").split("@")[0]}'s workspace` }).select("id").single();
  if (org) await db.from("org_members").insert({ org_id: org.id, user_id: userId, role: "owner" });
  return NextResponse.json({ ok: true });
}
