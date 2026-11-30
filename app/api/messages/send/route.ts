import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import { sendAttachment, sendText } from "@/lib/meta";
import { classify } from "@/lib/attachments";

// The single outbound path. Staff now, AI callers later.
export async function POST(req: NextRequest) {
  const { conversationId, text, attachment } = await req.json();
  const caption = String(text ?? "").trim();
  if (!conversationId || (!caption && !attachment)) return NextResponse.json({ error: "Message is empty." }, { status: 400 });

  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });

  // RLS: returns nothing unless the user belongs to this conversation's org
  const { data: convo } = await sb.from("conversations")
    .select("id, org_id, channel, connection_id, contact_id, last_inbound_at").eq("id", conversationId).single();
  if (!convo) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  const hours = convo.last_inbound_at ? (Date.now() - new Date(convo.last_inbound_at).getTime()) / 36e5 : Infinity;
  if (hours > 24) {
    return NextResponse.json({ error: "The 24-hour reply window has closed. Wait for the customer to message you again." }, { status: 409 });
  }

  const db = supabaseAdmin();
  const [{ data: conn }, { data: contact }] = await Promise.all([
    db.from("channel_connections").select("external_account_id, access_token_encrypted").eq("id", convo.connection_id).single(),
    db.from("contacts").select("external_id").eq("id", convo.contact_id).single(),
  ]);
  if (!conn || !contact) return NextResponse.json({ error: "Connection missing." }, { status: 404 });

  const common = {
    channel: convo.channel as "facebook" | "instagram", accountId: conn.external_account_id,
    token: decrypt(conn.access_token_encrypted), recipientId: contact.external_id,
  };
  const save = (row: object) => db.from("messages").insert({
    org_id: convo.org_id, conversation_id: convo.id, direction: "out", sender_type: "staff", sent_by: user.id, ...row,
  });

  try {
    let preview = "";
    if (attachment) {
      const type = classify(String(attachment.mime ?? ""), String(attachment.name ?? ""));
      const path = String(attachment.path ?? "");
      // The file must live in this workspace's folder
      if (!type || !path.startsWith(`${convo.org_id}/`) || path.includes("..")) {
        return NextResponse.json({ error: "Invalid attachment." }, { status: 400 });
      }
      const url = db.storage.from("attachments").getPublicUrl(path).data.publicUrl;
      const mid = await sendAttachment({ ...common, type, url });
      await save({ body: null, attachments: [{ type, url, name: attachment.name }], external_id: mid });
      preview = `[${type}]`;
    }
    if (caption) {
      const mid = await sendText({ ...common, text: caption });
      await save({ body: caption, external_id: mid });
      preview = caption;
    }
    await db.from("conversations").update({
      last_message_preview: `You: ${preview}`, last_message_at: new Date().toISOString(),
    }).eq("id", convo.id);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (/token|session|expired/i.test(e.message)) {
      await db.from("channel_connections").update({ status: "needs_reauth" }).eq("id", convo.connection_id);
    }
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
