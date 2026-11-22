# MarvicSpringville

Angular 18 standalone application for MarvicSpringville, a Health Navigation Platform.

The implemented experience is organized around health situations and moves users from confusion to understanding and action.

## Routes

- `/` — situation-led health navigation homepage
- `/guidance` — health situation chooser
- `/action-plans` — Action Plan catalog
- `/action-plans/:slug` — individual Action Plan preview
- `/learn` — discovery articles and health insights
- `/learn/:slug` — article or insight detail preview
- `/stories` — discovery stories
- `/stories/:slug` — story detail preview
- `/resources` — practical resources
- `/book/:slug` — published book details and secure checkout
- `/admin` — authenticated CMS workspace
- `/about` — platform trust and positioning
- `/contact`, `/privacy`, `/medical-disclaimer` — essential information pages

Legacy `/dr-maryann` and `/victor` URLs redirect into unified guidance. The founder-specific pages remain in the source for migration compatibility but are not part of the primary experience.

## Development

```powershell
npm.cmd start
npm.cmd run build
npm.cmd test -- --watch=false
```

The project uses Angular CLI 18.2.21. Production build artifacts are written to `dist/`.

## Supabase publishing and commerce

The public site reads published entries and active health-situation categories from Supabase; it has no local sample articles or Action Plans. Apply the schema and deploy the Edge Functions before enabling the public runtime settings:

```powershell
supabase db push
supabase functions deploy newsletter-subscribe
supabase functions deploy newsletter-unsubscribe
supabase functions deploy initialize-book-payment
supabase functions deploy verify-book-payment
supabase functions deploy paystack-webhook
```

Set `public/runtime-config.json` at deployment with the Supabase project URL and **anon** key, plus the GA4 Measurement ID and Clarity project ID. These values are public browser configuration; never put service-role, Paystack secret, or Brevo keys in this file.

Configure these Supabase Edge Function secrets in the Supabase dashboard or trusted CLI environment: `SITE_URL`, `PAYSTACK_SECRET_KEY`, `BREVO_API_KEY`, `BREVO_LIST_ID`, `BREVO_SENDER_EMAIL`, and a random `RATE_LIMIT_SECRET`. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Register the deployed `paystack-webhook` URL in Paystack and keep the secret only in Supabase secrets.

Create Auth users through the trusted Supabase admin interface. Assign CMS roles from a trusted local environment (never browser code) with:

```powershell
$env:SUPABASE_URL = "https://<project>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "<service-role-key>"
npm.cmd run cms:set-role -- editor@example.com admin
```

Roles live in Auth `app_metadata`: `admin` can publish and manage media, `editor` can create and submit drafts, and `reviewer` can approve reviewed content. Public articles, Action Plans, and resources cannot be published until source URLs and reviewer approval are recorded. Paid book files belong in the private `digital-products` Storage bucket. Book prices are set in minor NGN units in the CMS.

GA4 and Clarity load only after analytics consent. GA4 route events omit query strings and content slugs; Clarity is limited to the home page and disabled on navigation away. Newsletter signup requires explicit consent and is rate-limited; Paystack amounts and payment verification are performed by Edge Functions, and downloads use short-lived signed URLs.
