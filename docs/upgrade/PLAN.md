# Implementation plan

Additive only. No existing table, column, endpoint or payment path is replaced. Migrations are prepared but **not applied**.

## Principles applied

- Totals, discounts, payment state and order transitions are computed in PHP only.
- New tables are separate; existing tables gain only nullable/defaulted columns.
- Every write path is idempotent (unique `dedupe_key`, status guards).
- No secrets in any frontend file; keys stay in `config.php`.

---

## Feature 1 — Tracking & notifications

### Reuse
`orders`, `orders.status`, `mark_order_paid()`, `send_store_email()` / PHPMailer, `track.php` lookup pattern, `require_admin()`.

### Add
| Object | Purpose |
|---|---|
| `orders.courier`, `orders.tracking_number`, `orders.tracking_url`, `orders.updated_at` | Shipment info + change tracking |
| `order_events` | Append-only status timeline (from → to, actor, note, time) |
| `notifications` | Every outbound message: channel, template, status, attempts, `dedupe_key` (unique → no duplicates) |

### Statuses
Extend the allowlist to `pending, paid, processing, confirmed, shipped, delivered, cancelled, refunded`.
`confirmed` stays as a legacy alias so nothing breaks. Every transition writes an `order_events` row.

### Endpoints
| File | Access | Purpose |
|---|---|---|
| `api/track.php` | public | Accept `reference` + (`phone` **or** `email`); rate-limited; returns timeline + courier + tracking URL |
| `api/order_events.php` | admin | PATCH status/courier — single write path, validates transitions |
| `api/notifications.php` | admin | Delivery status, retry failed sends |
| `standalone/track-order.html` | public | Brand-matched timeline page (outside the Next bundle) |

### Notifications
- Email: received, paid, shipped, delivered, cancelled, refunded.
- WhatsApp: only if a provider is configured — today it is not, so sends are logged as `skipped_no_provider`, never silently dropped.
- Retries: `status='failed'` + `attempts` + `next_attempt_at`, retried by cron with backoff.

---

## Feature 2 — Abandoned cart recovery

### Add
| Object | Purpose |
|---|---|
| `carts` | Cart snapshot keyed by anonymous `token`; email/phone, consent flags, `last_activity_at`, status, recovered order ref |
| `cart_reminders` | One row per (cart, kind) — unique index makes duplicates impossible |

### Flow
1. Storefront posts a heartbeat to `api/cart.php` (token, items, email, phone, consent) on change.
2. Cron `api/cart_recover.php?key=…` every 30 min:
   - idle 1–2 h → reminder 1
   - idle 24 h → reminder 2
   - stop immediately if a paid order exists for that email, if `unsubscribed_at`, or without consent
3. `api/cart.php?action=unsubscribe` honours opt-out permanently.

### Compliance
No WhatsApp without explicit consent; every email carries an unsubscribe link; every send is recorded with a dedupe key.

---

## Feature 3 — Bundles & promotions

### Add
| Object | Purpose |
|---|---|
| `promotions` | `type` = `bundle` \| `threshold` \| `free_delivery`; JSON config; `starts_at`/`ends_at`; priority |
| `product_affinity` | Frequently-bought-together pairs, rebuilt nightly from `orders.items` |

### Evaluation
`api/pricing.php` exposes the same calculation used at checkout: items + coupon → active promotions applied in priority order, enforcing `min_qty`, `min_order` and date windows.

`orders.php` calls the identical function — the client is never trusted. Coupon logic stays intact and composes with promotions (coupon after threshold discounts, before delivery). Free delivery zeroes `delivery_fee` when the threshold is met, recorded on the order.

---

## Reporting dashboard

Standalone `standalone/admin-ops.html`, session-authenticated via `auth.php`, no secrets client-side: total/paid orders · abandoned + recovered carts · recovery revenue · bundle sales · promotion performance · notification delivery status.

---

## Migrations (prepared, not run)

```
migrations/001_order_tracking.sql
migrations/002_abandoned_carts.sql
migrations/003_promotions.sql
```

Each is additive and re-runnable. Backup before applying:
`CREATE TABLE orders_bak_20261202 AS SELECT * FROM orders;` (same for coupons/products).

## Cron jobs (cPanel)

| Job | Schedule |
|---|---|
| `reconcile.php?key=…&days=14` | every 6 h *(already live)* |
| `cart_recover.php?key=…` | every 30 min |
| `notifications_retry.php?key=…` | every 15 min |
| `affinity_rebuild.php?key=…` | daily 03:00 |

## Risks / open items

1. **Frontend source missing** — in-page widgets (bundle upsell row, admin tabs) cannot ship; standalone pages + API can.
2. **No WhatsApp provider** — needs an external service and credentials; until then those notifications are logged as skipped.
3. **Deploy policy** — nothing is applied to production without explicit go-ahead.
4. **Testing** — admin-authenticated flows need the admin password.
