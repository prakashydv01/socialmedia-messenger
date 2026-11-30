import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import { graph, verifySignature } from "@/lib/meta";

// Meta calls this once to verify the webhook URL.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(p.get("hub.challenge"), { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"))) {
    return new NextResponse("Bad signature", { status: 401 });
  }
  const body = JSON.parse(raw);
  const channel = body.object === "instagram" ? "instagram" : body.object === "page" ? "facebook" : null;
  if (!channel) return NextResponse.json({ ok: true });

  try {
    for (const entry of body.entry ?? []) {
      for (const ev of entry.messaging ?? []) {
        await handleEvent(channel, String(entry.id), ev);
      }
    }
  } catch (e) {
    console.error("webhook error", e); // still return 200 so Meta does not retry forever
  }
  return NextResponse.json({ ok: true });
}

async function handleEvent(channel: "facebook" | "instagram", accountId: string, ev: any) {
  const msg = ev.message;
  if (!msg || msg.is_echo) return; // ignore delivery/read receipts and our own echoes

  const db = supabaseAdmin();
  const { data: conn } = await db
    .from("channel_connections")
    .select("id, org_id, access_token_encrypted")
    .eq("channel", channel).eq("external_account_id", accountId).eq("status", "active")
    .maybeSingle();
  if (!conn) return;

  const senderId = String(ev.sender.id);
  const text: string | null = msg.text ?? null;
    const seen = new Set<string>();
  const attachments = (msg.attachments ?? [])
    .map((a: any) => ({ type: a.type, url: a.payload?.url }))
    .filter((a: any) => !a.url || (!seen.has(a.url) && seen.add(a.url)));
  const preview = text ?? (attachments.length ? `[${attachments[0].type}]` : "[message]");

  // Contact (fetch name once, best effort)
  let { data: contact } = await db.from("contacts").select("id")
    .eq("org_id", conn.org_id).eq("channel", channel).eq("external_id", senderId).maybeSingle();
  if (!contact) {
    let name: string | null = null, avatar: string | null = null;
    try {
      const fields = channel === "facebook" ? "name,profile_pic" : "name,username,profile_pic";
      const p = await graph<any>(`/${senderId}?fields=${fields}`, decrypt(conn.access_token_encrypted));
      name = p.name || p.username || null; avatar = p.profile_pic || null;
    } catch {}
    const ins = await db.from("contacts")
      .insert({ org_id: conn.org_id, channel, external_id: senderId, name, avatar_url: avatar })
      .select("id").single();
    contact = ins.data;
  }
  if (!contact) return;

  // Conversation
  let { data: convo } = await db.from("conversations").select("id, unread_count")
    .eq("connection_id", conn.id).eq("contact_id", contact.id).maybeSingle();
  if (!convo) {
    const ins = await db.from("conversations")
      .insert({ org_id: conn.org_id, connection_id: conn.id, contact_id: contact.id, channel })
      .select("id, unread_count").single();
    convo = ins.data;
  }
  if (!convo) return;

  // Message (unique external_id makes webhook retries harmless)
  const { error } = await db.from("messages").insert({
    org_id: conn.org_id, conversation_id: convo.id, direction: "in", sender_type: "customer",
    body: text, attachments, external_id: msg.mid,
  });
  if (error?.code === "23505") return; // duplicate delivery

  const now = new Date().toISOString();
  await db.from("conversations").update({
    last_message_preview: preview, last_message_at: now, last_inbound_at: now,
    unread_count: (convo.unread_count ?? 0) + 1, status: "open",
  }).eq("id", convo.id);

  // Later: enqueue AI draft/auto-reply here, never inline in the webhook.
}
