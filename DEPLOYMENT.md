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

3. **Configure the API** — edit `out/api/config.php` before uploading:
   ```php
   define('DB_HOST', 'localhost');
   define('DB_NAME', 'cpaneluser_rmb');
   define('DB_USER', 'cpaneluser_rmb');
   define('DB_PASS', 'the-db-password');
   define('PAYSTACK_SECRET_KEY', 'sk_live_...');   // Paystack secret key
   define('ADMIN_EMAIL', 'owner@shop.com');        // new-order notifications
   ```
   And put the **public** key in `.env.local` (`NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`) *before* building.

4. **Upload** — upload the *contents* of `out/` into `public_html/` via cPanel File Manager (or FTP). Make sure hidden files (`.htaccess`) are included.

5. **Set permissions** — `uploads/` and `api/` must be writable by PHP (755 usually works; 775 if uploads fail).

6. **Install** — visit `https://yourdomain.com/api/install.php` once. It creates tables and seeds the catalog.

7. **Admin** — `https://yourdomain.com/admin/` → sign in with `admin123`, immediately change it in the Account tab.

8. **Paystack webhook** — Dashboard → Settings → API Keys & Webhooks, set the webhook URL to
   `https://yourdomain.com/api/paystack_webhook.php`. This marks orders `paid` even if the
   customer closes the tab after paying.

9. **Domain** — set `NEXT_PUBLIC_SITE_URL=https://yourdomain.com` before `npm run build`
   (used for canonical/OG URLs), and update the domain inside `public/robots.txt` +
   `public/sitemap.xml`. `public/.htaccess` already forces HTTPS.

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
