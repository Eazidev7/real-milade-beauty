# Real Milade Beauty — Deployment Guide

## Architecture

- **Frontend**: Next.js → static export (`out/`) — plain HTML/CSS/JS, no Node server needed.
- **Backend**: PHP + MySQL API in `public/api/` (copied to `out/api/` on build).
- Works on any Namecheap shared cPanel hosting plan.

## Local development

```bash
# 1. PHP API server (seeds a local SQLite db automatically)
php -S 127.0.0.1:8000 -t public
# then visit http://localhost:3000/api/install.php once

# 2. Next.js dev server
npm run dev          # → http://localhost:3000, admin at /admin
```

In dev, Next.js proxies `/api/*` to the PHP server on :8000
(see `rewrites` in `next.config.ts`), so site and API are same-origin —
identical to production.

Default admin password: **`admin123`** (change it in Admin → Account).

## Production deploy (cPanel / Namecheap)

1. **Build the static site**
   ```bash
   npm run build      # outputs to out/
   ```

2. **Create the MySQL database** — cPanel → *MySQL Databases*:
   - Create a database (e.g. `user_rmb`)
   - Create a user, set a password, add it to the DB with ALL PRIVILEGES

3. **Configure the API** — real keys go in `api/config.local.php`, **not**
   `api/config.php` (this repo is public). Copy `api/config.local.example.php`
   → `api/config.local.php` and fill it in:
   ```php
   define('DB_HOST', 'localhost');
   define('DB_NAME', 'cpaneluser_rmb');
   define('DB_USER', 'cpaneluser_rmb');
   define('DB_PASS', 'the-db-password');
   define('PAYSTACK_SECRET_KEY', 'sk_live_...');   // Paystack secret key
   define('ADMIN_EMAIL', 'owner@shop.com');        // new-order notifications
   define('SITE_URL', 'https://yourdomain.com');  // HTTPS — Nomba callback needs it

   // Nomba (optional second provider — leave blank to hide it)
   define('NOMBA_ENV', 'production');             // 'sandbox' while testing
   define('NOMBA_CLIENT_ID', '...');
   define('NOMBA_CLIENT_SECRET', '...');
   define('NOMBA_ACCOUNT_ID', '...');
   define('NOMBA_SIGNATURE_KEY', '...');          // from Webhook Setup
   ```
   `npm run build` copies `public/api/config.local.php` into `out/api/`, so put
   the **production** values there — or delete it from `out/api/` and create it
   directly on the server. Running the live site with sandbox keys silently
   accepts test payments that never settle.

   Then put the **public** Paystack key in `.env.local`
   (`NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`) *before* building.

4. **Upload** — upload the *contents* of `out/` into `public_html/` via cPanel File Manager (or FTP). Make sure hidden files (`.htaccess`) are included.

5. **Set permissions** — `uploads/` and `api/` must be writable by PHP (755 usually works; 775 if uploads fail).

6. **Install** — visit `https://yourdomain.com/api/install.php` once. It creates tables and seeds the catalog.

7. **Admin** — `https://yourdomain.com/admin/` → sign in with `admin123`, immediately change it in the Account tab.

8. **Payment webhooks** — set these so orders are marked `paid` even if the customer
   closes the tab after paying:
   - **Paystack** → Settings → API Keys & Webhooks:
     `https://yourdomain.com/api/paystack_webhook.php`
   - **Nomba** → Developer → Webhook Setup: `https://yourdomain.com/api/nomba_webhook.php`,
     subscribe to `payment_success`, and put the signature key in `NOMBA_SIGNATURE_KEY`.

9. **Domain** — set `NEXT_PUBLIC_SITE_URL=https://yourdomain.com` before `npm run build`
   (used for canonical/OG URLs), and update the domain inside `public/robots.txt` +
   `public/sitemap.xml`. `public/.htaccess` already forces HTTPS.

## Payments (Paystack + Nomba)

Customers pick a provider in the cart. Whichever ones are configured show up —
`api/settings.php` reports availability from `config.local.php`, so enabling or
disabling a provider is purely a matter of filling in / clearing its keys.

