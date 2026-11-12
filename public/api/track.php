<?php
// Public order tracking — needs both the reference and the email used.
require __DIR__ . '/config.php';

$ref = trim($_GET['reference'] ?? '');
$email = trim($_GET['email'] ?? '');
if ($ref === '' || $email === '') {
    json_out(['error' => 'Reference and email are required'], 400);
}

$stmt = db()->prepare(
    'SELECT reference, customer_name, items, total, channel, status, created_at
     FROM orders WHERE reference = ? AND LOWER(email) = LOWER(?)'
);
$stmt->execute([$ref, $email]);
$o = $stmt->fetch();

if (!$o) {
    json_out(['error' => 'No order found for that reference and email'], 404);
}

$items = json_decode($o['items'], true) ?: [];
json_out([
    'reference' => $o['reference'],
    'customerName' => $o['customer_name'],
    'items' => array_map(fn($i) => ['name' => $i['name'], 'qty' => $i['qty']], $items),
    'total' => (int) $o['total'],
    'channel' => $o['channel'],
    'status' => $o['status'],
    'createdAt' => $o['created_at'],
]);
