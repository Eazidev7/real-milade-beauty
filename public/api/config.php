<?php
// ============================================================
//  Real Milade Beauty — API configuration
//  >>> EDIT THESE VALUES FOR PRODUCTION (cPanel) <<<
// ============================================================

// --- MySQL (cPanel → "MySQL Databases") ---------------------
//     Leave DB_NAME empty during development to use a local
//     SQLite file (api/data/app.sqlite) instead.
define('DB_HOST', 'localhost');
define('DB_NAME', 'cpaneluser_rmb');
define('DB_USER', 'cpaneluser_rmb');
define('DB_PASS', '');

// --- Public site URL ----------------------------------------
//     Used by Nomba to redirect customers back after payment.
//     Must be the live HTTPS URL, without a trailing slash.
define('SITE_URL', 'https://yourdomain.com');

// --- Nomba payment gateway ----------------------------------
//     Dashboard → Developer → API Keys. Use the sandbox while testing.
define('NOMBA_ENV', 'live');             // 'sandbox' or 'live'
define('NOMBA_CLIENT_ID', '');
define('NOMBA_CLIENT_SECRET', '');
define('NOMBA_ACCOUNT_ID', '');
//     Optional. If set, webhook signatures are enforced. Leave empty to
//     rely on server-side transaction verification with Nomba.
define('NOMBA_WEBHOOK_SIGNATURE_KEY', '');

// --- cPanel SMTP email --------------------------------------
//     Create a mailbox in cPanel → Email Accounts (e.g. orders@yourdomain).
//     Use the same mailbox for SMTP_USER and SMTP_FROM_EMAIL.
define('SMTP_HOST', 'mail.yourdomain.com');
define('SMTP_PORT', 465);
define('SMTP_SECURE', 'ssl');          // 'ssl' for 465, 'tls' for 587
define('SMTP_USER', 'support@yourdomain.com');
define('SMTP_PASS', '');
define('SMTP_FROM_EMAIL', 'support@yourdomain.com');
define('SMTP_FROM_NAME', 'Real Milade Beauty');

// --- Order notification email -------------------------------
//     New orders are emailed here (store owner inbox).
define('ADMIN_EMAIL', 'support@yourdomain.com');

// ============================================================
//  Do not edit below this line
// ============================================================

// CORS — same-origin in production; allow local dev origins
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && preg_match('~^https?://(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3})(:\d+)?$~i', $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

header('Content-Type: application/json; charset=utf-8');
session_set_cookie_params(['path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

function db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $opts = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];

    if (DB_NAME !== '') {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER, DB_PASS, $opts
        );
    } else {
        $dir = __DIR__ . '/data';
        if (!is_dir($dir)) mkdir($dir, 0755, true);
        // keep the sqlite file + uploaded data out of web reach on Apache
        if (!file_exists($dir . '/.htaccess')) {
            file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
        }
        $pdo = new PDO('sqlite:' . $dir . '/app.sqlite', null, null, $opts);
    }
    return $pdo;
}

function is_sqlite(): bool { return DB_NAME === ''; }

