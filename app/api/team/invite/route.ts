import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import { canManage, getMe } from "@/lib/org";

export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me?.orgId || !canManage(me.role)) return NextResponse.json({ error: "Only owners and admins can invite." }, { status: 403 });
  const body = await req.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const role = body.role === "admin" ? "admin" : "staff";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const db = supabaseAdmin();
  await db.from("invitations").delete().eq("org_id", me.orgId).eq("email", email).is("accepted_at", null);
  const token = randomBytes(24).toString("hex");
  const { error } = await db.from("invitations").insert({ org_id: me.orgId, email, role, token, invited_by: me.user.id });
  if (error) return NextResponse.json({ error: "Could not create the invitation." }, { status: 500 });
  return NextResponse.json({ link: `${process.env.APP_URL}/invite/${token}` });
}
