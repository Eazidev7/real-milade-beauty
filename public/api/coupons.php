<?php
require __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ---- public: validate a coupon for a subtotal ----
// POST /coupons.php?action=validate  {code, subtotal}
if ($method === 'POST' && $action === 'validate') {
    $b = body();
    $subtotal = max(0, (int) ($b['subtotal'] ?? 0));
    [$coupon, $result] = validate_coupon($b['code'] ?? '', $subtotal);
    if (!$coupon) json_out(['valid' => false, 'error' => $result], 400);
    json_out([
        'valid' => true,
        'code' => strtoupper($coupon['code']),
        'type' => $coupon['type'],
        'value' => (int) $coupon['value'],
        'discount' => $result,
        'total' => $subtotal - $result,
    ]);
}

// ---- everything below is admin only ----
require_admin();

switch ($method) {
    case 'GET':
        $rows = db()->query('SELECT * FROM coupons ORDER BY id DESC')->fetchAll();
        json_out(array_map('coupon_row', $rows));

    case 'POST':
        $b = body();
        $code = strtoupper(preg_replace('/[^A-Za-z0-9_-]/', '', $b['code'] ?? ''));
        $type = ($b['type'] ?? '') === 'fixed' ? 'fixed' : 'percent';
        $value = (int) ($b['value'] ?? 0);
        if ($code === '' || $value <= 0) {
            json_out(['error' => 'Code and a positive value are required'], 400);
        }
        if ($type === 'percent' && $value > 100) {
            json_out(['error' => 'Percent coupons cannot exceed 100'], 400);
        }
        $exists = db()->prepare('SELECT 1 FROM coupons WHERE UPPER(code) = ?');
        $exists->execute([$code]);
        if ($exists->fetch()) json_out(['error' => 'That code already exists'], 409);
        db()->prepare('INSERT INTO coupons
            (code, type, value, min_order, usage_limit, expires_at, active)
            VALUES (?,?,?,?,?,?,?)')
            ->execute([
                $code, $type, $value,
                (int) ($b['minOrder'] ?? 0),
                ($b['usageLimit'] ?? null) !== null && $b['usageLimit'] !== ''
                    ? (int) $b['usageLimit'] : null,
                $b['expiresAt'] ?? null,
                !empty($b['active']) ? 1 : 0,
            ]);
        $row = db()->prepare('SELECT * FROM coupons WHERE code = ?');
        $row->execute([$code]);
        json_out(coupon_row($row->fetch()), 201);

    case 'PUT':
        $b = body();
        $id = (int) ($_GET['id'] ?? $b['id'] ?? 0);
        $cur = db()->prepare('SELECT * FROM coupons WHERE id = ?');
        $cur->execute([$id]);
        $row = $cur->fetch();
        if (!$row) json_out(['error' => 'Not found'], 404);
        $type = ($b['type'] ?? $row['type']) === 'fixed' ? 'fixed' : 'percent';
        $value = isset($b['value']) ? (int) $b['value'] : (int) $row['value'];
        if ($type === 'percent' && $value > 100) {
            json_out(['error' => 'Percent coupons cannot exceed 100'], 400);
        }
        db()->prepare('UPDATE coupons SET
            type=?, value=?, min_order=?, usage_limit=?, expires_at=?, active=?
            WHERE id=?')
            ->execute([
                $type, $value,
                isset($b['minOrder']) ? (int) $b['minOrder'] : $row['min_order'],
                array_key_exists('usageLimit', $b)
                    ? ($b['usageLimit'] === null || $b['usageLimit'] === '' ? null : (int) $b['usageLimit'])
                    : $row['usage_limit'],
                array_key_exists('expiresAt', $b) ? ($b['expiresAt'] ?: null) : $row['expires_at'],
                isset($b['active']) ? ($b['active'] ? 1 : 0) : $row['active'],
                $id,
            ]);
        $cur->execute([$id]);
        json_out(coupon_row($cur->fetch()));

    case 'DELETE':
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) json_out(['error' => 'id required'], 400);
        db()->prepare('DELETE FROM coupons WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