function json_out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function body(): array {
    $d = json_decode(file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}

function is_admin(): bool { return !empty($_SESSION['rmb_admin']); }

function require_admin(): void {
    if (!is_admin()) json_out(['error' => 'Unauthorized'], 401);
}

function admin_password_hash(): ?string {
    try {
        $r = db()->query(
            "SELECT setting_value FROM settings WHERE setting_key = 'admin_password_hash'"
        )->fetch();
        return $r ? $r['setting_value'] : null;
    } catch (Throwable $e) {
        return null;
    }
}

function slugify(string $s): string {
    $s = strtolower(trim($s));
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim($s, '-') ?: 'item-' . substr(bin2hex(random_bytes(4)), 0, 8);
}

// ============================================================
//  Nomba payment helpers
// ============================================================

function nomba_configured(): bool {
    return NOMBA_CLIENT_ID !== '' && NOMBA_CLIENT_SECRET !== '' && NOMBA_ACCOUNT_ID !== '';
}

function nomba_is_sandbox(): bool {
    return !in_array(strtolower(NOMBA_ENV), ['live', 'production'], true);
}

function nomba_base_url(): string {
    return nomba_is_sandbox()
        ? 'https://sandbox.nomba.com'
        : 'https://api.nomba.com';
}

function site_url(): string {
    if (trim(SITE_URL) !== '') return rtrim(trim(SITE_URL), '/');
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    return ($https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
}

// ============================================================
//  Email helpers (cPanel SMTP via PHPMailer)
// ============================================================

function smtp_configured(): bool {
    return SMTP_HOST !== '' && SMTP_USER !== '' && SMTP_PASS !== '';
}

function naira(int $amount): string {
    return '₦' . number_format($amount);
}

function send_store_email(string $to, string $subject, string $html, string $replyTo = ''): bool {
    $to = trim($to);
    if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) return false;

    $from = trim(SMTP_FROM_EMAIL !== '' ? SMTP_FROM_EMAIL : SMTP_USER);
    if ($from === '') $from = 'no-reply@' . ($_SERVER['HTTP_HOST'] ?? 'localhost');

    $altBody = trim(html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '</p>', '</tr>'], "\n", $html)), ENT_QUOTES, 'UTF-8'));

    if (smtp_configured()) {
        require_once __DIR__ . '/lib/PHPMailer/Exception.php';
        require_once __DIR__ . '/lib/PHPMailer/PHPMailer.php';
        require_once __DIR__ . '/lib/PHPMailer/SMTP.php';

        try {
            $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
            $mail->isSMTP();
            $mail->Host = SMTP_HOST;
            $mail->Port = (int) SMTP_PORT;
            $mail->SMTPAuth = true;
            $mail->Username = SMTP_USER;
            $mail->Password = SMTP_PASS;
            $mail->SMTPSecure = SMTP_SECURE; // 'ssl' or 'tls'
            $mail->SMTPAutoTLS = true;
            $mail->Timeout = 20;
            $mail->CharSet = 'UTF-8';
            $mail->setFrom($from, SMTP_FROM_NAME);
            $mail->addAddress($to);
            if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
                $mail->addReplyTo($replyTo);
            }
            $mail->isHTML(true);
            $mail->Subject = $subject;
            $mail->Body = $html;
            $mail->AltBody = $altBody;
            return $mail->send();
        } catch (\Throwable $e) {
            error_log('SMTP mail error: ' . $e->getMessage());
            return false;
        }
    }

    // Fallback for servers that do not have SMTP credentials configured.
    $headers = "MIME-Version: 1.0\r\n"
        . "Content-Type: text/html; charset=UTF-8\r\n"
        . 'From: ' . SMTP_FROM_NAME . ' <' . $from . ">\r\n";
    if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
        $headers .= 'Reply-To: ' . $replyTo . "\r\n";
    }
    return @mail($to, $subject, $html, $headers);
}

function order_email_payload(array $order): array {
    $items = $order['items'] ?? [];
    if (is_string($items)) $items = json_decode($items, true) ?: [];

    return [
        'reference' => (string) ($order['reference'] ?? ''),
        'name' => (string) ($order['customer_name'] ?? $order['name'] ?? ''),
        'email' => (string) ($order['email'] ?? ''),
        'phone' => (string) ($order['phone'] ?? ''),
        'address' => (string) ($order['address'] ?? ''),
        'state' => (string) ($order['state'] ?? ''),
        'items' => $items,
        'subtotal' => (int) ($order['subtotal'] ?? 0),
        'discount' => (int) ($order['discount'] ?? 0),
        'coupon' => (string) ($order['coupon'] ?? ''),
        'delivery_fee' => (int) ($order['delivery_fee'] ?? $order['deliveryFee'] ?? 0),
        'total' => (int) ($order['total'] ?? 0),
        'status' => (string) ($order['status'] ?? 'pending'),
        'channel' => (string) ($order['channel'] ?? ''),
    ];
}

