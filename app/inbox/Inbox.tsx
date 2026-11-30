"use client";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import ThemeToggle from "@/components/ThemeToggle";
import { classify, MAX_BYTES } from "@/lib/attachments";

type Convo = {
  id: string; channel: string; unread_count: number; last_message_preview: string | null;
  last_message_at: string; last_inbound_at: string | null;
  contacts: { name: string | null; avatar_url: string | null } | null;
};
type Msg = {
  id: string; direction: "in" | "out"; sender_type: string; body: string | null;
  attachments: any[]; created_at: string; pending?: boolean;
};
type Conn = { id: string; channel: string; display_name: string | null; status: string };

const CONVO_COLS = "id, channel, unread_count, last_message_preview, last_message_at, last_inbound_at, contacts(name, avatar_url)";
const MSG_COLS = "id, direction, sender_type, body, attachments, created_at";
const DAY = 864e5;
const ACCEPT = "image/jpeg,image/png,image/gif,video/mp4,audio/mpeg,audio/mp4,audio/aac,audio/wav,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv";
const fmt = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

const NOTICES: Record<string, string> = {
  ok: "Accounts connected. New messages will appear here.",
  cancelled: "Connection cancelled. No accounts were added.",
  failed: "Could not connect. Check your Meta app settings and try again.",
  invalid_state: "The connection request expired. Try connecting again.",
  no_org: "No workspace found for your account.",
  taken: "That account is already connected to another workspace, so it was not added.",
  partial: "Some accounts were connected. Others already belong to another workspace and were skipped.",
  disconnected: "Account disconnected.",
};

