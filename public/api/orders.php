<?php
require __DIR__ . '/config.php';
require __DIR__ . '/lib/order_status.php';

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
        // housekeeping also runs when the shop owner opens the orders list,
        // so pending orders resolve even during quiet weeks with no traffic
        maybe_queue_reconcile();
        $status = $_GET['status'] ?? '';
        if ($status !== '') {
            $stmt = db()->prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT 500');
            $stmt->execute([$status]);
        } else {
            $stmt = db()->query('SELECT * FROM orders ORDER BY id DESC LIMIT 500');
        }
        json_out(array_map('order_row', $stmt->fetchAll()));

    case 'POST':
        // public — records an order before checkout (WhatsApp or Nomba)
        $b = body();
        $items = $b['items'] ?? [];
        if (!is_array($items) || count($items) === 0) {
            json_out(['error' => 'items required'], 400);
        }
        $channel = in_array($b['channel'] ?? '', ['whatsapp', 'nomba', 'pod'], true)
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
        $couponId = 0;
        $discount = 0;
        $code = trim($b['coupon'] ?? '');
        if ($code !== '') {
            [$coupon, $result] = validate_coupon($code, $subtotal);
            if (!$coupon) json_out(['error' => $result], 400);
            $couponCode = strtoupper($coupon['code']);
            $couponId = (int) $coupon['id'];
            $discount = $result;
            db()->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?')
                ->execute([$couponId]);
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
                // pay-on-delivery orders are confirmed immediately; nothing is owed to a
                // payment provider, the courier collects on arrival.
                $channel === 'pod' ? 'processing' : 'pending',
            ]);

        // A newer order from the same contact supersedes unfinished attempts.
        // Retry ghosts were making the admin look worse than reality.
        try {
            $newId = (int) db()->lastInsertId();
            if ($newId > 0) {
                db()->prepare("UPDATE orders SET status = 'cancelled'
                    WHERE status = 'pending' AND id <> ?
                      AND (phone = ? OR (email <> '' AND LOWER(email) = LOWER(?)))")
                    ->execute([$newId, $phone, $email]);
            }
        } catch (Throwable $e) { /* housekeeping only, never block the order */ }

        // decrement tracked stock levels
        $upd = db()->prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE slug = ?');
        foreach ($stockUpdates as [$slug, $qty]) $upd->execute([$qty, $slug]);

        // Nomba — create a hosted checkout link for this order. If it fails,
        // roll back the order so the customer is not left with a stuck cart.
        $paymentData = null;
        if ($channel === 'nomba') {
            try {
                $callbackUrl = site_url() . '/payment/complete/?ref=' . rawurlencode($reference);
                $paymentData = nomba_create_checkout($reference, $total, $email, $callbackUrl, [
                    'orderReference' => $reference,
                    'customerName' => substr(trim($b['name'] ?? ''), 0, 120),
                ]);
                // Keep Nomba's order ID so callback/webhook lookups still work
                // if Nomba sends its own reference instead of ours.
                try {
                    db()->prepare('UPDATE orders SET payment_ref = ? WHERE reference = ?')
                        ->execute([$paymentData['orderReference'] ?? '', $reference]);
                } catch (Throwable $e) { /* older DB — install.php adds the column */ }
            } catch (Throwable $e) {
                db()->prepare("UPDATE orders SET status = 'cancelled' WHERE reference = ?")
                    ->execute([$reference]);
                $restore = db()->prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE slug = ?');
                foreach ($stockUpdates as [$slug, $qty]) $restore->execute([$qty, $slug]);
                if ($couponId > 0) {
                    db()->prepare('UPDATE coupons SET used_count = CASE WHEN used_count > 0 THEN used_count - 1 ELSE 0 END WHERE id = ?')
                        ->execute([$couponId]);
                }
                json_out(['error' => $e->getMessage()], 502);
            }
        }

        // Email the customer their order details (queued after the response)
        // and notify the store owner. Safe to fail — the order is in the admin.
        $emailOrder = [
            'reference' => $reference,
            'customer_name' => substr(trim($b['name'] ?? ''), 0, 120),
            'email' => $email,
            'phone' => $phone,
            'address' => $address,
            'state' => $state,
            'items' => $orderItems,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'coupon' => $couponCode,
            'delivery_fee' => $deliveryFee,
            'total' => $total,
            'status' => 'pending',
            'channel' => $channel,
        ];
        $checkoutLink = $paymentData['checkoutLink'] ?? '';
        queue_order_email($emailOrder, 'received', $checkoutLink);
        queue_admin_order_email($emailOrder, $checkoutLink);

        // a completed checkout recovers any abandoned cart from this email
        if ($email !== '') {
            try {
                db()->prepare("UPDATE carts SET status = 'recovered', recovered_order_ref = ?
                               WHERE LOWER(email) = LOWER(?) AND status IN ('active','abandoned')")
                    ->execute([$reference, $email]);
            } catch (Throwable $e) { /* carts table absent on older installs */ }
        }

        $response = [
            'reference' => $reference,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'coupon' => $couponCode,
            'deliveryFee' => $deliveryFee,
            'total' => $total,
        ];
        if ($paymentData !== null) {
            $response['checkoutLink'] = $paymentData['checkoutLink'];
        }
        json_out($response, 201);

    case 'PATCH':
        require_admin();
        $b = body();
        $id = (int) ($_GET['id'] ?? $b['id'] ?? 0);
        $status = (string) ($b['status'] ?? '');
        if ($id <= 0) {
            json_out(['error' => 'Valid id and status required'], 400);
        }
        // One write path: validates, records the timeline entry, queues the email.
        [$order, $err] = apply_order_status($id, $status, 'admin', (string) ($b['note'] ?? ''), $b);
        if (!$order) {
            json_out(['error' => $err], 400);
        }
        json_out(['ok' => true, 'status' => $order['status']]);

    case 'DELETE':
        require_admin();
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) json_out(['error' => 'id required'], 400);
        db()->prepare('DELETE FROM orders WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
