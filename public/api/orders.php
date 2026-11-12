<?php
require __DIR__ . '/config.php';

function order_row(array $r): array {
    return [
        'id' => (int) $r['id'],
        'reference' => $r['reference'],
        'customerName' => $r['customer_name'],
        'email' => $r['email'],
        'phone' => $r['phone'],
        'items' => json_decode($r['items'], true) ?: [],
        'total' => (int) $r['total'],
        'channel' => $r['channel'],
        'status' => $r['status'],
        'deliveryFee' => (int) ($r['delivery_fee'] ?? 0),
        'address' => $r['address'] ?? '',
        'state' => $r['state'] ?? '',
        'coupon' => $r['coupon'] ?? '',
        'discount' => (int) ($r['discount'] ?? 0),
        'subtotal' => (int) ($r['subtotal'] ?? 0),
        'createdAt' => $r['created_at'],
    ];
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        require_admin();
        $status = $_GET['status'] ?? '';
        if ($status !== '') {
            $stmt = db()->prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT 500');
            $stmt->execute([$status]);
        } else {
            $stmt = db()->query('SELECT * FROM orders ORDER BY id DESC LIMIT 500');
        }
        json_out(array_map('order_row', $stmt->fetchAll()));

    case 'POST':
        // public — records an order before checkout (whatsapp or paystack)
        $b = body();
        $items = $b['items'] ?? [];
        if (!is_array($items) || count($items) === 0) {
            json_out(['error' => 'items required'], 400);
        }
        $channel = in_array($b['channel'] ?? '', ['whatsapp', 'paystack'], true)
            ? $b['channel'] : 'whatsapp';
        $email = substr(trim($b['email'] ?? ''), 0, 160);
        $phone = substr(trim($b['phone'] ?? ''), 0, 40);
        $address = substr(trim($b['address'] ?? ''), 0, 300);
        $state = substr(trim($b['state'] ?? ''), 0, 80);
        if ($phone === '' || $address === '') {
            json_out(['error' => 'Phone number and delivery address are required'], 400);
        }

        // compute the total server-side — never trust client prices
        $lookup = db()->prepare(
            'SELECT slug, name, price, active, stock_qty, cost_price, colors, out_of_stock
             FROM products WHERE slug = ?'
        );
        $orderItems = [];
        $total = 0;
        $stockUpdates = [];
        foreach ($items as $it) {
            $id = $it['id'] ?? '';
            $qty = max(1, min(99, (int) ($it['qty'] ?? 0)));
            $lookup->execute([$id]);
            $p = $lookup->fetch();
            if (!$p || !(int) $p['active']) {
                json_out(['error' => "Unknown product: $id"], 400);
            }
            $stockQty = (int) ($p['stock_qty'] ?? -1);
            if ((int) ($p['out_of_stock'] ?? 0) === 1 || $stockQty === 0) {
                json_out(['error' => "{$p['name']} is out of stock"], 400);
            }
            if ($stockQty > 0 && $qty > $stockQty) {
                json_out(['error' => "Only $stockQty left of {$p['name']}"], 400);
            }
            // optional color — must be one of the product's defined swatches
            $color = trim($it['color'] ?? '');
            $defined = json_decode($p['colors'] ?? '', true) ?: [];
            if ($color !== '' && $defined) {
                $names = array_map(fn($c) => strtolower($c['name'] ?? ''), $defined);
                if (!in_array(strtolower($color), $names, true)) $color = '';
            }
            $orderItems[] = [
                'id' => $p['slug'],
                'name' => $p['name'],
                'qty' => $qty,
                'price' => (int) $p['price'],
                'cost' => (int) ($p['cost_price'] ?? 0),
                'color' => $color,
            ];
            if ($stockQty > 0) $stockUpdates[] = [$p['slug'], $qty];
            $total += $qty * (int) $p['price'];
        }
        $subtotal = $total;

        // coupon — validated + computed server-side
        $couponCode = '';
        $discount = 0;
        $code = trim($b['coupon'] ?? '');
        if ($code !== '') {
            [$coupon, $result] = validate_coupon($code, $subtotal);
            if (!$coupon) json_out(['error' => $result], 400);
            $couponCode = strtoupper($coupon['code']);
            $discount = $result;
            db()->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?')
                ->execute([$coupon['id']]);
        }

        // delivery fee — server-side from settings
        $deliveryFee = 0;
        $s = db()->query("SELECT setting_value FROM settings WHERE setting_key = 'delivery'")->fetch();
        if ($s) {
            $d = json_decode($s['setting_value'], true);
            $deliveryFee = max(0, (int) ($d['fee'] ?? 0));
        }
        $total = max(0, $subtotal - $discount) + $deliveryFee;

        $reference = 'rmb-' . date('Ymd') . '-' . substr(bin2hex(random_bytes(4)), 0, 8);
        db()->prepare('INSERT INTO orders
            (reference, customer_name, email, phone, address, state, items, subtotal, discount, coupon, delivery_fee, total, channel, status)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute([
                $reference,
                substr(trim($b['name'] ?? ''), 0, 120),
                $email,
                $phone,
                $address,
                $state,
                json_encode($orderItems),
                $subtotal,
                $discount,
                $couponCode,
                $deliveryFee,
                $total,
                $channel,
                'pending',
            ]);

        // decrement tracked stock levels
        $upd = db()->prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE slug = ?');
        foreach ($stockUpdates as [$slug, $qty]) $upd->execute([$qty, $slug]);

        // notify the store owner (best effort)
        if (ADMIN_EMAIL !== '') {
            $lines = [];
            foreach ($orderItems as $i) $lines[] = "{$i['qty']}x {$i['name']} (₦" . number_format($i['price']) . ')';
            @mail(
                ADMIN_EMAIL,
                "New order $reference — ₦" . number_format($total),
                "New {$channel} order received.\n\n" . implode("\n", $lines)
                    . "\n\nTotal: ₦" . number_format($total)
                    . "\nCustomer: {$b['name']} — $email — $phone"
                    . "\nDeliver to: $address, $state"
                    . "\n\nView it in the admin panel: /admin",
                "From: store@" . ($_SERVER['HTTP_HOST'] ?? 'localhost')
            );
        }

        json_out([
            'reference' => $reference,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'coupon' => $couponCode,
            'deliveryFee' => $deliveryFee,
            'total' => $total,
        ], 201);

    case 'PATCH':
        require_admin();
        $b = body();
        $id = (int) ($_GET['id'] ?? $b['id'] ?? 0);
        $status = $b['status'] ?? '';
        $allowed = ['pending', 'paid', 'confirmed', 'shipped', 'delivered', 'cancelled'];
        if ($id <= 0 || !in_array($status, $allowed, true)) {
            json_out(['error' => 'Valid id and status required'], 400);
        }
        db()->prepare('UPDATE orders SET status = ? WHERE id = ?')->execute([$status, $id]);
        json_out(['ok' => true]);

    case 'DELETE':
        require_admin();
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) json_out(['error' => 'id required'], 400);
        db()->prepare('DELETE FROM orders WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
