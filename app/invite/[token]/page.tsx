import { supabaseAdmin } from "@/lib/supabase/server";
import { getMe } from "@/lib/org";
import Accept from "./Accept";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const me = await getMe();
  const { data: inv } = await supabaseAdmin().from("invitations")
    .select("email, role, accepted_at, expires_at, organizations(name)").eq("token", token).maybeSingle();

  const valid = inv && !inv.accepted_at && new Date(inv.expires_at) > new Date();
  const wrongUser = valid && (me?.user.email ?? "").toLowerCase() !== inv!.email;
  const org = (inv as any)?.organizations?.name ?? "a workspace";

  return (
    <main className="auth">
      <div className="card" style={{ maxWidth: 420, width: "100%", display: "grid", gap: 12 }}>
        {!valid ? (
          <>
            <h1 style={{ margin: 0, fontSize: 22 }}>Invitation not valid</h1>
            <p>This invitation has expired or was already used. Ask the workspace owner to send a new one.</p>
          </>
        ) : wrongUser ? (
          <>
            <h1 style={{ margin: 0, fontSize: 22 }}>Wrong account</h1>
            <p>This invitation is for <b>{inv!.email}</b>, but you are signed in as <b>{me?.user.email}</b>. Sign out, then sign in or sign up with the invited email.</p>
            <form action="/api/auth/signout" method="post"><button className="btn" type="submit">Sign out</button></form>
          </>
        ) : (
          <>
            <h1 style={{ margin: 0, fontSize: 22 }}>Join {org}</h1>
            <p>You have been invited as <b>{inv!.role}</b>. You will see this workspace's inbox and connected accounts.</p>
            <Accept token={token} />
          </>
        )}
      </div>
    </main>
  );
}
