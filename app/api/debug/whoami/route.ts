import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const [mine, memberships, all] = await Promise.all([
    sb.from("conversations").select("id", { count: "exact", head: true }),
    sb.from("org_members").select("org_id, role"),
    supabaseAdmin().from("conversations").select("id", { count: "exact", head: true }),
  ]);
  return NextResponse.json({
    signedInAs: user?.email ?? null,
    myMemberships: memberships.data,
    conversationsICanSee: mine.count,
    conversationsInDatabase: all.count,
  });
}