function order_email_html(array $order, string $stage, string $checkoutLink = ''): string {
    $data = order_email_payload($order);
    $e = static fn($value) => htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
    $isPaid = $stage === 'paid';

    $rows = '';
    foreach ($data['items'] as $item) {
        $qty = (int) ($item['qty'] ?? 0);
        $price = (int) ($item['price'] ?? 0);
        $name = (string) ($item['name'] ?? '');
        $color = (string) ($item['color'] ?? '');
        $rows .= '<tr>'
            . '<td style="padding:10px 0;border-bottom:1px solid #f1e3e8;">' . $e($qty . '× ' . $name) . ($color !== '' ? '<br><span style="font-size:12px;color:#7a6a70;">' . $e($color) . '</span>' : '') . '</td>'
            . '<td style="padding:10px 0;border-bottom:1px solid #f1e3e8;text-align:right;white-space:nowrap;">' . $e(naira($qty * $price)) . '</td>'
            . '</tr>';
    }

    $totals = '<tr><td style="padding:4px 0;color:#7a6a70;">Subtotal</td><td style="text-align:right;">' . $e(naira($data['subtotal'])) . '</td></tr>';
    if ($data['discount'] > 0) {
        $totals .= '<tr><td style="padding:4px 0;color:#7a6a70;">Discount' . ($data['coupon'] !== '' ? ' (' . $e($data['coupon']) . ')' : '') . '</td><td style="text-align:right;color:#1f5d45;">−' . $e(naira($data['discount'])) . '</td></tr>';
    }
    if ($data['delivery_fee'] > 0) {
        $totals .= '<tr><td style="padding:4px 0;color:#7a6a70;">Delivery</td><td style="text-align:right;">' . $e(naira($data['delivery_fee'])) . '</td></tr>';
    }
    $totals .= '<tr><td style="padding:10px 0 0;font-weight:700;border-top:1px solid #f1e3e8;">Total</td><td style="padding:10px 0 0;text-align:right;font-weight:700;border-top:1px solid #f1e3e8;">' . $e(naira($data['total'])) . '</td></tr>';

    $address = trim($data['address'] . ($data['state'] !== '' ? ', ' . $data['state'] : ''));
    $button = '';
    if (!$isPaid && $checkoutLink !== '') {
        $button = '<p style="margin:22px 0;"><a href="' . $e($checkoutLink) . '" style="display:inline-block;background:#1f5d45;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;">Complete payment</a></p>';
    }

    $heading = $isPaid ? 'Payment confirmed' : 'Order received';
    $intro = $isPaid
        ? 'We have received your payment. Your order is confirmed and will be prepared for delivery.'
        : 'Thank you for your order. We have received your details and will keep you updated.';

    return '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#2f272a;">'
        . '<div style="background:#1f5d45;color:#fff;padding:22px 24px;border-radius:14px 14px 0 0;"><div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;">Real Milade Beauty</div><h1 style="margin:8px 0 0;font-size:24px;">' . $e($heading) . '</h1></div>'
        . '<div style="border:1px solid #f1e3e8;border-top:0;border-radius:0 0 14px 14px;padding:24px;">'
        . '<p style="margin:0 0 8px;">Hello ' . $e($data['name'] !== '' ? $data['name'] : 'there') . ',</p>'
        . '<p style="margin:0 0 18px;line-height:1.6;color:#5f5157;">' . $e($intro) . '</p>'
        . '<p style="margin:0 0 4px;font-size:13px;color:#7a6a70;">Order reference</p><p style="margin:0 0 18px;font-family:monospace;font-weight:700;">' . $e($data['reference']) . '</p>'
        . '<p style="margin:0 0 8px;font-size:13px;color:#7a6a70;">Order status</p><p style="margin:0 0 18px;text-transform:capitalize;">' . $e($data['status']) . '</p>'
        . '<table style="width:100%;border-collapse:collapse;font-size:14px;">' . $rows . '</table>'
        . '<table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:14px;">' . $totals . '</table>'
        . ($address !== '' ? '<p style="margin:20px 0 0;font-size:13px;color:#7a6a70;">Delivery address</p><p style="margin:4px 0 0;line-height:1.5;">' . $e($address) . '</p>' : '')
        . $button
        . '<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#7a6a70;">Track your order: <a href="' . $e(site_url() . '/track/') . '" style="color:#1f5d45;">' . $e(site_url() . '/track/') . '</a></p>'
        . '<p style="margin:18px 0 0;font-size:12px;color:#9a8a90;">Need help? Reply to this email or message us on WhatsApp.</p>'
        . '</div></div>';
}

function send_order_email(array $order, string $stage, string $checkoutLink = ''): bool {
    $data = order_email_payload($order);
    if ($data['email'] === '') return false;

    $isPaid = $stage === 'paid';
    $subject = ($isPaid ? 'Payment confirmed' : 'Order received') . ' — ' . $data['reference'];
    return send_store_email(
        $data['email'],
        $subject,
        order_email_html($order, $stage, $checkoutLink),
        ADMIN_EMAIL
    );
}

function send_admin_order_email(array $order, string $checkoutLink = ''): bool {
    if (ADMIN_EMAIL === '') return false;
    $data = order_email_payload($order);
    $subject = 'New ' . $data['channel'] . ' order ' . $data['reference'] . ' — ' . naira($data['total']);
    return send_store_email(ADMIN_EMAIL, $subject, order_email_html($order, 'received', $checkoutLink));
}

function finish_request_early(): void {
    if (function_exists('fastcgi_finish_request')) {
        @fastcgi_finish_request();
    } elseif (function_exists('litespeed_finish_request')) {
        @litespeed_finish_request();
    }
}

/**
 * Queues mail after the HTTP response so checkout is never delayed by SMTP.
 */
