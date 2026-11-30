"use client";
import { useState } from "react";

export default function Accept({ token }: { token: string }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true); setErr("");
    const res = await fetch("/api/team/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
    if (res.ok) { window.location.href = "/inbox"; return; }
    setBusy(false);
    setErr((await res.json().catch(() => ({}))).error || "Could not join.");
  }
  return (
    <>
      {err && <div className="err" role="alert">{err}</div>}
      <button className="btn" onClick={join} disabled={busy}>Join workspace</button>
    </>
  );
}
