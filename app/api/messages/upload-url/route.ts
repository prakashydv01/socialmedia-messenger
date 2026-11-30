import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { classify, MAX_BYTES } from "@/lib/attachments";

// Gives the browser a one-time URL to upload a file straight to storage.
export async function POST(req: NextRequest) {
  const { conversationId, name, size, mime } = await req.json();
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });

  const { data: convo } = await sb.from("conversations").select("id, org_id").eq("id", conversationId).single();
  if (!convo) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  if (!classify(String(mime ?? ""), String(name ?? ""))) {
    return NextResponse.json({ error: "That file type is not supported. Use JPG, PNG, GIF, MP4, MP3, PDF or an Office document." }, { status: 400 });
  }
  if (!(size > 0) || size > MAX_BYTES) return NextResponse.json({ error: "Files can be up to 10 MB." }, { status: 400 });

  const safe = String(name).replace(/[^\w.\-]+/g, "_").slice(-80);
  const path = `${convo.org_id}/${randomUUID()}/${safe}`;
  const { data, error } = await supabaseAdmin().storage.from("attachments").createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ error: "Could not prepare the upload." }, { status: 500 });
  return NextResponse.json({ path, token: data.token });
}
