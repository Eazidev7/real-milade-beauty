<?php
// Cart capture + unsubscribe.
//   POST {token, items:[{id,color,qty}], email?, phone?}   → snapshot
//   GET  ?action=unsubscribe&token=...                     → opt out
//   GET  ?action=admin                                    → list (admin only)
require __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    $b = body();
    $token = preg_replace('/[^a-zA-Z0-9]/', '', (string) ($b['token'] ?? ''));
    if (strlen($token) < 12) {
        json_out(['error' => 'token required'], 400);
    }

    $raw = is_array($b['items'] ?? null) ? $b['items'] : [];
    if (!$raw) {
        json_out(['ok' => true, 'skipped' => 'empty cart']);
    }

    // resolve names/prices server-side — never trust the client for money
    $lookup = db()->prepare('SELECT slug, name, price, active FROM products WHERE slug = ?');
    $items = [];
    $subtotal = 0;
    foreach ($raw as $it) {
        $slug = (string) ($it['id'] ?? '');
        $qty = max(1, min(99, (int) ($it['qty'] ?? 0)));
        $lookup->execute([$slug]);
        $p = $lookup->fetch();
        if (!$p || !(int) $p['active']) continue;
        $line = ['id' => $p['slug'], 'name' => $p['name'], 'qty' => $qty, 'price' => (int) $p['price'],
                 'color' => substr((string) ($it['color'] ?? ''), 0, 40)];
        $items[] = $line;
        $subtotal += $qty * (int) $p['price'];
    }
    if (!$items) {
        json_out(['ok' => true, 'skipped' => 'nothing valid']);
    }

    $email = trim((string) ($b['email'] ?? ''));
    $email = filter_var($email, FILTER_VALIDATE_EMAIL) ? strtolower($email) : '';
    $phone = preg_replace('/[^0-9+]/', '', (string) ($b['phone'] ?? ''));
    $phone = substr($phone, 0, 20);
    $coupon = substr(trim((string) ($b['coupon'] ?? '')), 0, 40);

    $sql = "INSERT INTO carts (token, email, phone, items, subtotal, coupon, status, consent_email, consent_at, last_activity_at)
            VALUES (?,?,?,?,?,?, 'active', ?, NOW(), NOW())
            ON DUPLICATE KEY UPDATE
              email = IF(VALUES(email) <> '', VALUES(email), email),
              phone = IF(VALUES(phone) <> '', VALUES(phone), phone),
              items = VALUES(items), subtotal = VALUES(subtotal), coupon = VALUES(coupon),
              status = IF(status = 'recovered', status, 'active'),
              consent_email = IF(VALUES(email) <> '', 1, consent_email),
              consent_at = IF(VALUES(email) <> '', NOW(), consent_at),
              last_activity_at = NOW()";

    db()->prepare($sql)->execute([
        $token, $email, $phone, json_encode($items), $subtotal, $coupon, $email !== '' ? 1 : 0,
    ]);

    json_out(['ok' => true, 'items' => count($items), 'subtotal' => $subtotal]);
}

if ($method === 'GET' && ($_GET['action'] ?? '') === 'unsubscribe') {
    $token = preg_replace('/[^a-zA-Z0-9]/', '', (string) ($_GET['token'] ?? ''));
    if ($token === '') {
        json_out(['error' => 'token required'], 400);
    }
    db()->prepare('UPDATE carts SET unsubscribed_at = NOW() WHERE token = ?')->execute([$token]);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'
       . '<div style="font-family:Arial,sans-serif;max-width:520px;margin:15vh auto;text-align:center;color:#2f272a">'
       . '<img src="/icon.svg" width="40" height="40" alt=""><h2>You are unsubscribed</h2>'
       . '<p style="color:#7a6a70">We will not send you cart reminders again.</p>'
       . '<p><a href="/" style="color:#1f5d45">Back to the store</a></p></div>';
    exit;
}

if ($method === 'GET' && ($_GET['action'] ?? '') === 'admin') {
    require_admin();
    $rows = db()->query(
        "SELECT id, email, phone, items, subtotal, status, last_activity_at, recovered_order_ref, unsubscribed_at
         FROM carts ORDER BY last_activity_at DESC LIMIT 200"
    )->fetchAll(PDO::FETCH_ASSOC);

    $summary = ['active' => 0, 'abandoned' => 0, 'recovered' => 0, 'recovered_revenue' => 0, 'captured_value' => 0];
    $out = [];
    $countedOrders = [];   // an order is only counted once, even if several carts point at it
    foreach ($rows as $r) {
        $summary[$r['status']] = ($summary[$r['status']] ?? 0) + 1;
        // "open value" = money still recoverable; recovered carts are counted separately
        if (in_array($r['status'], ['active', 'abandoned'], true)) {
            $summary['captured_value'] += (int) $r['subtotal'];
        }
        if ($r['status'] === 'recovered' && $r['recovered_order_ref'] !== '') {
            $ref = (string) $r['recovered_order_ref'];
            if (!isset($countedOrders[$ref])) {
                $q = db()->prepare('SELECT total FROM orders WHERE reference = ?');
                $q->execute([$ref]);
                $countedOrders[$ref] = (int) ($q->fetch()['total'] ?? 0);
                $summary['recovered_revenue'] += $countedOrders[$ref];
            }
        }
        $out[] = [
            'id' => (int) $r['id'],
            'email' => $r['email'],
            'phone' => $r['phone'],
            'items' => json_decode($r['items'], true) ?: [],
            'subtotal' => (int) $r['subtotal'],
            'status' => $r['status'],
            'lastActivity' => $r['last_activity_at'],
            'recoveredOrder' => $r['recovered_order_ref'],
            'unsubscribed' => (bool) $r['unsubscribed_at'],
        ];
    }
    json_out(['summary' => $summary, 'carts' => $out]);
}

json_out(['error' => 'Method not allowed'], 405);
