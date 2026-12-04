<?php
// Verifies a Nomba checkout payment and marks the matching order as paid.
// Accepts either our order reference (rmb-...) or Nomba's order reference.
require __DIR__ . '/config.php';

$ref = $_GET['reference'] ?? '';
if (!preg_match('/^[A-Za-z0-9_\-]{4,100}$/', $ref)) {
    json_out(['error' => 'Valid reference required'], 400);
}
if (!nomba_configured()) {
    json_out(['error' => 'Nomba is not configured on the server'], 503);
}

$orderRef = resolve_order_reference($ref);
if (!$orderRef) {
    json_out(['verified' => false, 'message' => 'Order not found'], 404);
}

try {
    $tx = nomba_verify_transaction($orderRef, order_payment_ref($orderRef));
} catch (Throwable $e) {
    json_out([
        'verified' => false,
        'message' => $e->getMessage(),
    ], 400);
}

$status = strtoupper((string) ($tx['status'] ?? ''));
if ($status !== 'SUCCESS') {
    json_out([
        'verified' => false,
        'status' => $status,
        'message' => 'Payment has not been confirmed yet',
    ], 400);
}

$amount = (float) ($tx['amount'] ?? $tx['onlineCheckoutAmount'] ?? 0);
[$order, $error, $newlyPaid] = mark_order_paid($orderRef, $amount);
if (!$order) {
    json_out(['verified' => false, 'message' => $error], 409);
}
if ($newlyPaid) queue_order_email($order, 'paid');

json_out([
    'verified' => true,
    'reference' => $orderRef,
    'amount' => $amount,
    'currency' => $tx['currency'] ?? $tx['onlineCheckoutCurrency'] ?? 'NGN',
    'channel' => 'online_checkout',
    'paidAt' => $tx['paidAt'] ?? '',
]);
