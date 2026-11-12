<?php
require __DIR__ . '/config.php';

$ref = $_GET['reference'] ?? '';
if (!preg_match('/^[A-Za-z0-9_\-]{4,64}$/', $ref)) {
    json_out(['error' => 'Valid reference required'], 400);
}
if (PAYSTACK_SECRET_KEY === '') {
    json_out(['error' => 'Paystack is not configured on the server'], 503);
}

$ch = curl_init('https://api.paystack.co/transaction/verify/' . urlencode($ref));
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . PAYSTACK_SECRET_KEY],
    CURLOPT_TIMEOUT => 20,
]);
$resp = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$body = json_decode($resp ?: '', true);
$paid = $code === 200 && !empty($body['status']) && ($body['data']['status'] ?? '') === 'success';

if (!$paid) {
    json_out([
        'verified' => false,
        'message' => $body['message'] ?? 'Verification failed',
    ], 400);
}

// mark the matching order as paid
try {
    db()->prepare("UPDATE orders SET status = 'paid' WHERE reference = ? AND status = 'pending'")
        ->execute([$ref]);
} catch (Throwable $e) { /* order may not exist — still report payment */ }

json_out([
    'verified' => true,
    'reference' => $body['data']['reference'],
    'amount' => $body['data']['amount'],
    'currency' => $body['data']['currency'],
    'channel' => $body['data']['channel'] ?? '',
    'paidAt' => $body['data']['paid_at'] ?? '',
]);
