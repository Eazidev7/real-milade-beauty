<?php
// Admin: notification log + retry.
//   GET  ?status=failed|sent|queued   -> recent notifications
//   POST {id}                         -> retry one failed notification
require __DIR__ . '/config.php';
require __DIR__ . '/lib/order_status.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        require_admin();
        $status = trim((string) ($_GET['status'] ?? ''));
        $limit = max(1, min(200, (int) ($_GET['limit'] ?? 50)));

        if ($status !== '') {
            $q = db()->prepare('SELECT * FROM notifications WHERE status = ? ORDER BY id DESC LIMIT ' . $limit);
            $q->execute([$status]);
        } else {
            $q = db()->query('SELECT * FROM notifications ORDER BY id DESC LIMIT ' . $limit);
        }

        $rows = array_map(static fn($r) => [
            'id' => (int) $r['id'],
            'orderId' => $r['order_id'] !== null ? (int) $r['order_id'] : null,
            'channel' => $r['channel'],
            'template' => $r['template'],
            'recipient' => $r['recipient'],
            'status' => $r['status'],
            'attempts' => (int) $r['attempts'],
            'lastError' => $r['last_error'],
            'createdAt' => $r['created_at'],
            'sentAt' => $r['sent_at'],
        ], $q->fetchAll(PDO::FETCH_ASSOC));

        json_out(['notifications' => $rows]);

    case 'POST':
        require_admin();
        $b = body();
        $id = (int) ($b['id'] ?? 0);
        if ($id <= 0) json_out(['error' => 'id required'], 400);

        $q = db()->prepare('SELECT * FROM notifications WHERE id = ?');
        $q->execute([$id]);
        $n = $q->fetch();
        if (!$n) json_out(['error' => 'Notification not found'], 404);
        if ($n['channel'] !== 'email') json_out(['error' => 'Only email retries are supported'], 400);

        $oq = db()->prepare('SELECT * FROM orders WHERE id = ?');
        $oq->execute([(int) $n['order_id']]);
        $order = $oq->fetch();
        if (!$order) json_out(['error' => 'Order not found'], 404);

        $template = (string) $n['template'];
        if ($template === 'order_paid') {
            $ok = send_order_email($order, 'paid');
        } elseif (str_starts_with($template, 'order_')) {
            $status = substr($template, 6);
            $ok = send_store_email(
                $order['email'],
                order_status_label($status) . ' — ' . $order['reference'],
                order_status_email_html($order, $status)
            );
        } else {
            json_out(['error' => 'Unknown template'], 400);
        }

        db()->prepare('UPDATE notifications SET status=?, attempts=attempts+1, sent_at=NOW(), last_error=? WHERE id=?')
            ->execute([$ok ? 'sent' : 'failed', $ok ? '' : 'send failed', $id]);

        json_out(['ok' => $ok]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
