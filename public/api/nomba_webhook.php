<?php
// Nomba webhook receiver.
// Dashboard → Developer → Webhook Setup:
//   URL: https://yourdomain.com/api/nomba_webhook.php
//   Event: payment_success
require __DIR__ . '/config.php';

if (!nomba_configured()) {
    json_out(['error' => 'Nomba is not configured on the server'], 503);
}

$payload = file_get_contents('php://input');
$event = json_decode($payload, true);
if (!is_array($event)) {
    json_out(['error' => 'Bad payload'], 400);
}

// Signature verification is optional. When no signature key is configured,
// every event is still re-verified with Nomba before an order is marked paid.
if (NOMBA_WEBHOOK_SIGNATURE_KEY !== '') {
    $signature = $_SERVER['HTTP_NOMBA_SIGNATURE'] ?? $_SERVER['HTTP_NOMBA_SIG_VALUE'] ?? '';
    $timestamp = $_SERVER['HTTP_NOMBA_TIMESTAMP'] ?? '';
    if ($signature === '' || $timestamp === '') {
        json_out(['error' => 'Missing Nomba signature headers'], 401);
    }

    $expected = nomba_webhook_signature($event, $timestamp);
    if (!hash_equals($expected, $signature)) {
        json_out(['error' => 'Invalid signature'], 401);
    }
}

if (($event['event_type'] ?? '') !== 'payment_success') {
    http_response_code(200);
    echo 'ignored';
    exit;
}

$ref = (string) ($event['data']['order']['orderReference'] ?? '');
if (!preg_match('/^[A-Za-z0-9_\-]{4,100}$/', $ref)) {
    http_response_code(200);
    echo 'ignored';
    exit;
}

$orderRef = resolve_order_reference($ref);
if (!$orderRef) {
    http_response_code(200);
    echo 'ignored';
    exit;
}

try {
    // Never trust a webhook on its own — confirm the transaction with Nomba.
    $providerRef = (string) ($event['data']['order']['orderId'] ?? '');
    $tx = nomba_verify_transaction($orderRef, $providerRef);
    $status = strtoupper((string) ($tx['status'] ?? ''));
    if ($status !== 'SUCCESS') {
        http_response_code(200);
        echo 'not-verified';
        exit;
    }

    $amount = (float) ($tx['amount'] ?? $tx['onlineCheckoutAmount'] ?? 0);
    [$order, $error, $newlyPaid] = mark_order_paid($orderRef, $amount);
    if (!$order) {
        error_log("Nomba webhook: $ref — $error");
        http_response_code(200);
        echo 'ignored';
        exit;
    }
    if ($newlyPaid) queue_order_email($order, 'paid');
} catch (Throwable $e) {
    // Let Nomba retry the webhook later.
    error_log('Nomba webhook: ' . $e->getMessage());
    http_response_code(500);
    echo 'error';
    exit;
}

http_response_code(200);
echo 'ok';
