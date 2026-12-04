<?php
// Admin: order timeline + status/courier changes.
// GET   ?id=123                -> order + full timeline
// PATCH {id, status, note?, courier?, trackingNumber?, trackingUrl?}
require __DIR__ . '/config.php';
require __DIR__ . '/lib/order_status.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        require_admin();
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) json_out(['error' => 'id required'], 400);

        $q = db()->prepare('SELECT * FROM orders WHERE id = ?');
        $q->execute([$id]);
        $o = $q->fetch();
        if (!$o) json_out(['error' => 'Order not found'], 404);

        $e = db()->prepare('SELECT from_status, to_status, actor, note, created_at
                            FROM order_events WHERE order_id = ? ORDER BY id ASC');
        $e->execute([$id]);
        $events = $e->fetchAll();
        if (!$events || ($events[0]['to_status'] ?? '') !== 'pending') {
            array_unshift($events, [
                'from_status' => '',
                'to_status' => 'pending',
                'actor' => 'system',
                'note' => 'Order placed',
                'created_at' => $o['created_at'],
            ]);
        }

        json_out([
            'order' => [
                'id' => (int) $o['id'],
                'reference' => $o['reference'],
                'status' => $o['status'],
                'courier' => $o['courier'] ?? '',
                'trackingNumber' => $o['tracking_number'] ?? '',
                'trackingUrl' => $o['tracking_url'] ?? '',
                'updatedAt' => $o['updated_at'] ?? null,
            ],
            'events' => $events,
            'allowed' => admin_settable_statuses(),
        ]);

    case 'PATCH':
        require_admin();
        $b = body();
        $id = (int) ($b['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) json_out(['error' => 'id required'], 400);

        $extra = [];
        foreach (['courier' => 'courier', 'trackingNumber' => 'tracking_number', 'trackingUrl' => 'tracking_url'] as $in => $col) {
            if (array_key_exists($in, $b)) $extra[$col] = (string) $b[$in];
        }

        [$order, $err] = apply_order_status($id, (string) ($b['status'] ?? ''), 'admin', (string) ($b['note'] ?? ''), $extra);
        if (!$order) json_out(['error' => $err], 400);

        json_out(['ok' => true, 'status' => $order['status']]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