function queue_order_email(array $order, string $stage, string $checkoutLink = ''): void {
    $dedupe = 'order:' . (string) ($order['reference'] ?? '') . ':' . $stage . ':email';
    $tracked = false;
    try {
        $ins = db()->prepare('INSERT IGNORE INTO notifications (order_id, channel, template, recipient, dedupe_key, status) VALUES (?,?,?,?,?,?)');
        $ins->execute([(int) ($order['id'] ?? 0), 'email', 'order_' . $stage, (string) ($order['email'] ?? ''), $dedupe, 'queued']);
        if ($ins->rowCount() === 0) return;      // already queued/sent for this stage
        $tracked = true;
    } catch (Throwable $e) { /* notifications table not migrated yet */ }

    register_shutdown_function(static function () use ($order, $stage, $checkoutLink, $dedupe, $tracked) {
        finish_request_early();
        $ok = send_order_email($order, $stage, $checkoutLink);
        if (!$tracked) return;
        try {
            db()->prepare('UPDATE notifications SET status=?, attempts=attempts+1, sent_at=NOW(), last_error=? WHERE dedupe_key=?')
                ->execute([$ok ? 'sent' : 'failed', $ok ? '' : 'send failed', $dedupe]);
        } catch (Throwable $e) { /* ignore */ }
    });
}

function queue_admin_order_email(array $order, string $checkoutLink = ''): void {
    register_shutdown_function(static function () use ($order, $checkoutLink) {
        finish_request_early();
        send_admin_order_email($order, $checkoutLink);
    });
}

/**
 * Small JSON HTTP client for the Nomba API.
 * Returns [ok, status, body, error].
 */
function nomba_request(string $method, string $path, ?array $payload = null, ?string $token = null): array {
    if (!nomba_configured()) {
        return ['ok' => false, 'status' => 0, 'body' => [], 'error' => 'Nomba is not configured on the server'];
    }

    $headers = [
        'Accept: application/json',
        'Content-Type: application/json',
        'accountId: ' . NOMBA_ACCOUNT_ID,
    ];
    if ($token !== null && $token !== '') $headers[] = 'Authorization: Bearer ' . $token;

    $ch = curl_init(nomba_base_url() . $path);
    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 25,
    ];
    if ($payload !== null) $opts[CURLOPT_POSTFIELDS] = json_encode($payload);
    curl_setopt_array($ch, $opts);

    $raw = curl_exec($ch);
    if ($raw === false) {
        return ['ok' => false, 'status' => 0, 'body' => [], 'error' => curl_error($ch)];
    }
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);

    $body = json_decode($raw, true);
    return [
        'ok' => $status >= 200 && $status < 300,
        'status' => $status,
        'body' => is_array($body) ? $body : [],
        'error' => '',
    ];
}

function nomba_access_token(): string {
    if (!nomba_configured()) {
        throw new RuntimeException('Nomba is not configured on the server');
    }

    static $token = '';
    static $expiresAt = 0;
    if ($token !== '' && time() < $expiresAt - 60) return $token;

    $res = nomba_request('POST', '/v1/auth/token/issue', [
        'grant_type' => 'client_credentials',
        'client_id' => NOMBA_CLIENT_ID,
        'client_secret' => NOMBA_CLIENT_SECRET,
    ]);

    $body = $res['body'];
    $data = $body['data'] ?? [];
    if (!$res['ok'] || (string) ($body['code'] ?? '') !== '00' || empty($data['access_token'])) {
        $message = $body['description'] ?? $res['error'] ?? 'Unknown authentication error';
        throw new RuntimeException('Nomba authentication failed: ' . $message);
    }

    $token = (string) $data['access_token'];
    $expiresAt = !empty($data['expiresAt']) ? (int) strtotime($data['expiresAt']) : time() + 1500;
    if ($expiresAt <= time()) $expiresAt = time() + 1500;
    return $token;
}

/**
 * Creates a hosted Nomba checkout order.
 * Returns the API data: ['checkoutLink' => ..., 'orderReference' => ...].
 */
function nomba_create_checkout(string $reference, int $amount, string $email, string $callbackUrl, array $meta = []): array {
    $order = [
        'orderReference' => $reference,
        'amount' => number_format($amount, 2, '.', ''),
        'currency' => 'NGN',
        'callbackUrl' => $callbackUrl,
    ];
    if ($email !== '') $order['customerEmail'] = $email;
    if ($meta) {
        $order['orderMetaData'] = array_map(static fn($v) => (string) $v, $meta);
    }

    // /v1/checkout/order is used in both modes. Nomba returns a /sandbox/
    // checkout link automatically when the account is in sandbox mode.
    $res = nomba_request('POST', '/v1/checkout/order', ['order' => $order], nomba_access_token());
    $body = $res['body'];
    $data = $body['data'] ?? [];
    if (!$res['ok'] || (string) ($body['code'] ?? '') !== '00' || empty($data['checkoutLink'])) {
        $message = $body['description'] ?? $res['error'] ?? 'Unknown checkout error';
        throw new RuntimeException('Nomba checkout failed: ' . $message);
    }
    return $data;
}

