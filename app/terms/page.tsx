import { APP_NAME, CONTACT_EMAIL, UPDATED } from "@/lib/legal";

export const metadata = { title: `Terms of Service | ${APP_NAME}` };

export default function Terms() {
  return (
    <main className="legal">
      <h1>Terms of Service</h1>
      <p className="meta">Last updated {UPDATED}</p>

      <p>By creating an account or using {APP_NAME}, you agree to these terms.</p>

      <h2>The service</h2>
      <p>{APP_NAME} lets you connect your Facebook Pages and Instagram professional accounts, read the messages your customers send, and reply to them from one inbox.</p>

      <h2>Your account</h2>
      <ul>
        <li>You must provide accurate information and keep your password secure.</li>
        <li>You are responsible for everything done under your account, including by team members you add.</li>
        <li>You must have the right to connect each Page or Instagram account you add.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>You agree to follow Meta's Platform Terms, Community Standards and messaging policies, including the rules on when you may message a customer. You agree not to:</p>
      <ul>
        <li>send spam, deceptive or unlawful messages, or harass anyone;</li>
        <li>collect or use customer information for anything other than serving those customers;</li>
        <li>try to break, overload or gain unauthorized access to the service;</li>
        <li>use the service in a way that breaks the law.</li>
      </ul>

      <h2>Your content and customer data</h2>
      <p>You keep ownership of the messages and data in your workspace. You give us permission to store and process them only to provide the service. You are responsible for having a lawful basis to communicate with your customers and for answering their privacy requests.</p>

      <h2>Third-party platforms</h2>
      <p>The service depends on Meta's platforms. Meta may change or restrict access at any time, and we are not responsible for outages or limits that come from Meta.</p>

      <h2>Availability and changes</h2>
      <p>We work to keep the service running but do not guarantee it will always be available or error free. We may change or discontinue features, and will try to give notice of major changes.</p>

      <h2>Suspension and ending</h2>
      <p>You can stop using the service and delete your workspace at any time. We may suspend or end accounts that break these terms or put the service or others at risk.</p>

      <h2>Disclaimers and liability</h2>
      <p>The service is provided "as is" without warranties of any kind. To the fullest extent the law allows, {APP_NAME} is not liable for indirect or consequential losses, and our total liability is limited to the amount you paid us in the 12 months before the claim.</p>

      <h2>Changes to these terms</h2>
      <p>We may update these terms and will change the date above. Continued use after an update means you accept it.</p>

      <h2>Contact</h2>
      <p><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </main>
  );
}