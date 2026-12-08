<?php
// Shared order status logic: validation, timeline, notifications.
// Included by orders.php (PATCH) and order_events.php.

function order_statuses(): array {
    return ['pending', 'paid', 'processing', 'confirmed', 'shipped', 'delivered', 'cancelled', 'refunded'];
}

// 'paid' is intentionally absent: only payment verification may set it.
function admin_settable_statuses(): array {
    return ['pending', 'processing', 'confirmed', 'shipped', 'delivered', 'cancelled', 'refunded'];
}

function order_event_log(int $orderId, string $from, string $to, string $actor, string $note = ''): void {
    try {
        db()->prepare('INSERT INTO order_events (order_id, from_status, to_status, actor, note) VALUES (?,?,?,?,?)')
            ->execute([$orderId, $from, $to, $actor, substr($note, 0, 300)]);
    } catch (Throwable $e) {
        error_log('order_event: ' . $e->getMessage());
    }
}

function order_status_label(string $status): string {
    $map = [
        'pending' => 'Awaiting payment',
        'paid' => 'Payment confirmed',
        'processing' => 'Processing',
        'confirmed' => 'Confirmed',
        'shipped' => 'Shipped',
        'delivered' => 'Delivered',
        'cancelled' => 'Cancelled',
        'refunded' => 'Refunded',
    ];
    return $map[$status] ?? ucfirst($status);
}

function order_status_email_html(array $order, string $status): string {
    $e = static fn($v) => htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
    $name = ($order['customer_name'] ?? '') !== '' ? $order['customer_name'] : 'there';
    $label = order_status_label($status);

    $body = '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">Hello ' . $e($name) . ',</p>';

    if ($status === 'shipped') {
        $body .= '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">Your order is on its way.</p>';
        if (!empty($order['courier'])) {
            $body .= '<p style="margin:0 0 6px;font-size:13px;color:#7a6a70;">Courier</p><p style="margin:0 0 14px;font-weight:600;">' . $e($order['courier']) . '</p>';
        }
        if (!empty($order['tracking_number'])) {
            $body .= '<p style="margin:0 0 6px;font-size:13px;color:#7a6a70;">Tracking number</p><p style="margin:0 0 14px;font-family:monospace;font-weight:700;">' . $e($order['tracking_number']) . '</p>';
        }
        if (!empty($order['tracking_url'])) {
            $body .= '<p style="margin:0 0 14px;"><a href="' . $e($order['tracking_url']) . '" style="color:#1f5d45;">Track your parcel</a></p>';
        }
    } elseif ($status === 'delivered') {
        $body .= '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">Your order has been delivered. We hope you love it.</p>';
    } elseif ($status === 'cancelled') {
        $body .= '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">Your order has been cancelled. If this was not expected, reply to this email and we will sort it out.</p>';
    } elseif ($status === 'refunded') {
        $body .= '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">Your refund has been processed to your original payment method.</p>';
    } else {
        $body .= '<p style="margin:0 0 14px;line-height:1.6;color:#5f5157;">Your order is now marked <strong>' . $e($label) . '</strong>.</p>';
    }

    return '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#2f272a;">'
        . '<div style="background:#1f5d45;color:#fff;padding:22px 24px;border-radius:14px 14px 0 0;">'
        . '<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;">Real Milade Beauty</div>'
        . '<h1 style="margin:8px 0 0;font-size:22px;">' . $e($label) . '</h1></div>'
        . '<div style="border:1px solid #f1e3e8;border-top:0;border-radius:0 0 14px 14px;padding:24px;">'
        . $body
        . '<p style="margin:0 0 4px;font-size:13px;color:#7a6a70;">Order reference</p>'
        . '<p style="margin:0 0 18px;font-family:monospace;font-weight:700;">' . $e($order['reference']) . '</p>'
        . '<p style="margin:18px 0 0;font-size:12px;color:#9a8a90;">Questions? Reply to this email or message us on WhatsApp.</p>'
        . '</div></div>';
}

// Queues a status email exactly once per (order, status). 'paid' is handled by
// the existing payment path (mark_order_paid -> queue_order_email).
function queue_order_status_email(array $order, string $status): void {
    if ($status === 'paid') return;
    if (empty($order['email']) || !filter_var($order['email'], FILTER_VALIDATE_EMAIL)) return;

    $dedupe = 'order:' . $order['reference'] . ':' . $status . ':email';
    try {
        $ins = db()->prepare('INSERT IGNORE INTO notifications
            (order_id, channel, template, recipient, dedupe_key, status) VALUES (?,?,?,?,?,?)');
        $ins->execute([(int) $order['id'], 'email', 'order_' . $status, $order['email'], $dedupe, 'queued']);
        if ($ins->rowCount() === 0) return;      // already sent or queued
    } catch (Throwable $e) {
        error_log('notification insert: ' . $e->getMessage());
        return;
    }

    register_shutdown_function(static function () use ($order, $status, $dedupe) {
        if (function_exists('litespeed_finish_request')) @litespeed_finish_request();
        $ok = send_store_email(
            $order['email'],
            order_status_label($status) . ' — ' . $order['reference'],
            order_status_email_html($order, $status)
        );
        try {
            db()->prepare('UPDATE notifications SET status=?, attempts=attempts+1, sent_at=NOW(), last_error=? WHERE dedupe_key=?')
                ->execute([$ok ? 'sent' : 'failed', $ok ? '' : 'send failed', $dedupe]);
        } catch (Throwable $e) {
            error_log('notification update: ' . $e->getMessage());
        }
    });
}

/**
 * Applies a status change with validation, timeline entry and notification.
 * Returns [order_row|null, error_message].
 */
function apply_order_status(int $orderId, string $to, string $actor, string $note = '', array $extra = []): array {
    $to = strtolower(trim($to));
    if (!in_array($to, order_statuses(), true)) return [null, 'Invalid status'];
    $q = db()->prepare('SELECT * FROM orders WHERE id = ?');
    $q->execute([$orderId]);
    $order = $q->fetch();
    if (!$order) return [null, 'Order not found'];

    // 'paid' is set by Nomba verification — except for pay-on-delivery orders,
    // where the admin records the cash when the courier returns with it.
    if ($actor === 'admin' && $to === 'paid' && ($order['channel'] ?? '') !== 'pod') {
        return [null, 'Paid is set by payment verification only — except for pay-on-delivery orders'];
    }

    $from = (string) $order['status'];
    if ($from === $to) return [$order, ''];

    $sets = ['status = ?'];
    $args = [$to];
    foreach (['courier', 'tracking_number', 'tracking_url'] as $f) {
        if (array_key_exists($f, $extra)) {
            $sets[] = "`$f` = ?";
            $args[] = substr((string) $extra[$f], 0, 300);
            $order[$f] = (string) $extra[$f];
        }
    }
    $args[] = $orderId;
    db()->prepare('UPDATE orders SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($args);

    $order['status'] = $to;
    order_event_log($orderId, $from, $to, $actor, $note);
    queue_order_status_email($order, $to);

    return [$order, ''];
}
