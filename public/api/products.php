<?php
require __DIR__ . '/config.php';
maybe_queue_reconcile();   // cron-free payment reconciliation (throttled to 1/hour)

function product_row(array $r): array {
    return [
        'id' => $r['slug'],
        'name' => $r['name'],
        'description' => $r['description'] ?? '',
        'price' => (int) $r['price'],
        'oldPrice' => $r['old_price'] !== null ? (int) $r['old_price'] : null,
        'saveLabel' => $r['save_label'] ?? '',
        'rating' => (float) $r['rating'],
        'reviews' => (int) $r['reviews'],
        'image' => $r['image'] ?? '',
        'badge' => $r['badge'] ?? '',
        'category' => $r['category'] ?? '',
        'active' => (int) $r['active'] === 1,
        'outOfStock' => (int) ($r['out_of_stock'] ?? 0) === 1
            || (int) ($r['stock_qty'] ?? -1) === 0,
        'stockQty' => (int) ($r['stock_qty'] ?? -1),
        'costPrice' => (int) ($r['cost_price'] ?? 0),
        'colors' => json_decode($r['colors'] ?? '', true) ?: [],
    ];
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $all = is_admin() && !empty($_GET['all']);
        $sql = 'SELECT * FROM products' . ($all ? '' : ' WHERE active = 1')
             . ' ORDER BY sort_order, id';
        $rows = db()->query($sql)->fetchAll();
        json_out(array_map('product_row', $rows));

    case 'POST':
        require_admin();
        $b = body();
        $name = trim($b['name'] ?? '');
        $price = (int) ($b['price'] ?? 0);
        if ($name === '' || $price <= 0) {
            json_out(['error' => 'Name and a positive price are required'], 400);
        }
        $slug = slugify($b['slug'] ?? $name);
        // keep slug unique
        $exists = db()->prepare('SELECT 1 FROM products WHERE slug = ?');
        $base = $slug; $i = 2;
        while (true) {
            $exists->execute([$slug]);
            if (!$exists->fetch()) break;
            $slug = $base . '-' . $i++;
        }
        $max = (int) db()->query('SELECT COALESCE(MAX(sort_order),0) m FROM products')->fetch()['m'];
        $colors = is_array($b['colors'] ?? null) ? json_encode($b['colors']) : '[]';
        db()->prepare('INSERT INTO products
            (slug, name, description, price, old_price, save_label, rating, reviews, image, badge, category, sort_order, active, stock_qty, cost_price, colors)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([
                $slug, $name, $b['description'] ?? '', $price,
                isset($b['oldPrice']) && $b['oldPrice'] !== null && $b['oldPrice'] !== ''
                    ? (int) $b['oldPrice'] : null,
                $b['saveLabel'] ?? '', (float) ($b['rating'] ?? 0),
                (int) ($b['reviews'] ?? 0), $b['image'] ?? '',
                $b['badge'] ?? '', $b['category'] ?? '',
                $max + 1, !empty($b['active']) ? 1 : 0,
                isset($b['stockQty']) ? (int) $b['stockQty'] : -1,
                (int) ($b['costPrice'] ?? 0),
                $colors,
            ]);
        $row = db()->prepare('SELECT * FROM products WHERE slug = ?');
        $row->execute([$slug]);
        json_out(product_row($row->fetch()), 201);

    case 'PUT':
        require_admin();
        $b = body();
        $slug = $_GET['id'] ?? $b['id'] ?? '';
        if ($slug === '') json_out(['error' => 'id required'], 400);
        $cur = db()->prepare('SELECT * FROM products WHERE slug = ?');
        $cur->execute([$slug]);
        $row = $cur->fetch();
        if (!$row) json_out(['error' => 'Not found'], 404);
        db()->prepare('UPDATE products SET
            name=?, description=?, price=?, old_price=?, save_label=?, rating=?,
            reviews=?, image=?, badge=?, category=?, sort_order=?, active=?, out_of_stock=?,
            stock_qty=?, cost_price=?, colors=?
            WHERE slug=?')
            ->execute([
                $b['name'] ?? $row['name'],
                $b['description'] ?? $row['description'],
                isset($b['price']) ? (int) $b['price'] : (int) $row['price'],
                array_key_exists('oldPrice', $b)
                    ? ($b['oldPrice'] === null || $b['oldPrice'] === '' ? null : (int) $b['oldPrice'])
                    : $row['old_price'],
                $b['saveLabel'] ?? $row['save_label'],
                isset($b['rating']) ? (float) $b['rating'] : $row['rating'],
                isset($b['reviews']) ? (int) $b['reviews'] : $row['reviews'],
                $b['image'] ?? $row['image'],
                $b['badge'] ?? $row['badge'],
                $b['category'] ?? $row['category'],
                isset($b['sortOrder']) ? (int) $b['sortOrder'] : $row['sort_order'],
                isset($b['active']) ? ($b['active'] ? 1 : 0) : $row['active'],
                isset($b['outOfStock']) ? ($b['outOfStock'] ? 1 : 0) : ($row['out_of_stock'] ?? 0),
                isset($b['stockQty']) ? (int) $b['stockQty'] : (int) ($row['stock_qty'] ?? -1),
                isset($b['costPrice']) ? (int) $b['costPrice'] : (int) ($row['cost_price'] ?? 0),
                array_key_exists('colors', $b)
                    ? json_encode($b['colors'] ?? [])
                    : ($row['colors'] ?? '[]'),
                $slug,
            ]);
        $cur->execute([$slug]);
        json_out(product_row($cur->fetch()));

    case 'DELETE':
        require_admin();
        $slug = $_GET['id'] ?? '';
        if ($slug === '') json_out(['error' => 'id required'], 400);
        db()->prepare('DELETE FROM products WHERE slug = ?')->execute([$slug]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