const net = (c: string) => (c === "instagram" ? "Instagram" : "Messenger");
const nameOf = (c: Convo) => c.contacts?.name || "Unknown customer";
const hue = (s: string) => [...s].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 360;
const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function rel(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < DAY / 1000) return `${Math.floor(s / 3600)}h`;
  if (s < (2 * DAY) / 1000) return "Yesterday";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function dayLabel(iso: string) {
  const d = new Date(iso), t = new Date(), y = new Date(Date.now() - DAY);
  if (d.toDateString() === t.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

function Avatar({ c, size }: { c: Convo; size?: "sm" }) {
  const n = nameOf(c), h = hue(n);
  return (
    <div className={"avatar" + (size ? " sm" : " c")} style={size ? undefined : ({ "--h": h } as React.CSSProperties)}>
      {c.contacts?.avatar_url ? <img src={c.contacts.avatar_url} alt="" /> : n[0].toUpperCase()}
      {!size && <span className={"dot " + c.channel} title={net(c.channel)} />}
    </div>
  );
}

export default function Inbox({ initialConvos, conns, notice, role, email }:
  { initialConvos: Convo[]; conns: Conn[]; notice?: string; role?: string; email?: string }) {
  const sb = useRef(supabaseBrowser()).current;
  const manage = role === "owner" || role === "admin";
  const [convos, setConvos] = useState(initialConvos);
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [toast, setToast] = useState(notice && NOTICES[notice] ? NOTICES[notice] : "");
  const [now, setNow] = useState(Date.now());
  const end = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const active = convos.find((c) => c.id === activeId);

  const refreshConvos = async () => {
    const { data } = await sb.from("conversations").select(CONVO_COLS).order("last_message_at", { ascending: false }).limit(100);
    if (!data) return;
    const cur = activeIdRef.current;
    const needsClear = !!cur && (data as any[]).some((c) => c.id === cur && c.unread_count > 0);
    setConvos(needsClear ? (data as any[]).map((c) => (c.id === cur ? { ...c, unread_count: 0 } : c)) : (data as any));
    if (needsClear) sb.from("conversations").update({ unread_count: 0 }).eq("id", cur!).then(() => {});
  };

  const loadMsgs = async (id: string) => {
    const { data } = await sb.from("messages").select(MSG_COLS).eq("conversation_id", id).order("created_at");
    if (activeIdRef.current === id) setMsgs((data as Msg[]) ?? []);
  };

  useEffect(() => {
    const ch = sb.channel("inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, refreshConvos)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => {
        const m = p.new as Msg & { conversation_id: string };
        if (m.conversation_id !== activeIdRef.current) return;
        setMsgs((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
      })
      .subscribe();
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => { sb.removeChannel(ch); clearInterval(tick); };
  }, []);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, loading]);
  useEffect(() => {
    const el = area.current;
    if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 160) + "px"; }
  }, [text]);

  async function open(id: string) {
    activeIdRef.current = id;
    setActiveId(id); setError(""); setMsgs([]); setLoading(true);
    await loadMsgs(id);
    setLoading(false);
    await sb.from("conversations").update({ unread_count: 0 }).eq("id", id);
    setConvos((cs) => cs.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)));
  }

  function back() { activeIdRef.current = null; setActiveId(null); }

  async function disconnect(c: Conn) {
    if (!confirm(`Disconnect ${c.display_name || net(c.channel)}?\n\nIts conversations and messages will be deleted from this workspace. You can connect it again later.`)) return;
    const res = await fetch("/api/meta/disconnect", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ connectionId: c.id }),
    });
    if (!res.ok) return alert((await res.json().catch(() => ({}))).error || "Could not disconnect.");
    window.location.href = "/inbox?connect=disconnected";
  }

  function pickFile(f: File | null | undefined) {
    if (!f) return;
    if (!classify(f.type, f.name)) return setError("That file type is not supported. Use JPG, PNG, GIF, MP4, MP3, PDF or an Office document.");
    if (f.size > MAX_BYTES) return setError("Files can be up to 10 MB.");
    setError(""); setFile(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : "");
  }
  function clearFile() { setFile(null); setPreview(""); }

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim(), id = activeId, f = file;
    if (!id || (!body && !f) || sendingRef.current) return;
    sendingRef.current = true; setSending(true); setError("");
    const tempId = "tmp-" + Date.now(), localUrl = preview, at = new Date().toISOString();
    setText(""); setFile(null); setPreview("");
    setMsgs((cur) => [
      ...cur,
      ...(f ? [{ id: tempId + "f", direction: "out" as const, sender_type: "staff", body: null, created_at: at, pending: true,
        attachments: [{ type: classify(f.type, f.name), url: localUrl, name: f.name }] }] : []),
      ...(body ? [{ id: tempId, direction: "out" as const, sender_type: "staff", body, attachments: [], created_at: at, pending: true }] : []),
    ]);
    try {
      let attachment: { path: string; name: string; mime: string } | undefined;
      if (f) {
        const r = await fetch("/api/messages/upload-url", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId: id, name: f.name, size: f.size, mime: f.type }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Upload failed.");
        const up = await sb.storage.from("attachments").uploadToSignedUrl(j.path, j.token, f, { contentType: f.type });
        if (up.error) throw new Error("Upload failed. Check your connection and try again.");
        attachment = { path: j.path, name: f.name, mime: f.type };
      }
      const res = await fetch("/api/messages/send", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: id, text: body, attachment }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Message not sent.");
      await loadMsgs(id);
      if (localUrl) URL.revokeObjectURL(localUrl);
    } catch (err: any) {
      setMsgs((cur) => cur.filter((m) => !m.id.startsWith(tempId)));
      setText(body);
      if (f) { setFile(f); setPreview(localUrl); }
      setError(err.message || "Message not sent.");
    } finally {
      sendingRef.current = false; setSending(false);
    }
  }

  const shown = convos.filter((c) =>
    (tab === "all" || c.unread_count > 0) &&
    (!q || `${nameOf(c)} ${c.last_message_preview ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const unreadTotal = convos.reduce((n, c) => n + (c.unread_count > 0 ? 1 : 0), 0);

  const left = active?.last_inbound_at ? DAY - (now - new Date(active.last_inbound_at).getTime()) : 0;
  const open24 = left > 0;
  const meterClass = !open24 ? "closed" : left < DAY / 4 ? "low" : "";
  const leftLabel = !open24 ? "Reply window closed"
    : `${Math.floor(left / 36e5)}h ${Math.floor((left % 36e5) / 6e4)}m left to reply`;
  const anyBad = conns.some((c) => c.status !== "active");

  return (
    <div className="shell" data-open={activeId ? "true" : "false"}>
      <aside className="side">
        <div className="side-top">
          <div className="bar">
            <div className="brand">InboxHub</div>
            <details className="menu">
              <summary aria-label="Account menu"><span className="avatar sm">{(email || "?")[0].toUpperCase()}</span></summary>
              <div className="pop">
                {email && <div className="who">{email}</div>}
                <div className="label">Appearance</div>
                <ThemeToggle />
                <a href="/team">Team</a>
                <form action="/api/auth/signout" method="post"><button type="submit">Sign out</button></form>
              </div>
            </details>
          </div>

          <details className="accounts" open={conns.length === 0}>
            <summary>
              <span className={"status" + (anyBad ? " bad" : "")} />
              {conns.length === 0 ? "No accounts connected" : `${conns.length} connected ${conns.length === 1 ? "account" : "accounts"}`}
              <span className="chev"><Svg><path d="m6 9 6 6 6-6" /></Svg></span>
            </summary>
            <div className="acc-body">
              {conns.map((c) => (
                <div className="acc" key={c.id}>
                  <span className={"status" + (c.status !== "active" ? " bad" : "")} />
                  <span className="name">{c.display_name || net(c.channel)} <span className="net">{net(c.channel)}{c.status !== "active" ? ", reconnect needed" : ""}</span></span>
                  {manage && <button className="btn danger small" onClick={() => disconnect(c)}>Disconnect</button>}
                </div>
              ))}
              <a className="btn ghost small" href="/api/meta/connect">{conns.length ? "Connect another account" : "Connect Facebook or Instagram"}</a>
            </div>
          </details>

          {toast && <div className="toast" role="status">{toast}<button aria-label="Dismiss" onClick={() => setToast("")}>&times;</button></div>}

          <div className="search">
            <Svg><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Svg>
            <input type="search" placeholder="Search customers or messages" aria-label="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="seg" role="group" aria-label="Filter conversations">
            <button aria-pressed={tab === "all"} onClick={() => setTab("all")}>All</button>
            <button aria-pressed={tab === "unread"} onClick={() => setTab("unread")}>Unread{unreadTotal ? ` (${unreadTotal})` : ""}</button>
          </div>
        </div>

        <div className="list">
          {shown.length === 0 && (
            <div className="empty">
              <h3>{convos.length === 0 ? "No conversations yet" : "Nothing matches"}</h3>
              <p>{convos.length === 0
                ? conns.length === 0 ? "Connect a Facebook Page to start receiving customer messages here." : "When a customer messages one of your connected accounts, the conversation appears here."
                : tab === "unread" && !q ? "You are all caught up." : "Try a different name or clear the search."}</p>
            </div>
          )}
          {shown.map((c) => (
            <button key={c.id} className={"row" + (c.unread_count > 0 ? " unread" : "")} aria-current={c.id === activeId} onClick={() => open(c.id)}>
              <Avatar c={c} />
              <div style={{ minWidth: 0 }}>
                <div className="l1"><span className="nm">{nameOf(c)}</span><span className="time">{rel(c.last_message_at)}</span></div>
                <div className="l2"><span className="pv">{c.last_message_preview}</span>{c.unread_count > 0 && <span className="badge">{c.unread_count}</span>}</div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <section className="main">
        {!active ? (
          <div className="empty">
            <h3>Pick a conversation</h3>
            <p>Choose a customer on the left to read the thread and reply. New messages appear live.</p>
          </div>
        ) : (
          <>
            <header className="thead">
              <button className="btn ghost small only-mobile" onClick={back} aria-label="Back to conversations"><Svg><path d="m15 18-6-6 6-6" /></Svg></button>
              <Avatar c={active} />
              <div className="who"><b>{nameOf(active)}</b><span className="via">via {net(active.channel)}</span></div>
              <div className={"meter " + meterClass} title="Meta allows replies for 24 hours after the customer's last message">
                <span>{leftLabel}</span>
                <div className="track"><div className="fill" style={{ width: `${Math.max(0, Math.min(100, (left / DAY) * 100))}%` }} /></div>
              </div>
            </header>

            <div className="thread" aria-live="polite">
              {loading && <><div className="skel" /><div className="skel out" /><div className="skel" /></>}
              {msgs.map((m, i) => {
                const prev = msgs[i - 1], next = msgs[i + 1];
                const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
                const lastOfRun = !next || next.direction !== m.direction || new Date(next.created_at).getTime() - new Date(m.created_at).getTime() > 5 * 6e4
                  || new Date(next.created_at).toDateString() !== new Date(m.created_at).toDateString();
                const atts = (m.attachments ?? []).filter((a: any, k: number, arr: any[]) => !a.url || arr.findIndex((b: any) => b.url === a.url) === k);
                return (
                  <div key={m.id} style={{ display: "contents" }}>
                    {newDay && <div className="day">{dayLabel(m.created_at)}</div>}
                    <div className={"bub " + m.direction + (m.pending ? " pending" : "")}>
                      {m.body}
                      {atts.map((a: any, k: number) =>
                        a.type === "image" || a.type === "sticker"
                          ? (a.url ? <a key={k} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.name || a.type} /></a> : null)
                          : a.type === "video" && a.url ? <video key={k} controls src={a.url} />
                          : a.type === "audio" && a.url ? <audio key={k} controls src={a.url} />
                          : <a key={k} className="att" href={a.url} target="_blank" rel="noreferrer">{a.name ? `Download ${a.name}` : `Open ${a.type}`}</a>)}
                    </div>
                    {lastOfRun && <div className={"meta " + m.direction}>{m.pending ? "Sending…" : clock(m.created_at)}{m.sender_type === "ai" ? " by AI" : ""}</div>}
                  </div>
                );
              })}
              <div ref={end} />
            </div>

            <form className="compose" onSubmit={send}>
              {error && <div className="note err" role="alert">{error}</div>}
              {!open24 && <div className="note warn">The 24-hour reply window has closed. You can reply once this customer messages again.</div>}
              {file && (
                <div className="attach-chip">
                  {preview ? <img src={preview} alt="" /> : <span className="fileic"><Svg><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /></Svg></span>}
                  <div className="fname"><b>{file.name}</b><span className="net">{fmt(file.size)}</span></div>
                  <button type="button" className="btn ghost small" onClick={clearFile}>Remove</button>
                </div>
              )}
              <div className="box">
                <input ref={fileInput} type="file" hidden accept={ACCEPT} onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
                <button type="button" className="btn ghost send" aria-label="Attach an image or file" title="Attach an image or file"
                  disabled={!open24 || sending} onClick={() => fileInput.current?.click()}>
                  <Svg><path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" /></Svg>
                </button>
                <textarea ref={area} rows={1} disabled={!open24} aria-label="Reply"
                  placeholder={open24 ? "Write a reply" : "Waiting for the customer to message again"}
                  value={text} onChange={(e) => setText(e.target.value)}
                  onPaste={(e) => { const f = e.clipboardData.files?.[0]; if (f) { e.preventDefault(); pickFile(f); } }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button className="btn send" type="submit" aria-label="Send reply" disabled={sending || (!text.trim() && !file) || !open24}>
                  <Svg><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></Svg>
                </button>
              </div>
              {open24 && <div className="hint">Press Enter to send, Shift+Enter for a new line. You can also paste an image.</div>}
            </form>
          </>
        )}
      </section>
    </div>
  );
}
