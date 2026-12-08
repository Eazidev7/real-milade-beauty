<?php
// Shared abandoned-cart sweep. Used by cart_recover.php (manual/cron) and by
// the hourly lazy trigger, so reminders happen without cPanel cron.

function cart_sweep(int $h1 = 1, int $h2 = 24, bool $dry = false): array {
    $code = '';
    try {
        $row = db()->query('SELECT code FROM coupons WHERE active = 1 ORDER BY id LIMIT 1')->fetch();
        if ($row) $code = (string) $row['code'];
    } catch (Throwable $e) { /* coupons table missing */ }

    $report = ['checked' => 0, 'marked_recovered' => 0, 'sent_first' => 0, 'sent_second' => 0,
               'skipped' => 0, 'failed' => 0, 'dry' => $dry];

    try {
        db()->prepare("UPDATE carts SET status = 'abandoned'
                       WHERE status = 'active' AND last_activity_at < (NOW() - INTERVAL ? HOUR)")
            ->execute([$h1]);

        $stmt = db()->query("SELECT *, TIMESTAMPDIFF(SECOND, last_activity_at, NOW()) AS age_s
                             FROM carts
                             WHERE status IN ('active','abandoned')
                               AND email <> ''
                               AND unsubscribed_at IS NULL
                             ORDER BY id ASC LIMIT 100");
    } catch (Throwable $e) {
        return $report;
    }

    foreach ($stmt as $c) {
        $report['checked']++;

        $q = db()->prepare("SELECT reference FROM orders
            WHERE LOWER(email) = LOWER(?) AND status IN ('paid','processing','confirmed','shipped','delivered')
              AND created_at >= ? ORDER BY id DESC LIMIT 1");
        $q->execute([$c['email'], $c['last_activity_at']]);
        if ($paid = $q->fetch()) {
            if (!$dry) {
                db()->prepare("UPDATE carts SET status = 'recovered', recovered_order_ref = ? WHERE id = ?")
                    ->execute([$paid['reference'], $c['id']]);
            }
            $report['marked_recovered']++;
            continue;
        }

        $rm = db()->prepare('SELECT kind FROM cart_reminders WHERE cart_id = ?');
        $rm->execute([$c['id']]);
        $sent = array_column($rm->fetchAll(PDO::FETCH_ASSOC), 'kind');

        $age = max(0, (int) $c['age_s']);
        $kind = null;
        if (!in_array('1h', $sent, true) && $age >= $h1 * 3600) {
            $kind = '1h';
        } elseif (!in_array('24h', $sent, true) && in_array('1h', $sent, true) && $age >= $h2 * 3600) {
            $kind = '24h';
        }
        if (!$kind) continue;

        if ($dry) {
            if ($kind === '1h') $report['sent_first']++; else $report['sent_second']++;
            continue;
        }

        // unique (cart_id, kind) is what prevents duplicate reminders
        $ins = db()->prepare("INSERT IGNORE INTO cart_reminders (cart_id, kind, channel) VALUES (?,?,'email')");
        $ins->execute([$c['id'], $kind]);
        if ($ins->rowCount() === 0) { $report['skipped']++; continue; }

        $ok = send_store_email(
            $c['email'],
            ($kind === '1h' ? 'Still thinking about it?' : 'Your cart is waiting'),
            cart_email_html($c, $kind, $code)
        );

        // log it like every other email, so it shows in the admin and can be retried
        try {
            $dedupe = 'cart:' . $c['id'] . ':' . $kind . ':email';
            db()->prepare("INSERT INTO notifications
                    (cart_id, channel, template, recipient, dedupe_key, status, attempts, sent_at, last_error)
                    VALUES (?, 'email', ?, ?, ?, ?, 1, NOW(), ?)
                    ON DUPLICATE KEY UPDATE status = VALUES(status), attempts = attempts + 1,
                    sent_at = NOW(), last_error = VALUES(last_error)")
                ->execute([
                    (int) $c['id'], 'cart_' . $kind, $c['email'], $dedupe,
                    $ok ? 'sent' : 'failed', $ok ? '' : 'send failed',
                ]);
        } catch (Throwable $e) {
            error_log('cart notification log: ' . $e->getMessage());
        }

        if ($ok) {
            if ($kind === '1h') $report['sent_first']++; else $report['sent_second']++;
        } else {
            db()->prepare('DELETE FROM cart_reminders WHERE cart_id = ? AND kind = ?')->execute([$c['id'], $kind]);
            $report['failed']++;
        }
    }

    error_log('cart_sweep: ' . json_encode($report));
    return $report;
}

function cart_email_html(array $c, string $kind, string $code): string {
    $e = static fn($v) => htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
    $items = json_decode((string) $c['items'], true) ?: [];
    $subtotal = (int) $c['subtotal'];

    $rows = '';
    foreach ($items as $i) {
        $rows .= '<tr><td style="padding:8px 0;border-bottom:1px solid #f1e3e8;">'
            . $e(($i['qty'] ?? 1) . 'x ' . ($i['name'] ?? ''))
            . (!empty($i['color']) ? ' <span style="color:#7a6a70;font-size:12px">- ' . $e($i['color']) . '</span>' : '')
            . '</td><td style="padding:8px 0;border-bottom:1px solid #f1e3e8;text-align:right;">'
            . '&#8358;' . number_format(((int) ($i['price'] ?? 0)) * ((int) ($i['qty'] ?? 1)))
            . '</td></tr>';
    }

    $offer = '';
    if ($code !== '') {
        $offer = '<div style="margin:18px 0;padding:14px 16px;background:#f3f9f5;border:1px dashed #1f5d45;border-radius:12px;text-align:center;">'
            . '<div style="font-size:12px;color:#7a6a70;text-transform:uppercase;letter-spacing:1px;">Your code</div>'
            . '<div style="font-size:22px;font-weight:700;letter-spacing:2px;color:#1f5d45;margin:4px 0;">' . $e($code) . '</div>'
            . '<div style="font-size:12px;color:#7a6a70;">Apply at checkout</div></div>';
    }

    $unsub = site_url() . '/api/cart.php?action=unsubscribe&token=' . rawurlencode((string) $c['token']);

    return '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#2f272a;">'
        . '<div style="background:#1f5d45;color:#fff;padding:22px 24px;border-radius:14px 14px 0 0;">'
        . '<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;">Real Milade Beauty</div>'
        . '<h1 style="margin:8px 0 0;font-size:22px;">' . ($kind === '1h' ? 'You left something behind' : 'Your cart is still waiting') . '</h1></div>'
        . '<div style="border:1px solid #f1e3e8;border-top:0;border-radius:0 0 14px 14px;padding:24px;">'
        . '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">The items below are still in your cart'
        . ($kind === '24h' ? ' - we have kept them for you.' : '.') . '</p>'
        . '<table style="width:100%;border-collapse:collapse;font-size:14px;">' . $rows
        . '<tr><td style="padding:10px 0;font-weight:700;">Subtotal</td>'
        . '<td style="padding:10px 0;text-align:right;font-weight:700;">&#8358;' . number_format($subtotal) . '</td></tr></table>'
        . $offer
        . '<p style="margin:18px 0;"><a href="' . $e(site_url()) . '" style="display:inline-block;background:#1f5d45;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;">Finish my order</a></p>'
        . '<p style="margin:16px 0 0;font-size:12px;color:#9a8a90;">You are receiving this because you started an order on our site. '
        . '<a href="' . $e($unsub) . '" style="color:#9a8a90;">Unsubscribe</a></p>'
        . '</div></div>';
}
