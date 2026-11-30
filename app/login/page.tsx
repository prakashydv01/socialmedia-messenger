"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import ThemeToggle from "@/components/ThemeToggle";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const sb = supabaseBrowser();
    const { data, error } = mode === "in"
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (mode === "up" && !data.session) return setMsg("Check your email to confirm your account, then sign in.");
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/inbox";
  }

  return (
    <main className="login">
      <section className="login-brand">
        <div className="brand">InboxHub</div>
        <h1>Answer every customer from one inbox</h1>
        <p>Messenger and Instagram messages arrive in one place, live. Your whole team replies from the same screen, and each business keeps its own private workspace.</p>
        <p>Invite staff with a link. Disconnect any account whenever you like.</p>
      </section>
      <section className="login-form">
        <div className="login-theme"><ThemeToggle /></div>
        <form onSubmit={submit}>
          <h2>{mode === "in" ? "Sign in" : "Create your workspace"}</h2>
          <p>{mode === "in" ? "Welcome back. Enter your details to open your inbox." : "It takes a minute. You can connect your Pages next."}</p>
          <input className="field" type="email" placeholder="Work email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="field" type="password" placeholder="Password (8+ characters)" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          {msg && <div className="err" role="alert">{msg}</div>}
          <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create workspace"}</button>
          <button type="button" className="btn ghost" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }}>
            {mode === "in" ? "New here? Create a workspace" : "Have an account? Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
