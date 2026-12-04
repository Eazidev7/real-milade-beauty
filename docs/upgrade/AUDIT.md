# Upgrade audit — Real Milade Beauty (live)

Audited 2 Dec 2026 against **production** (`miladebeauty.com.ng`), not just the repo.

## Runtime

| Item | Reality |
|---|---|
| Frontend | Next.js 15 static export, minified. **Source not available** — repo (`ed77c0f`) is a different variant. |
| Backend | PHP 8 + **MariaDB 11.4.13** (`enplgmqs_rmb`), cPanel/LiteSpeed |
| Payments | Nomba only, production keys, server-side create + verify + webhook |
| Email | PHPMailer over SMTP 465, SPF+DKIM+DMARC pass, delivery verified |
| WhatsApp | **No provider configured** — no API credentials exist |
| Error log | 861 bytes, only test entries from this session. No real failures. |

## Database (live, actual)

| Table | Rows | Columns |
|---|---|---|
| `products` | 13 | id, slug, name, description, price, old_price, save_label, rating, reviews, image, badge, category, sort_order, active, created_at, out_of_stock, stock_qty, cost_price, colors |
| `orders` | 1 | id, reference, customer_name, email, phone, items(JSON), total, channel, status, created_at, coupon, discount, subtotal, delivery_fee, address, state, payment_ref |
| `coupons` | 1 | id, code, type, value, min_order, usage_limit, used_count, expires_at(varchar), active, created_at |
| `settings` | 7 | setting_key, setting_value |

`orders.items` is JSON: `[{id, name, qty, price, cost, color}]` — prices are snapshotted per line, which promotions must respect.

## API surface (live)

`auth.php` · `products.php` · `orders.php` · `coupons.php` · `settings.php` · `track.php` · `upload.php` · `install.php` · `nomba_verify.php` · `nomba_webhook.php` · `reconcile.php` (added today) · `config.php` · `lib/PHPMailer`

Guards verified: `orders`/`coupons`/`upload` → 401 without session; `install` → 403 locked; `track` → 404 on bad reference+email.

## Payment flow (do not break)

1. `POST orders.php` computes totals server-side, inserts `pending`, reserves stock, creates Nomba checkout, returns `checkoutLink`.
2. On failure it rolls back order + stock.
3. `nomba_verify.php` (return page) and `nomba_webhook.php` both call Nomba and require `SUCCESS` **and** amount ±₦0.50 before `mark_order_paid()`.
4. `mark_order_paid()` only moves `pending → paid`, so retries can't duplicate emails.
5. `reconcile.php` sweeps stuck `pending` orders on a tokenised cron URL.

## Gaps against the brief

| Requirement | Today |
|---|---|
| Status set | `pending, paid, confirmed, shipped, delivered, cancelled` — missing **processing**, **refunded** |
| Courier / tracking number | none |
| Status history | none (only current status) |
| Public tracking | exists but requires **email**, not phone; no timeline |
| Abandoned carts | none (cart is localStorage only) |
| Consent / unsubscribe | none |
| Bundles & promotions | bundles exist as plain products; no thresholds, no date windows |
| Reporting | admin overview only (counts/revenue) |
| Notification log | none |

## Hard constraint

Anything that draws **inside** the existing pages (product widget, admin tab) needs the frontend source. Everything else can ship as:

- PHP endpoints (drop-in),
- standalone static pages styled to match (served from `public_html/` beside the build),
- cron jobs.

That keeps the brand and avoids a rebuild, at the cost of two extra pages that live outside the Next bundle.
