import { APP_NAME, CONTACT_EMAIL, UPDATED } from "@/lib/legal";

export const metadata = { title: `Data Deletion | ${APP_NAME}` };

export default function DataDeletion() {
  return (
    <main className="legal">
      <h1>Delete your data</h1>
      <p className="meta">Last updated {UPDATED}</p>

      <p>You can ask {APP_NAME} to delete the information we hold about you at any time.</p>

      <h2>If you sent a message to a business that uses {APP_NAME}</h2>
      <ol>
        <li>Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the subject "Data deletion request".</li>
        <li>Tell us the name of the Facebook Page or Instagram account you messaged and the name on your profile, so we can find your conversations.</li>
        <li>We will delete your messages, name and profile details from {APP_NAME} within 30 days and confirm by email.</li>
      </ol>

      <h2>If you are a business with a {APP_NAME} workspace</h2>
      <ol>
        <li>Email us from your account address with the subject "Delete my workspace", or use the delete option in your workspace settings once available.</li>
        <li>We will delete your account, connected Page and Instagram connections, stored access tokens, conversations and contacts within 30 days.</li>
      </ol>

      <h2>Remove {APP_NAME} from your Facebook account</h2>
      <ol>
        <li>On Facebook, open <b>Settings and privacy</b>, then <b>Settings</b>, then <b>Business integrations</b>.</li>
        <li>Find {APP_NAME}, select it and choose <b>Remove</b>.</li>
        <li>This stops {APP_NAME} from receiving new messages. To also delete stored data, send us the request above.</li>
      </ol>

      <p>Some records may be kept longer if the law requires it.</p>
    </main>
  );
}