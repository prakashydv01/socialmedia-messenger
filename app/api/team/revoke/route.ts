import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { canManage, getMe } from "@/lib/org";

export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me?.orgId || !canManage(me.role)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const { invitationId } = await req.json();
  await supabaseAdmin().from("invitations").delete().eq("id", invitationId).eq("org_id", me.orgId).is("accepted_at", null);
  return NextResponse.json({ ok: true });
}
