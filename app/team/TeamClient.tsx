"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Member = { user_id: string; role: string; email: string };
type Invite = { id: string; email: string; role: string; link: string };

export default function TeamClient({ members, invites, manage, myId, myRole }:
  { members: Member[]; invites: Invite[]; manage: boolean; myId: string; myRole: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("staff");
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(url: string, body: object) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Something went wrong.");
    return json;
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(""); setLink("");
    try {
      const j = await call("/api/team/invite", { email, role });
      setLink(j.link); setEmail(""); router.refresh();
    } catch (err: any) { setMsg(err.message); }
    setBusy(false);
  }

  async function act(url: string, body: object, ask?: string) {
    if (ask && !confirm(ask)) return;
    setMsg("");
    try { await call(url, body); router.refresh(); } catch (err: any) { setMsg(err.message); }
  }

  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => setMsg("Link copied."));

  return (
    <>
      {msg && <div className="net" role="status" style={{ margin: "12px 0" }}>{msg}</div>}

      {manage && (
        <section className="card">
          <h2>Invite a teammate</h2>
          <form className="inline" onSubmit={invite}>
            <input className="field" style={{ flex: 1, minWidth: 200 }} type="email" placeholder="teammate@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <select className="field" style={{ width: "auto" }} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            <button className="btn" disabled={busy}>Create invite link</button>
          </form>
          {link && (
            <div style={{ marginTop: 12 }}>
              <div className="net">Send this link to them. It works once, only for that email, and expires in 7 days.</div>
              <div className="inline" style={{ marginTop: 6 }}>
                <input className="field" style={{ flex: 1 }} readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
                <button className="btn ghost" type="button" onClick={() => copy(link)}>Copy</button>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="card">
        <h2>Members ({members.length})</h2>
        {members.map((m) => (
          <div className="trow" key={m.user_id}>
            <div><b>{m.email}</b>{m.user_id === myId && " (you)"}<div className="net">{m.role}</div></div>
            {manage && m.role !== "owner" && m.user_id !== myId && (myRole === "owner" || m.role !== "admin") && (
              <button className="btn danger small" onClick={() => act("/api/team/remove", { userId: m.user_id }, `Remove ${m.email} from this workspace?`)}>Remove</button>
            )}
          </div>
        ))}
      </section>

      {manage && invites.length > 0 && (
        <section className="card">
          <h2>Pending invitations</h2>
          {invites.map((i) => (
            <div className="trow" key={i.id}>
              <div><b>{i.email}</b><div className="net">{i.role}</div></div>
              <div className="inline">
                <button className="btn ghost small" onClick={() => copy(i.link)}>Copy link</button>
                <button className="btn danger small" onClick={() => act("/api/team/revoke", { invitationId: i.id })}>Revoke</button>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