function normalize_checkout_transaction(array $data, string $reference): array {
    $txDetails = $data['transactionDetails'] ?? [];
    $order = $data['order'] ?? [];
    $statusCode = strtoupper((string) ($txDetails['statusCode'] ?? ''));
    $success = !empty($data['success']) || $statusCode === 'PAYMENT SUCCESSFUL';

    return [
        'status' => $success ? 'SUCCESS' : 'PENDING',
        'amount' => $order['amount'] ?? 0,
        'currency' => $order['currency'] ?? 'NGN',
        'reference' => $order['orderReference'] ?? $reference,
        'transactionId' => $txDetails['paymentReference'] ?? '',
        'paidAt' => $txDetails['transactionDate'] ?? '',
    ];
}

/**
 * Verifies a payment with Nomba. Returns normalized transaction data:
 * status, amount, currency, reference, transactionId, paidAt.
 * Throws when Nomba cannot find or verify the reference.
 */
function nomba_verify_transaction(string $reference, string $providerReference = ''): array {
    if (!nomba_is_sandbox()) {
        $token = nomba_access_token();

        // 1) Parent-account lookup. Reliable, but it reports *settlement* state:
        //    a paid bank transfer sits at PENDING_BILLING / PENDING_SETTLEMENT.
        $path = '/v1/transactions/accounts/single?orderReference=' . rawurlencode($reference);
        $res = nomba_request('GET', $path, null, $token);
        $body = $res['body'];
        $data = $body['data'] ?? null;

        if ($res['ok'] && (string) ($body['code'] ?? '') === '00' && is_array($data)
            && strtoupper((string) ($data['status'] ?? '')) === 'SUCCESS') {
            return [
                'status' => 'SUCCESS',
                'amount' => $data['amount'] ?? $data['onlineCheckoutAmount'] ?? 0,
                'currency' => $data['currency'] ?? $data['onlineCheckoutCurrency'] ?? 'NGN',
                'reference' => $data['onlineCheckoutOrderReference'] ?? $reference,
                'transactionId' => $data['id'] ?? '',
                'paidAt' => $data['timeUpdated'] ?? $data['timeCreated'] ?? '',
            ];
        }

        // 2) Checkout record. transactionDetails.status = "PAYMENT SUCCESSFUL" is
        //    the authoritative "customer has paid" signal, independent of settlement.
        $res2 = nomba_request('GET',
            '/v1/checkout/transaction?idType=ORDER_REFERENCE&id=' . rawurlencode($reference), null, $token);
        $b2 = $res2['body'];
        $d2 = $b2['data'] ?? null;

        if ($res2['ok'] && (string) ($b2['code'] ?? '') === '00' && is_array($d2)) {
            $st = strtoupper((string) ($d2['transactionDetails']['status'] ?? ''));
            $paid = ($d2['success'] ?? false) === true || $st === 'PAYMENT SUCCESSFUL';
            return [
                'status' => $paid ? 'SUCCESS' : ($st !== '' ? $st : 'PENDING'),
                'amount' => $d2['order']['amount'] ?? 0,
                'currency' => $d2['order']['currency'] ?? 'NGN',
                'reference' => $d2['order']['orderReference'] ?? $reference,
                'transactionId' => $d2['transactionDetails']['paymentReference'] ?? '',
                'paidAt' => $d2['transactionDetails']['transactionDate'] ?? '',
            ];
        }

        $message = $body['description'] ?? $res['error'] ?? 'Transaction not found';
        throw new RuntimeException('Nomba verification failed: ' . $message);
    }

    // ---- legacy production branch (unreachable) ----
    if (false) {
        return [
            'status' => strtoupper((string) ($data['status'] ?? '')),
            'amount' => $data['amount'] ?? $data['onlineCheckoutAmount'] ?? 0,
            'currency' => $data['currency'] ?? $data['onlineCheckoutCurrency'] ?? 'NGN',
            'reference' => $data['onlineCheckoutOrderReference'] ?? $reference,
            'transactionId' => $data['id'] ?? '',
            'paidAt' => $data['timeUpdated'] ?? $data['timeCreated'] ?? '',
        ];
    }

    // Sandbox. Nomba has two checkout-transaction endpoints in circulation;
    // try both the documented /sandbox path and the /v1 fallback.
    $ids = array_values(array_unique(array_filter([$reference, $providerReference])));
    $paths = [];
    foreach ($ids as $id) {
        $paths[] = '/sandbox/checkout/transaction?idType=orderReference&id=' . rawurlencode($id);
        $paths[] = '/v1/checkout/transaction?idType=ORDER_REFERENCE&id=' . rawurlencode($id);
    }

    $lastMessage = 'Transaction not found';
    foreach ($paths as $path) {
        $res = nomba_request('GET', $path, null, nomba_access_token());
        $body = $res['body'];
        $data = $body['data'] ?? null;
        if (!$res['ok'] || (string) ($body['code'] ?? '') !== '00' || !is_array($data)) {
            $lastMessage = $body['description'] ?? $res['error'] ?? $lastMessage;
            continue;
        }

        // "No Order found" responses are returned with code 00.
        if (empty($data['order'])) {
            $lastMessage = $data['message'] ?? $lastMessage;
            continue;
        }

        return normalize_checkout_transaction($data, $reference);
    }

    throw new RuntimeException('Nomba verification failed: ' . $lastMessage);
}

