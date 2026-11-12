<?php
// ============================================================
//  Real Milade Beauty — API configuration
//  >>> EDIT THESE VALUES FOR PRODUCTION (cPanel) <<<
// ============================================================

// --- MySQL (cPanel → "MySQL Databases") ---------------------
//     Leave DB_NAME empty during development to use a local
//     SQLite file (api/data/app.sqlite) instead.
define('DB_HOST', 'localhost');
define('DB_NAME', '');            // e.g. 'cpaneluser_rmb'
define('DB_USER', '');            // e.g. 'cpaneluser_rmb'
define('DB_PASS', '');

// --- Paystack secret key ------------------------------------
//     Dashboard → Settings → API Keys & Webhooks
define('PAYSTACK_SECRET_KEY', '');

// --- Order notification email -------------------------------
//     New orders are mailed here (best effort — shared hosting
//     mail can be unreliable; orders are always in the admin).
define('ADMIN_EMAIL', '');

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
