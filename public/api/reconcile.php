<?php
// Reconciliation endpoint. Sweeps recent pending orders and marks the ones
// Nomba confirms as paid. Safe to run on a schedule or by hand.
//
//   GET ?key=<token>&days=14          -> live run
//   GET ?key=<token>&days=14&dry=1    -> report only
//
// The same sweep runs automatically (throttled to once an hour) after any
// storefront request, so a lost webhook cannot strand a paid order.
require __DIR__ . '/config.php';

const RECONCILE_KEY = '8316868a4ff82cdd998accb41f4d246c';

if (!hash_equals(RECONCILE_KEY, (string) ($_GET['key'] ?? ''))) {
    json_out(['error' => 'Unauthorized'], 401);
}
if (!nomba_configured()) {
    json_out(['error' => 'Nomba is not configured'], 503);
}

$days = max(1, min(90, (int) ($_GET['days'] ?? 14)));
$dry = !empty($_GET['dry']);

json_out(reconcile_pending_orders($days, $dry));
