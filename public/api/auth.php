<?php
require __DIR__ . '/config.php';

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'login':
        $b = body();
        $pw = $b['password'] ?? '';
        $hash = admin_password_hash();
        if ($hash === null) {
            json_out(['error' => 'API not installed. Visit /api/install.php first.'], 503);
        }
        // basic throttle
        $_SESSION['rmb_attempts'] = ($_SESSION['rmb_attempts'] ?? 0);
        if ($_SESSION['rmb_attempts'] >= 10) {
            json_out(['error' => 'Too many attempts. Try again later.'], 429);
        }
        if (!password_verify($pw, $hash)) {
            $_SESSION['rmb_attempts']++;
            usleep(400000);
            json_out(['error' => 'Wrong password'], 401);
        }
        session_regenerate_id(true);
        $_SESSION['rmb_admin'] = true;
        unset($_SESSION['rmb_attempts']);
        json_out(['ok' => true]);

    case 'logout':
        $_SESSION = [];
        session_destroy();
        json_out(['ok' => true]);

    case 'check':
        json_out(['authed' => is_admin()]);

    case 'password':
        require_admin();
        $b = body();
        if (!password_verify($b['current'] ?? '', admin_password_hash() ?? '')) {
            json_out(['error' => 'Current password is wrong'], 400);
        }
        $new = $b['new'] ?? '';
        if (strlen($new) < 8) {
            json_out(['error' => 'New password must be at least 8 characters'], 400);
        }
        $hash = password_hash($new, PASSWORD_DEFAULT);
        if (is_sqlite()) {
            db()->prepare('INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)')
                ->execute(['admin_password_hash', $hash]);
        } else {
            db()->prepare('REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)')
                ->execute(['admin_password_hash', $hash]);
        }
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Unknown action'], 404);
}