| | Paystack | Nomba |
|---|---|---|
| Card entry | inline popup in the browser | redirect to Nomba's hosted checkout |
| Keys | public key in `.env.local`, secret in `config.local.php` | client id / secret / account id in `config.local.php` only |
| Start (server) | — (client-side popup) | `api/nomba_checkout.php` |
| Verify (server) | `api/paystack_verify.php` | `api/nomba_verify.php` |
| Webhook | `api/paystack_webhook.php` | `api/nomba_webhook.php` |
| `orders.channel` | `paystack` | `nomba` |

Nomba specifics:

- `NOMBA_ENV = 'sandbox'` targets `sandbox.nomba.com`; use sandbox keys there and
  production keys with `'production'`. Mixing the two fails authentication with
  `404 Client record not found or client has been suspended`.
- The two environments also **verify differently**, and `NOMBA_ENV` picks the
  right endpoint: sandbox `GET /sandbox/checkout/transaction?idType=orderReference`
  vs production `GET /v1/transactions/accounts/single?orderReference=`. Sandbox
  returns `success`/`transactionDetails.statusCode`; production returns
  `status: "SUCCESS"`. Verified against the live sandbox on 2026-12-02.
- The webhook URL must exist on the deployed site — `https://yourdomain.com/api/nomba_webhook.php`
  returns 404 (and Nomba shows failed deliveries) until `out/api/` is uploaded.
- Hosted checkout needs an **HTTPS** callback, so set `SITE_URL` in `config.local.php`.
  On plain `http://localhost` the callback is omitted, so you won't be redirected
  back — the webhook still marks the order paid and `/track` shows the result.
- Nomba's create-order response returns *their* `orderReference`, not the one you
  sent. It is stored in `orders.provider_ref`; matching always uses our own
  `reference`. Re-run `api/install.php` once after upgrading to add that column.
- Access tokens are cached in `api/data/nomba_token.json` (30-minute TTL), so
  each checkout doesn't trigger a fresh authentication.
- The webhook signature is HMAC-SHA256 over a colon-joined field list, not over
  the raw body (unlike Paystack) — see the comment in `nomba_webhook.php`.

## Admin panel features (`/admin`)

- **Overview** — product/order counts, revenue, recent orders
- **Products** — add/edit/delete, prices, discounts, badges, ratings, categories, image upload, show/hide toggle
- **Orders** — every checkout (WhatsApp *and* Paystack) is recorded; update status (pending → paid → confirmed → shipped → delivered), filter, delete
- **Coupons** — create promo codes (percent or fixed ₦), min order, usage limits, expiry dates, activate/deactivate. `FIRST10` (10% off) is seeded and matches the offer banner. Discounts are validated **server-side** at checkout — customers can't fake them.
- **Site Content** — offer banner text/code, hero slides, category pills, contact info/WhatsApp number — all editable
- **Account** — change admin password

## Notes

- Order totals are computed **server-side** — clients can't tamper with prices.
- Paystack payments are verified server-side (`api/paystack_verify.php`) and auto-mark the order as `paid`.
- `api/data/` (dev SQLite) and uploaded images are protected by `.htaccess` on Apache.

---

## Restored source (December 2026)

This branch reconstructs the **live** site after the original development machine was lost. It is built from two sources: the frontend in this repository, and the PHP that was recovered verbatim from the server.

**Paystack references elsewhere in this file are historical.** The shop runs on Nomba only.

- **Payments** — Nomba hosted checkout. `api/orders.php` creates the order and the checkout link; `/payment/complete/` verifies on return; `api/nomba_webhook.php` verifies server-side; `api/reconcile.php` sweeps anything missed.
- **Order status** — one write path in `api/lib/order_status.php`. `paid` is set **only** by payment verification.
- **Tracking** — `api/track.php` accepts a reference plus phone or email, returns the timeline.
- **Abandoned carts** — `api/cart.php` stores the cart, `api/lib/cart_sweep.php` sends the 1 h and 24 h reminders. Runs hourly from storefront traffic, or manually via `api/cart_recover.php?key=…`.
- **Notifications** — every email is logged in the `notifications` table with a retry endpoint.
- **Cron (optional, recommended)** — `reconcile.php?key=…` every 6 h and `cart_recover.php?key=…` every 30 min, in case the shop gets no visitors.
- **Secrets** — `api/config.php` in this repo contains **placeholders only**. Fill in DB, Nomba and SMTP values on the server; never commit real ones. The repository is public.

Known gaps in this restore: the admin "Operations" tab and a few mobile CSS refinements on the live site were added directly to the deployed HTML, not to this source. They are documented in `docs/upgrade/`.
