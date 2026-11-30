import { createHmac, timingSafeEqual } from "crypto";

const V = process.env.META_GRAPH_VERSION || "v21.0";
export const GRAPH = `https://graph.facebook.com/${V}`;

export function verifySignature(raw: string, header: string | null): boolean {
  if (!header) return false;
  const expected = "sha256=" + createHmac("sha256", process.env.META_APP_SECRET!).update(raw).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function graph<T = any>(path: string, token: string, init?: RequestInit): Promise<T> {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${GRAPH}${path}${sep}access_token=${encodeURIComponent(token)}`, init);
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || `Graph error ${res.status}`);
  return json;
}

// Send a text reply. Messenger uses the Page; Instagram uses the Instagram account id.
export async function sendText(opts: {
  channel: "facebook" | "instagram";
  accountId: string;   // Page ID or IG account ID
  token: string;
  recipientId: string;
  text: string;
}): Promise<string> {
  const target = opts.channel === "facebook" ? "me" : opts.accountId;
  const out = await graph<{ message_id: string }>(`/${target}/messages`, opts.token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: { id: opts.recipientId },
      messaging_type: "RESPONSE",
      message: { text: opts.text },
    }),
  });
  return out.message_id;
}

// Send an image, video, audio clip or file. Meta downloads it from the public URL.
export async function sendAttachment(opts: {
  channel: "facebook" | "instagram";
  accountId: string;
  token: string;
  recipientId: string;
  type: "image" | "video" | "audio" | "file";
  url: string;
}): Promise<string> {
  const target = opts.channel === "facebook" ? "me" : opts.accountId;
  const payload: Record<string, unknown> = { url: opts.url };
  if (opts.channel === "facebook") payload.is_reusable = true;
  const out = await graph<{ message_id: string }>(`/${target}/messages`, opts.token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: { id: opts.recipientId },
      messaging_type: "RESPONSE",
      message: { attachment: { type: opts.type, payload } },
    }),
  });
  return out.message_id;
}