/**
 * Computes the signature Nomba sends in webhook headers.
 * @see https://developer.nomba.com/docs/api-basics/webhook
 */
function nomba_webhook_signature(array $event, string $timestamp): string {
    $data = $event['data'] ?? [];
    $merchant = $data['merchant'] ?? [];
    $transaction = $data['transaction'] ?? [];
    $responseCode = (string) ($transaction['responseCode'] ?? '');
    if ($responseCode === 'null') $responseCode = '';

    $hashingPayload = implode(':', [
        (string) ($event['event_type'] ?? ''),
        (string) ($event['requestId'] ?? ''),
        (string) ($merchant['userId'] ?? ''),
        (string) ($merchant['walletId'] ?? ''),
        (string) ($transaction['transactionId'] ?? ''),
        (string) ($transaction['type'] ?? ''),
        (string) ($transaction['time'] ?? ''),
        $responseCode,
        $timestamp,
    ]);

    return base64_encode(hash_hmac('sha256', $hashingPayload, NOMBA_WEBHOOK_SIGNATURE_KEY, true));
}

/**
 * Finds our order reference from either our reference or Nomba's order ID.
 */
function resolve_order_reference(string $reference): ?string {
    $stmt = db()->prepare('SELECT reference FROM orders WHERE reference = ?');
    $stmt->execute([$reference]);
    $row = $stmt->fetch();
    if ($row) return (string) $row['reference'];

    try {
        $stmt = db()->prepare('SELECT reference FROM orders WHERE payment_ref = ? LIMIT 1');
        $stmt->execute([$reference]);
        $row = $stmt->fetch();
        return $row ? (string) $row['reference'] : null;
    } catch (Throwable $e) {
        return null;
    }
}

function order_payment_ref(string $reference): string {
    try {
        $stmt = db()->prepare('SELECT payment_ref FROM orders WHERE reference = ?');
        $stmt->execute([$reference]);
        $row = $stmt->fetch();
        return $row ? (string) ($row['payment_ref'] ?? '') : '';
    } catch (Throwable $e) {
        return '';
    }
}

/**
 * Marks an order paid once the amount has been checked against the DB.
 * Returns [order_row, error_message, newly_paid].
 */
