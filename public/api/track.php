<?php
// Public order tracking.
//   GET ?reference=rmb-...&phone=0803...   (or &email=...)
// Returns the order, courier info and the full status timeline.
// Rate limited per IP so references cannot be enumerated.
require __DIR__ . '/config.php';
require __DIR__ . '/lib/order_status.php';

/* ---- simple per-IP rate limit: 30 lookups / hour ---- */
function track_throttle(): void {
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    $file = $dir . '/track_rate.json';
    $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? ($_SERVER['REMOTE_ADDR'] ?? '0');
    $ip = substr(hash('sha256', explode(',', (string) $ip)[0]), 0, 16);
    $now = time();

    $fh = @fopen($file, 'c+');
    if (!$fh) return;                      // never fail a request over throttling
    @flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh) ?: '{}';
    $data = json_decode($raw, true) ?: [];

    foreach ($data as $k => $stamps) {
        $data[$k] = array_values(array_filter((array) $stamps, fn($t) => $t > $now - 3600));
        if (!$data[$k]) unset($data[$k]);
    }
    $hits = $data[$ip] ?? [];
    if (count($hits) >= 30) {
        @flock($fh, LOCK_UN);
        @fclose($fh);
        json_out(['error' => 'Too many lookups. Please try again later.'], 429);
    }
    $hits[] = $now;
    $data[$ip] = $hits;

    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($data));
    @flock($fh, LOCK_UN);
    @fclose($fh);
}
track_throttle();

$ref   = trim((string) ($_GET['reference'] ?? ''));
$phone = trim((string) ($_GET['phone'] ?? ''));
$email = trim((string) ($_GET['email'] ?? ''));

if ($ref === '' || ($phone === '' && $email === '')) {
    json_out(['error' => 'Reference plus phone or email is required'], 400);
}

/* compare digits only, so "0803 245 2417" matches "08032452417" */
$digits = static fn(string $s): string => preg_replace('/\D+/', '', $s);

$stmt = db()->prepare('SELECT * FROM orders WHERE reference = ? LIMIT 1');
$stmt->execute([$ref]);
$o = $stmt->fetch();

$ok = false;
if ($o) {
    if ($phone !== '') {
        $a = $digits((string) $o['phone']);
        $b = $digits($phone);
        $ok = $a !== '' && strlen($b) >= 7 && (str_ends_with($a, $b) || str_ends_with($b, $a));
    } else {
        $ok = strcasecmp(trim((string) $o['email']), $email) === 0;
    }
}

if (!$o || !$ok) {
    json_out(['error' => 'No order found for that reference and contact'], 404);
}

/* timeline */
$events = [];
try {
    $q = db()->prepare('SELECT from_status, to_status, actor, note, created_at
                        FROM order_events WHERE order_id = ? ORDER BY id ASC');
    $q->execute([(int) $o['id']]);
    foreach ($q->fetchAll() as $row) {
        $events[] = [
            'status' => $row['to_status'],
            'label' => order_status_label((string) $row['to_status']),
            'note' => $row['note'],
            'at' => $row['created_at'],
        ];
    }
} catch (Throwable $e) { /* table absent on an older install */ }

if (!$events || ($events[0]['status'] ?? '') !== 'pending') {
    array_unshift($events, [
        'status' => 'pending',
        'label' => 'Order placed',
        'note' => 'Awaiting payment',
        'at' => $o['created_at'],
    ]);
}

$items = json_decode($o['items'], true) ?: [];
$current = (string) $o['status'];

json_out([
    'reference' => $o['reference'],
    'customerName' => $o['customer_name'],
    'items' => array_map(fn($i) => [
        'name' => $i['name'] ?? '',
        'qty' => (int) ($i['qty'] ?? 0),
        'price' => (int) ($i['price'] ?? 0),
        'color' => $i['color'] ?? '',
    ], $items),
    'total' => (int) $o['total'],
    'channel' => $o['channel'],
    'status' => $current,
    'statusLabel' => order_status_label($current),
    'courier' => $o['courier'] ?? '',
    'trackingNumber' => $o['tracking_number'] ?? '',
    'trackingUrl' => $o['tracking_url'] ?? '',
    'createdAt' => $o['created_at'],
    'updatedAt' => $o['updated_at'] ?? $o['created_at'],
    'events' => $events,
    'steps' => ['pending', 'paid', 'processing', 'shipped', 'delivered'],
    'terminated' => in_array($current, ['cancelled', 'refunded'], true),
]);
