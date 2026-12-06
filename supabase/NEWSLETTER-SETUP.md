# MarvicSpringville Newsletter Studio Setup

This app includes an in-app **Newsletter Studio** (`/studio`, sign-in at `/account`), waitlist capture on `/`, and 1-click unsubscribe at `/unsubscribe`.

## 1. Run the database migration
1. Open your Supabase project (`vamkshnhrolkccasmqpk`) → **SQL Editor**.
2. Paste and run `supabase/migrations/202612050001_newsletter_studio.sql`.
3. Create your admin user in **Authentication → Users → Add user** (email + password).
4. Grant that user access to the Newsletter Studio by running:
   ```sql
   insert into public.newsletter_admins (email)
   values ('your-admin-email@example.com')
   on conflict (email) do nothing;
   ```
   Waitlist signups (`/`) and `/unsubscribe` work immediately after this step.

## 2. Configure Resend & deploy the `send-newsletter` Edge Function
1. Create a free account at [resend.com](https://resend.com) and copy an API key (`re_...`).
2. Verify your sending domain (e.g. `marvicspringville.com`) in Resend so emails come from `MarvicSpringville <hello@marvicspringville.com>`. *(Before domain verification, you can test using `onboarding@resend.dev` to your own Resend account email.)*
3. Set secrets and deploy the function via Supabase CLI:
   ```bash
   supabase functions deploy send-newsletter --no-verify-jwt
   supabase secrets set RESEND_API_KEY=re_your_key_here
   supabase secrets set NEWSLETTER_FROM_NAME="MarvicSpringville"
   supabase secrets set NEWSLETTER_FROM_EMAIL="hello@marvicspringville.com"
   supabase secrets set SITE_URL="https://your-site-domain.com"
   ```

## 3. Use the Studio
1. Open `/account` and sign in with your Supabase admin email and password.
2. Manage subscribers, draft newsletters with live HTML preview, send a test to yourself, and send campaigns to all active subscribers at `/studio`.

## Book delivery (`deliver-book` Edge Function)
Buyers of *Beyond The Diagnosis* get the PDF through a private, time-limited link, only after the payment is verified with Paystack on the server.

1. Run `supabase/migrations/202612060001_book_orders.sql` in the SQL Editor. It creates the private `books` bucket and the `book_orders` table.
2. In **Storage → books**, upload the final PDF named exactly `beyond-the-diagnosis.pdf`. (A local copy lives in `/private/`, which git ignores. Never put the book in `public/`.)
3. Set the Paystack **secret** key (Paystack Dashboard → Settings → API Keys). It must never go in the Angular app:
   ```bash
   supabase secrets set PAYSTACK_SECRET_KEY=sk_live_your_key_here
   ```
   `RESEND_API_KEY`, `NEWSLETTER_FROM_NAME` and `NEWSLETTER_FROM_EMAIL` from step 2 are reused for the delivery email.
4. Deploy the function. Buyers aren't signed in, so it runs without a user session:
   ```bash
   supabase functions deploy deliver-book --no-verify-jwt
   ```
5. Test with one real purchase. The checkout should show **Download your book**, the buyer should get an email, and a row should appear in `book_orders`.

Links last 7 days. If a buyer's link expires, call the function again with their Paystack reference to get a new one (or find their order in `book_orders`).

## Book delivery by email (Paystack webhook)

Paystack tells the server about every successful payment, so the book is emailed (PDF attached)
even if the buyer's browser closes during checkout.

1. Deploy: `npx supabase functions deploy paystack-webhook --no-verify-jwt --project-ref vamkshnhrolkccasmqpk`
2. Paystack Dashboard -> Settings -> API Keys & Webhooks -> **Live Webhook URL**:
   `https://vamkshnhrolkccasmqpk.supabase.co/functions/v1/paystack-webhook`

## Pricing

Pre-launch ₦7,500 until 14 Dec 2026 00:00 (Lagos), then ₦12,500 automatically.
Set in `src/app/core/config/book-pricing.ts` AND `supabase/functions/_shared/book.ts` (keep both the same).

## Affiliates

1. Run `migrations/202612070001_affiliates.sql`.
2. Paystack Dashboard -> Subaccounts -> **Create subaccount** with the affiliate's bank details. Copy the code (`ACCT_...`).
3. Supabase -> Table Editor -> `affiliates` -> Insert row: `code` (e.g. `ada`), `name`, `subaccount_code`, `commission_percent` (default 20).
4. Their link: `https://www.marvicspringville.com/?ref=ada` (a click counts for 30 days).
5. Sales per affiliate: SQL Editor -> `select * from public.affiliate_sales;`
