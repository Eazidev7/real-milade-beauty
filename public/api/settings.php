<?php
require __DIR__ . '/config.php';

// keys the public storefront is allowed to read/write shapes of
$PUBLIC_KEYS = ['offer', 'hero_slides', 'categories', 'contact', 'delivery'];

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $out = [];
        $rows = db()->query('SELECT setting_key, setting_value FROM settings')->fetchAll();
        foreach ($rows as $r) {
            if (!in_array($r['setting_key'], $PUBLIC_KEYS, true)) continue;
            $out[$r['setting_key']] = json_decode($r['setting_value'], true);
        }
        $out["payments"] = ["nomba" => nomba_configured()];
        json_out($out);

    case 'PUT':
        require_admin();
        $b = body();
        $upsert = is_sqlite()
            ? 'INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)'
            : 'REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)';
        $stmt = db()->prepare($upsert);
        $saved = [];
        foreach ($PUBLIC_KEYS as $key) {
            if (!array_key_exists($key, $b)) continue;
            $stmt->execute([$key, json_encode($b[$key])]);
            $saved[] = $key;
        }
        json_out(['ok' => true, 'saved' => $saved]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
