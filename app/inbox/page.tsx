import { supabaseServer } from "@/lib/supabase/server";
import Inbox from "./Inbox";

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ connect?: string }> }) {
  const sb = await supabaseServer();
  const [{ data: convos }, { data: conns }, { data: member }, { data: { user } }, sp] = await Promise.all([
    sb.from("conversations")
      .select("id, channel, unread_count, last_message_preview, last_message_at, last_inbound_at, contacts(name, avatar_url)")
      .order("last_message_at", { ascending: false }).limit(100),
    sb.from("channel_connections").select("id, channel, display_name, status"),
    sb.from("org_members").select("role").limit(1).maybeSingle(),
    sb.auth.getUser(),
    searchParams,
  ]);
  return <Inbox initialConvos={(convos as any) ?? []} conns={conns ?? []} notice={sp.connect} role={member?.role} email={user?.email ?? ""} />;
}
