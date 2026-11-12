<?php
// Paystack webhook receiver.
// Set the URL in Paystack Dashboard → Settings → API Keys & Webhooks:
//   https://yourdomain.com/api/paystack_webhook.php
require __DIR__ . '/config.php';

if (PAYSTACK_SECRET_KEY === '') {
    json_out(['error' => 'Not configured'], 503);
}

$payload = file_get_contents('php://input');
$signature = $_SERVER['HTTP_X_PAYSTACK_SIGNATURE'] ?? '';

// verify the request really came from Paystack
if (!hash_equals(hash_hmac('sha512', $payload, PAYSTACK_SECRET_KEY), $signature)) {
    json_out(['error' => 'Invalid signature'], 401);
}

$event = json_decode($payload, true);
if (!is_array($event)) {
    json_out(['error' => 'Bad payload'], 400);
}

if (($event['event'] ?? '') === 'charge.success') {
    $ref = $event['data']['reference'] ?? '';
    if ($ref !== '') {
        try {
            db()->prepare("UPDATE orders SET status = 'paid' WHERE reference = ? AND status = 'pending'")
                ->execute([$ref]);
        } catch (Throwable $e) { /* order may not exist in DB */ }
    }
}

http_response_code(200);
echo 'ok';
