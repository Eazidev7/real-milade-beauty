<?php
// Manual / cron entry point for abandoned-cart reminders.
// The same sweep also runs hourly from the storefront (see config.php),
// so reminders work without a cPanel cron job.
//
//   GET ?key=<token>              -> send whatever is due
//   GET ?key=<token>&dry=1        -> report only
//   GET ?key=<token>&h1=0&h2=0    -> treat everything as due (testing)
require __DIR__ . '/config.php';
require __DIR__ . '/lib/cart_sweep.php';

const CART_CRON_KEY = 'ed66b2a27325d7909530dff99edd4873';

if (!hash_equals(CART_CRON_KEY, (string) ($_GET['key'] ?? ''))) {
    json_out(['error' => 'Unauthorized'], 401);
}

$dry = !empty($_GET['dry']);
$h1 = isset($_GET['h1']) ? max(0, (int) $_GET['h1']) : 1;
$h2 = isset($_GET['h2']) ? max(0, (int) $_GET['h2']) : 24;

json_out(cart_sweep($h1, $h2, $dry));
