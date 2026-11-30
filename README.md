# InboxHub

Multi-tenant shared inbox: businesses sign up, connect Facebook Pages and Instagram accounts with
"Continue with Facebook", and reply to customers in one realtime inbox.
Next.js 15 (App Router) + Supabase (Auth, Postgres, RLS, Realtime).

## 1. Supabase
1. Create a project. In the SQL editor run `supabase/migrations/001_init.sql`.
2. Copy the URL, anon key and service role key into `.env.local` (see `.env.example`).
3. Generate `TOKEN_ENCRYPTION_KEY` with `openssl rand -hex 32`.

## 2. Meta app (one app serves every business)
1. developers.facebook.com -> Create app -> type **Business**. Add the **Messenger** and **Instagram** products.
2. Settings -> Basic: copy App ID and App Secret into `.env.local`; add a privacy policy URL.
3. Facebook Login for Business -> Valid OAuth Redirect URIs: `{APP_URL}/api/meta/callback`.
4. Webhooks:
   - Callback URL: `{APP_URL}/api/webhooks/meta`, Verify token: your `META_WEBHOOK_VERIFY_TOKEN`.
   - **Page** object: subscribe to `messages`. **Instagram** object: subscribe to `messages`.
5. Meta needs https. Locally use `ngrok http 3000` and set `APP_URL` to the ngrok URL.
6. Development mode works for people with a role on the app (admins, developers, testers).
   For real customers submit **App Review** for: `pages_messaging`, `pages_manage_metadata`,
   `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_manage_messages`,
   `business_management`, and complete **Business Verification**.
7. Instagram accounts must be Professional (Business/Creator) and linked to a Facebook Page, with
   "Allow access to messages" enabled in Instagram settings -> Messages and story replies.

## 3. Run
```
npm install
cp .env.example .env.local   # fill in values
npm run dev
```
Sign up, click **Connect Facebook and Instagram**, then message the Page or Instagram account from a
different profile. The conversation appears live.

## How it fits together
- `app/api/webhooks/meta`: verifies signature, maps Page/IG id -> organization, stores contact, conversation, message (deduped by Meta message id).
- `app/api/meta/connect` + `callback`: OAuth, long-lived Page tokens encrypted with AES-256-GCM, Page webhook subscription.
- `app/api/messages/send`: the single outbound path (enforces the 24-hour window). AI replies will call this later.
- RLS: members only see their org's rows; access tokens are not selectable from the browser.
- Schema is already AI-ready: `messages.sender_type`, `conversations.ai_enabled`, `organizations.ai_enabled`.

## Next steps
Team invites, assignment, client records/projects (work hub), client portal, Telegram + email, AI drafts, WhatsApp usage billing.
