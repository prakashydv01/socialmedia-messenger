import { APP_NAME, CONTACT_EMAIL, UPDATED } from "@/lib/legal";

export const metadata = { title: `Privacy Policy | ${APP_NAME}` };

export default function Privacy() {
  return (
    <main className="legal">
      <h1>Privacy Policy</h1>
      <p className="meta">Last updated {UPDATED}</p>

      <p>{APP_NAME} is a shared inbox that lets a business read and reply to messages that customers send to its Facebook Page and Instagram account. This policy explains what information we handle and why.</p>

      <h2>Who this applies to</h2>
      <p>It covers businesses that create a {APP_NAME} workspace (our customers), and the people who send messages to those businesses' Facebook Pages or Instagram accounts (their contacts).</p>

      <h2>Information we collect</h2>
      <ul>
        <li><b>Account details</b> from businesses: email address, name and password (stored securely by our authentication provider).</li>
        <li><b>Connected accounts</b>: the Facebook Pages and Instagram professional accounts a business chooses to connect, their names and IDs, and the access tokens Meta gives us. Tokens are stored encrypted.</li>
        <li><b>Messages and contact details</b>: the text and attachments in conversations, the sender's name, profile picture and Meta-assigned user ID, and message timestamps.</li>
        <li><b>Usage data</b>: basic technical logs such as errors and request times, used to keep the service running.</li>
      </ul>

      <h2>How we use information</h2>
      <ul>
        <li>To show a business the messages sent to its connected accounts and to send the replies it writes.</li>
        <li>To keep the service secure, fix problems and prevent abuse.</li>
        <li>To contact a business about its account.</li>
      </ul>
      <p>We do not sell personal information. We do not use message content to show ads. We do not use message content to train AI models.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><b>The business</b> whose account received the message. Each workspace can only see its own data.</li>
        <li><b>Service providers</b> that host our service, such as our database and hosting providers, who process data on our behalf.</li>
        <li><b>Meta</b>, because replies are sent through Meta's platforms.</li>
        <li>Authorities, where the law requires it.</li>
      </ul>

      <h2>Retention</h2>
      <p>We keep conversation data while a workspace is active. When a business disconnects an account or deletes its workspace, or when we receive a valid deletion request, we delete the related data within 30 days, except where the law requires us to keep it.</p>

      <h2>Your choices and rights</h2>
      <p>You can ask us to access, correct or delete your information at any time. See our <a href="/data-deletion">data deletion page</a> for how. If you are a customer of a business using {APP_NAME}, you can also contact that business directly.</p>

      <h2>Security</h2>
      <p>We use encryption in transit, encrypted storage of access tokens, and per-workspace access controls. No system is perfectly secure, but we work to protect your information.</p>

      <h2>Children</h2>
      <p>{APP_NAME} is not intended for children under 13, and we do not knowingly collect their information.</p>

      <h2>Changes</h2>
      <p>We may update this policy and will change the date above when we do.</p>

      <h2>Contact</h2>
      <p>Questions about this policy: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </main>
  );
}