function mark_order_paid(string $reference, float $paidAmount): array {
    $orderRef = resolve_order_reference($reference);
    if (!$orderRef) return [null, 'Order not found', false];

    $stmt = db()->prepare('SELECT * FROM orders WHERE reference = ?');
    $stmt->execute([$orderRef]);
    $order = $stmt->fetch();
    if (!$order) return [null, 'Order not found', false];

    if (abs((float) $order['total'] - $paidAmount) > 0.5) {
        return [null, 'Paid amount does not match the order total', false];
    }

    $from = (string) $order['status'];
    $wasPaid = in_array($from, ['paid', 'confirmed', 'shipped', 'delivered'], true);
    db()->prepare("UPDATE orders SET status = 'paid'
        WHERE reference = ? AND status NOT IN ('paid','confirmed','shipped','delivered')")
        ->execute([$orderRef]);

    $order['status'] = 'paid';
    $newlyPaid = !$wasPaid;

    // Single source of truth: record the payment in the timeline so the admin,
    // the tracking page and the notification log all report the same story.
    if ($newlyPaid) {
        try {
            db()->prepare('INSERT INTO order_events (order_id, from_status, to_status, actor, note) VALUES (?,?,?,?,?)')
                ->execute([(int) $order['id'], $from, 'paid', 'payment', 'Nomba payment verified']);
        } catch (Throwable $e) {
            error_log('mark_order_paid event: ' . $e->getMessage());
        }
    }

    return [$order, '', $newlyPaid];
}

// ---- coupons (shared by coupons.php + orders.php) ----

function find_coupon(string $code): ?array {
    $stmt = db()->prepare('SELECT * FROM coupons WHERE UPPER(code) = UPPER(?)');
    $stmt->execute([trim($code)]);
    $c = $stmt->fetch();
    return $c ?: null;
}

/**
 * Validates a coupon against a subtotal.
 * Returns [coupon_row, discount] or [null, error_message].
 */
function validate_coupon(string $code, int $subtotal): array {
    $c = find_coupon($code);
    if (!$c) return [null, 'Invalid coupon code'];
    if (!(int) $c['active']) return [null, 'This coupon is no longer active'];
    if ($c['expires_at'] && $c['expires_at'] !== '' && $c['expires_at'] < date('Y-m-d')) {
        return [null, 'This coupon has expired'];
    }
    if ($c['usage_limit'] !== null && (int) $c['used_count'] >= (int) $c['usage_limit']) {
        return [null, 'This coupon has reached its usage limit'];
    }
    if ($subtotal < (int) $c['min_order']) {
        return [null, 'Minimum order of ₦' . number_format((int) $c['min_order']) . ' required'];
    }
    $discount = $c['type'] === 'percent'
        ? (int) round($subtotal * ((float) $c['value']) / 100)
        : (int) $c['value'];
    return [$c, max(0, min($discount, $subtotal))];
}

function coupon_row(array $r): array {
    return [
        'id' => (int) $r['id'],
        'code' => $r['code'],
        'type' => $r['type'],
        'value' => (int) $r['value'],
        'minOrder' => (int) $r['min_order'],
        'usageLimit' => $r['usage_limit'] !== null ? (int) $r['usage_limit'] : null,
        'usedCount' => (int) $r['used_count'],
        'expiresAt' => $r['expires_at'] ?: null,
        'active' => (int) $r['active'] === 1,
    ];
}

// add a column to an existing table if it is missing (mysql + sqlite)
function ensure_column(string $table, string $col, string $ddl): void {
    if (is_sqlite()) {
        $names = array_column(
            db()->query("PRAGMA table_info($table)")->fetchAll(), 'name'
        );
        if (!in_array($col, $names, true)) {
            db()->exec("ALTER TABLE $table ADD COLUMN $col $ddl");
        }
    } else {
        $stmt = db()->prepare(
            'SELECT COUNT(*) c FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $stmt->execute([DB_NAME, $table, $col]);
        if (!(int) $stmt->fetch()['c']) {
            db()->exec("ALTER TABLE $table ADD COLUMN $col $ddl");
        }
    }
}


// ============================================================
//  Reconciliation (shared by reconcile.php and the lazy trigger)
// ============================================================

/**
 * Sweeps recent pending orders and marks the ones Nomba confirms as paid.
 * Cheap when nothing is pending; safe to call repeatedly.
 */
function reconcile_pending_orders(int $days = 14, bool $dry = false): array {
    $days = max(1, min(90, $days));
    $report = ['checked' => 0, 'paid' => 0, 'still_pending' => 0, 'errors' => 0, 'dry' => $dry];

    try {
        $stmt = db()->prepare("SELECT reference, total FROM orders
            WHERE status = 'pending' AND created_at >= (NOW() - INTERVAL " . $days . " DAY)
            ORDER BY id ASC LIMIT 50");
        $stmt->execute();
    } catch (Throwable $e) {
        $report['errors']++;
        return $report;
    }

    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $o) {
        $report['checked']++;
        try {
            $tx = nomba_verify_transaction($o['reference']);
            $status = strtoupper((string) ($tx['status'] ?? ''));

            if ($status === 'SUCCESS' && (int) round((float) $tx['amount']) === (int) $o['total']) {
                $report['paid']++;
                if (!$dry) {
                    [$order, $err, $newly] = mark_order_paid($o['reference'], (float) $tx['amount']);
                    if ($order && $newly) queue_order_email($order, 'paid');
                    if (!$order) {
                        $report['errors']++;
                        error_log('reconcile ' . $o['reference'] . ': ' . $err);
                    }
                }
                continue;
            }
            $report['still_pending']++;
        } catch (Throwable $e) {
            $msg = $e->getMessage();
            if (stripos($msg, 'not found') !== false) {
                $report['still_pending']++;
            } else {
                $report['errors']++;
                error_log('reconcile ' . $o['reference'] . ': ' . $msg);
            }
        }
    }

    error_log('Nomba reconcile: ' . json_encode($report));
    return $report;
}

/**
 * Cron-free safety net: at most once an hour, any storefront request schedules
 * a reconcile run AFTER the response has been flushed. No user-visible latency.
 */
/**
 * Cancels orders that were created but never paid. Runs after reconciliation, so a
 * genuine payment is marked paid first. Silent: no email, because the customer
 * abandoned checkout and was never charged.
 */
/**
 * Cancels a checkout order on Nomba's side. Best effort: the local order is
 * cancelled either way, but this keeps the Nomba dashboard clean too.
 * Only works on unpaid orders — Nomba rejects it for completed ones.
 */
function nomba_cancel_checkout(string $orderReference): bool {
    if (!nomba_configured() || $orderReference === '') return false;
    try {
        $res = nomba_request('POST', '/v1/checkout/order/cancel',
            ['orderReference' => $orderReference], nomba_access_token());
        $b = $res['body'];
        return $res['ok'] && (string) ($b['code'] ?? '') === '00'
            && (($b['data']['success'] ?? false) === true);
    } catch (Throwable $e) {
        error_log('nomba_cancel_checkout: ' . $e->getMessage());
        return false;
    }
}

/**
 * Cancels orders that were created but never paid. Runs after reconciliation, so a
 * genuine payment is marked paid first. Silent: no email, because the customer
 * abandoned checkout and was never charged. For Nomba orders it also cancels the
 * checkout on Nomba so both dashboards agree.
 */
function expire_stale_pending(int $hours = 48): int {
    $resolved = 0;
    try {
        $q = db()->prepare("SELECT id, reference, channel, payment_ref FROM orders
            WHERE status = 'pending' AND created_at < (NOW() - INTERVAL ? HOUR)");
        $q->execute([$hours]);
        $candidates = $q->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        error_log('expire_stale_pending: ' . $e->getMessage());
        return 0;
    }

    foreach ($candidates as $o) {
        $ref = (string) $o['reference'];

        // Verify before we close anything: if the money did arrive, mark it paid instead.
        $paidNow = false;
        try {
            $tx = nomba_verify_transaction($ref);
            if (strtoupper((string) ($tx['status'] ?? '')) === 'SUCCESS') {
                [$order, $err, $newly] = mark_order_paid($ref, (float) $tx['amount']);
                if ($order && $newly) queue_order_email($order, 'paid');
                $paidNow = true;
            }
        } catch (Throwable $e) {
            // Nomba unreachable is not proof of non-payment: leave it pending, try next hour.
            if (stripos($e->getMessage(), 'not found') === false) {
                error_log('expire skip ' . $ref . ': ' . $e->getMessage());
                continue;
            }
        }

        if ($paidNow) { $resolved++; continue; }

        $u = db()->prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'");
        $u->execute([$o['id']]);
        if ($u->rowCount() === 0) continue;
        $resolved++;

        // keep Nomba's dashboard in step too
        if (($o['channel'] ?? '') === 'nomba') {
            $providerRef = trim((string) ($o['payment_ref'] ?? ''));
            if ($providerRef === '') $providerRef = $ref;
            nomba_cancel_checkout($providerRef);
        }

        try {
            db()->prepare('INSERT INTO order_events (order_id, from_status, to_status, actor, note)
                           VALUES (?,?,?,?,?)')
                ->execute([(int) $o['id'], 'pending', 'cancelled', 'system',
                    'Expired after 48h: Nomba confirmed no payment']);
        } catch (Throwable $e) { /* timeline optional */ }
    }

    return $resolved;
}

function maybe_queue_reconcile(): void {
    $file = __DIR__ . '/data/reconcile_state.json';
    $now = time();
    $last = 0;
    if (is_file($file)) {
        $j = json_decode((string) @file_get_contents($file), true);
        $last = (int) ($j['last'] ?? 0);
    }
    if ($now - $last < 3600) return;

    @file_put_contents($file, json_encode(['last' => $now]));

    // Payments: only worth a Nomba call when something recent is pending.
    try {
        $recent = (int) db()->query(
            "SELECT COUNT(*) c FROM orders WHERE status = 'pending' AND created_at >= (NOW() - INTERVAL 2 DAY)"
        )->fetch()['c'];
        if ($recent > 0) {
            $t0 = microtime(true);
            $report = reconcile_pending_orders(14, false);
            error_log('lazy reconcile ' . round((microtime(true) - $t0) * 1000) . 'ms ' . json_encode($report));
        }
    } catch (Throwable $e) {
        error_log('lazy reconcile: ' . $e->getMessage());
    }

    // abandoned-cart reminders ride the same hourly trigger
    if (is_file(__DIR__ . '/lib/cart_sweep.php')) {
        require_once __DIR__ . '/lib/cart_sweep.php';
        try {
            cart_sweep(1, 24, false);
        } catch (Throwable $e) {
            error_log('lazy cart sweep: ' . $e->getMessage());
        }
    }

    // last: clear out checkout attempts that were never paid
    $expired = expire_stale_pending(48);
    if ($expired > 0) {
        error_log('expired stale pending orders: ' . $expired);
    }
}
