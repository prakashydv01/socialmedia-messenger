import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { encrypt } from "@/lib/crypto";
import { graph, GRAPH } from "@/lib/meta";

export async function GET(req: NextRequest) {
  const home = (q: string) => NextResponse.redirect(`${process.env.APP_URL}/inbox?${q}`);
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return home("connect=cancelled");
  if (!p.get("state") || p.get("state") !== req.cookies.get("meta_state")?.value) return home("connect=invalid_state");

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.redirect(`${process.env.APP_URL}/login`);
  const { data: member } = await sb.from("org_members").select("org_id").eq("user_id", user.id).limit(1).single();
  if (!member) return home("connect=no_org");

  try {
    // 1. code -> short-lived user token -> long-lived user token
    const redirect_uri = `${process.env.APP_URL}/api/meta/callback`;
    const t1 = await (await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({
      client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET!,
      redirect_uri, code: p.get("code")!,
    }))).json();
    if (!t1.access_token) throw new Error(t1?.error?.message || "token exchange failed");
    const t2 = await (await fetch(`${GRAPH}/oauth/access_token?` + new URLSearchParams({
      grant_type: "fb_exchange_token", client_id: process.env.META_APP_ID!,
      client_secret: process.env.META_APP_SECRET!, fb_exchange_token: t1.access_token,
    }))).json();
    const userToken = t2.access_token || t1.access_token;

    // 2. Pages the user granted
    const pages = await graph<{ data: any[] }>(
      "/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}", userToken);

    const db = supabaseAdmin();
    let connected = 0, taken = 0;

    // true when a different workspace already owns this account
    const ownedElsewhere = async (channel: string, id: string) => {
      const { data } = await db.from("channel_connections").select("org_id")
        .eq("channel", channel).eq("external_account_id", id).maybeSingle();
      return !!data && data.org_id !== member.org_id;
    };

    for (const pg of pages.data) {
      if (await ownedElsewhere("facebook", pg.id)) { taken++; continue; }

      const enc = encrypt(pg.access_token);
      await db.from("channel_connections").upsert({
        org_id: member.org_id, channel: "facebook", external_account_id: pg.id, page_id: pg.id,
        display_name: pg.name, access_token_encrypted: enc, status: "active",
      }, { onConflict: "channel,external_account_id" });

      if (pg.instagram_business_account) {
        const ig = pg.instagram_business_account;
        if (await ownedElsewhere("instagram", ig.id)) {
          taken++;
        } else {
          await db.from("channel_connections").upsert({
            org_id: member.org_id, channel: "instagram", external_account_id: ig.id, page_id: pg.id,
            display_name: ig.username ? `@${ig.username}` : pg.name, access_token_encrypted: enc, status: "active",
          }, { onConflict: "channel,external_account_id" });
        }
      }

      // 3. Subscribe this Page to message webhooks
      await graph(`/${pg.id}/subscribed_apps?subscribed_fields=messages,messaging_postbacks`, pg.access_token, { method: "POST" });
      connected++;
    }

    const status = taken === 0 ? "ok" : connected === 0 ? "taken" : "partial";
    const res = home(`connect=${status}`);
    res.cookies.delete("meta_state");
    return res;
  } catch (e: any) {
    console.error("meta callback", e);
    return home("connect=failed");
  }
}