# Abstract by Isabel

Portfolio and shop for Isabel Shanks: original paintings, signed prints, commissions and an admin area where she can add new work herself.

**Stack:** Next.js 15 (App Router, TypeScript) · Supabase (database, logins, image storage) · Stripe Checkout (payments) · Resend (email) · Vercel (hosting)

---

## 1. Run it locally (VS Code)

You need **Node.js 20 or newer** ([nodejs.org](https://nodejs.org)) and **VS Code**.

```bash
cd abstract-by-isabel
npm install
cp .env.example .env.local      # then fill in the values (steps 2–4)
npm run dev
```

Open http://localhost:3000. The site loads before you add any keys, but it won't show artworks until Supabase is set up.

## 2. Supabase (database, logins, images)

1. Create a project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor → New query**, paste the whole of `supabase/migrations/0001_init.sql` and click **Run**. Only run it once. It creates the tables, the security rules, the `artwork-images` storage bucket and three starter series.
3. Go to **Project Settings → API** and copy these into `.env.local`:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (**secret**: never share it or commit it)
4. Create Isabel's login: go to **Authentication → Users → Add user → Create new user**, enter her email and a password, and tick **Auto confirm**.
5. Make her an admin: open `supabase/make-admin.sql`, put in her email and run it in the SQL Editor.
6. Restart `npm run dev`, go to http://localhost:3000/admin and sign in.

## 3. Stripe (payments)

1. Create an account at [stripe.com](https://stripe.com) and stay in **Test mode** while you build.
2. Go to **Developers → API keys** and copy the secret key (`sk_test_…`) into `STRIPE_SECRET_KEY`.
3. Webhooks are how Stripe tells the site an order was paid. Locally, install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run this in a second terminal:
   ```bash
   stripe login
   npm run stripe:listen
   ```
   It prints a `whsec_…` secret. Put that in `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`.
4. Test a purchase with card `4242 4242 4242 4242`, any future expiry date and any CVC.

**How a sale works:**
- When a buyer clicks Checkout, the original is put on hold for 35 minutes so nobody else can buy the same one-of-one.
- When payment succeeds, the webhook marks the original **Sold**, lowers print stock, saves the order and sends the emails.
- If the buyer abandons checkout, the hold is released.

## 4. Resend (email)

1. Create an account at [resend.com](https://resend.com) and **add and verify her domain** (Domains → Add). This means adding the DNS records it gives you.
2. Create an API key and put it in `RESEND_API_KEY`.
3. Set `EMAIL_FROM` (for example `Abstract by Isabel <studio@herdomain.com>`, using the verified domain) and `ARTIST_EMAIL` (where sale and commission alerts go).

Emails the site sends:
- Order confirmation to the buyer
- "You made a sale" alert to Isabel
- Commission request alert to Isabel, plus a confirmation to the person who asked
- Welcome email to new subscribers
- Early-access "first look" email when she publishes with **Email subscribers first** turned on

If no Resend key is set, emails are skipped and logged to the terminal, so you can build without one.

## 5. Deploy to Vercel

1. Push this folder to a GitHub repo (`.env.local` is already git-ignored).
2. At [vercel.com](https://vercel.com), go to **Add New → Project**, import the repo, and keep the defaults.
3. Under **Settings → Environment Variables**, add every key from `.env.example`. Set `NEXT_PUBLIC_SITE_URL` to the live URL, for example `https://abstractbyisabel.com`.
4. In Stripe, go to **Developers → Webhooks → Add endpoint**:
   - URL: `https://YOURDOMAIN/api/stripe/webhook`
   - Events: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`
   - Copy that endpoint's signing secret into Vercel as `STRIPE_WEBHOOK_SECRET`, then redeploy.
5. In Supabase, go to **Authentication → URL Configuration** and set the Site URL to the live domain.
6. When you're ready to take real money, switch Stripe to live mode and swap in the live `sk_live_…` key and the live webhook secret.

---

## For Isabel: adding a painting

Go to **/admin**, sign in, and click **+ Add new artwork**.

1. **Images:** drag in photos (full painting, close-up, side edge, in a room). The first one is the cover; drag the tiles to reorder them. Give each photo an **image description**: one plain sentence about what's visible.
2. **Details:** title, series, year, medium, size, and the story behind the piece.
3. **Pricing:** set the price and status (Available, Reserved, Sold or Not for sale).
4. **Prints:** turn on **Sell prints** and set the size, edition, price and stock for each.
5. **Visibility:** choose any of these:
   - **Feature on homepage**: puts it in the big hero spot
   - **Email subscribers first**: emails the list now, and the piece appears in the shop 48 hours later
   - **Hide from shop**: the page only works by direct link
6. Click **Publish**, or **Save draft** to finish later.

The admin also lists **Orders** (mark them shipped and add tracking), **Commission requests** and **Subscribers** (downloadable as CSV).

## Where to change things

| What | File |
|---|---|
| Brand name, hero text, bio, FAQ, social links | `lib/site.ts` |
| Colors, fonts, corner rounding | `app/globals.css` (the `:root` variables at the top) |
| Homepage layout | `app/(site)/page.tsx` |
| Artwork page | `app/(site)/art/[slug]/page.tsx` |
| Add/edit artwork form | `components/admin/ArtworkForm.tsx` |
| Email wording | `lib/email.ts`, `app/api/*/route.ts` |
| Countries you ship to | `SHIPPING_COUNTRIES` env variable |

**Studio portrait:** put her photo at `public/studio-portrait.jpg`, then in `app/(site)/page.tsx` and `app/(site)/about/page.tsx` replace the "Studio portrait" text inside `.portrait` with:

```tsx
<Image src="/studio-portrait.jpg" alt="Isabel in her studio" fill style={{ objectFit: "cover" }} />
```

(Add `import Image from "next/image"` at the top.)

**Sales tax:** turn on Stripe Tax in the Stripe dashboard, then uncomment `automatic_tax` in `app/api/checkout/route.ts`.

## Project layout

```
app/
  (site)/            public pages: home, shop, art/[slug], cart, commissions, about
  admin/             login + studio area (dashboard, artworks, orders, commissions, subscribers)
  api/               checkout, stripe webhook, subscribe, unsubscribe, commission
components/          UI pieces (cart, gallery, purchase panel, admin form)
lib/                 Supabase clients, Stripe, email, formatting, site copy
supabase/            database schema + make-admin script
middleware.ts        keeps logins fresh and protects /admin
```
