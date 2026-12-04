<?php
// Run once: creates tables and seeds default data.
// Safe to re-run — existing data is never overwritten.
// Locks after a successful install; admins can force re-run for migrations.
require __DIR__ . '/config.php';

$locked = false;
try {
    $r = db()->query(
        "SELECT setting_value FROM settings WHERE setting_key = 'install_lock'"
    )->fetch();
    $locked = $r && $r['setting_value'] === '1';
} catch (Throwable $e) { /* table may not exist yet */ }

if ($locked && !is_admin()) {
    json_out(['error' => 'Already installed. Delete this file or sign in to /admin to re-run.'], 403);
}

$autoId = is_sqlite()
    ? 'INTEGER PRIMARY KEY AUTOINCREMENT'
    : 'INT AUTO_INCREMENT PRIMARY KEY';
$textPk = is_sqlite() ? 'TEXT PRIMARY KEY' : 'VARCHAR(100) PRIMARY KEY';
$createdAt = 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP';

db()->exec("CREATE TABLE IF NOT EXISTS settings (
    setting_key $textPk,
    setting_value TEXT NOT NULL
)");

db()->exec("CREATE TABLE IF NOT EXISTS products (
    id $autoId,
    slug VARCHAR(120) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    price INT NOT NULL DEFAULT 0,
    old_price INT DEFAULT NULL,
    save_label VARCHAR(60) DEFAULT '',
    rating DECIMAL(2,1) DEFAULT 0,
    reviews INT DEFAULT 0,
    image VARCHAR(300) DEFAULT '',
    badge VARCHAR(60) DEFAULT '',
    category VARCHAR(80) DEFAULT '',
    sort_order INT DEFAULT 0,
    active INT DEFAULT 1,
    created_at $createdAt
)");

db()->exec("CREATE TABLE IF NOT EXISTS orders (
    id $autoId,
    reference VARCHAR(60) UNIQUE NOT NULL,
    customer_name VARCHAR(120) DEFAULT '',
    email VARCHAR(160) DEFAULT '',
    phone VARCHAR(40) DEFAULT '',
    items TEXT NOT NULL,
    total INT NOT NULL DEFAULT 0,
    channel VARCHAR(20) DEFAULT 'whatsapp',
    status VARCHAR(20) DEFAULT 'pending',
    created_at $createdAt
)");

// upgrades for existing installs
ensure_column('orders', 'coupon', "VARCHAR(40) DEFAULT ''");
ensure_column('orders', 'discount', 'INT DEFAULT 0');
ensure_column('orders', 'subtotal', 'INT DEFAULT 0');
ensure_column('orders', 'delivery_fee', 'INT DEFAULT 0');
ensure_column('orders', 'address', "VARCHAR(300) DEFAULT ''");
ensure_column('orders', 'state', "VARCHAR(80) DEFAULT ''");
ensure_column('orders', 'payment_ref', "VARCHAR(80) DEFAULT ''");
ensure_column('products', 'out_of_stock', 'INT DEFAULT 0');
ensure_column('products', 'stock_qty', 'INT DEFAULT -1');
ensure_column('products', 'cost_price', 'INT DEFAULT 0');
ensure_column('products', 'colors', "TEXT DEFAULT ''");

db()->exec("CREATE TABLE IF NOT EXISTS coupons (
    id $autoId,
    code VARCHAR(40) UNIQUE NOT NULL,
    type VARCHAR(10) NOT NULL DEFAULT 'percent',
    value INT NOT NULL DEFAULT 0,
    min_order INT DEFAULT 0,
    usage_limit INT DEFAULT NULL,
    used_count INT DEFAULT 0,
    expires_at VARCHAR(20) DEFAULT NULL,
    active INT DEFAULT 1,
    created_at $createdAt
)");

// ---- seed coupon (matches the offer banner) ----
$cCount = (int) db()->query('SELECT COUNT(*) c FROM coupons')->fetch()['c'];
if ($cCount === 0) {
    db()->prepare('INSERT INTO coupons (code, type, value, min_order, usage_limit, expires_at, active)
        VALUES (?,?,?,?,?,?,?)')
        ->execute(['FIRST10', 'percent', 10, 0, null, null, 1]);
}

// ---- seed products ----
$count = (int) db()->query('SELECT COUNT(*) c FROM products')->fetch()['c'];
if ($count === 0) {
    $seed = [
        ['princess-acne-cream', 'Princess Acne Cream', 'Solution to acne and pimples (chest, back, face)', 10000, null, '', 4.8, 124, '/images/product-acne-cream.jpg', 'Bestseller', 'Acne Care', 1],
        ['face-body-lotion-spf', 'Face & Body Lotion with SPF', 'Brighten, protect and deeply nourish your skin', 12000, null, '', 4.9, 210, '/images/product-lotion-spf.jpg', 'With SPF', 'With SPF', 2],
        ['glow-combo-bundle', 'Glow Combo Bundle', 'Acne cream + Face & Body Lotion (Save More)', 20000, 22000, 'Save 9%', 4.9, 86, '/images/product-glow-combo.jpg', 'Bundle Deal', 'Bundles & Sets', 3],
        ['complete-skin-care-set', 'Complete Skin Care Set', 'Cleanse, treat and maintain healthy, glowing skin', 28000, 32000, 'Save 13%', 4.9, 144, '/images/product-complete-set.jpg', 'Best Value', 'Bundles & Sets', 4],
    ];
    $stmt = db()->prepare('INSERT INTO products
        (slug, name, description, price, old_price, save_label, rating, reviews, image, badge, category, sort_order)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    foreach ($seed as $p) $stmt->execute($p);
}

// ---- seed settings ----
$defaults = [
    'admin_password_hash' => password_hash('admin123', PASSWORD_DEFAULT),
    'offer' => json_encode([
        'enabled' => true,
        'title' => 'Special Offer!',
        'text' => 'Get 10% OFF your first order',
        'code' => 'FIRST10',
    ]),
    'hero_slides' => json_encode([
        [
            'badge' => 'Organic Skincare',
            'title' => 'Clear, Smooth & Healthy Skin',
            'text' => 'Gentle, effective skincare products formulated to treat acne, even skin tone, and keep your skin soft, bright and hydrated.',
            'image' => '/images/hero.jpg',
        ],
        [
            'badge' => 'With SPF Protection',
            'title' => 'Protect Your Glow Every Day',
            'text' => 'A light weight, non-greasy lotion formulated to brighten, protect and deeply nourish your skin. Enriched with SPF to prevent sunburn and dark spots.',
            'image' => '/images/hero-lotion.jpg',
        ],
    ]),
    'categories' => json_encode([
        ['label' => 'Acne Care', 'icon' => 'ScanFace'],
        ['label' => 'Brightening', 'icon' => 'Sparkles'],
        ['label' => 'Moisturizing', 'icon' => 'Droplet'],
        ['label' => 'With SPF', 'icon' => 'Sun'],
        ['label' => 'Body Care', 'icon' => 'Leaf'],
        ['label' => 'Bundles & Sets', 'icon' => 'Package'],
    ]),
    'contact' => json_encode([
        'whatsapp' => '2349060193257',
        'phones' => '0906 019 3257 · 0803 245 2417',
        'instagram' => '@realmiladebeauty',
        'tagline' => 'Gentle, effective organic skincare for clear, smooth and healthy skin. Healthy skin, beautiful you.',
    ]),
    'delivery' => json_encode([
        'fee' => 0,
        'note' => 'Delivery fee calculated at checkout',
    ]),
];

$ins = is_sqlite()
    ? 'INSERT OR IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)'
    : 'INSERT IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)';
$stmt = db()->prepare($ins);
foreach ($defaults as $k => $v) $stmt->execute([$k, $v]);

// lock the installer (admins can still re-run for future migrations)
$lockSql = is_sqlite()
    ? 'INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)'
    : 'REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)';
db()->prepare($lockSql)->execute(['install_lock', '1']);

json_out([
    'ok' => true,
    'message' => 'Installed. Default admin password: admin123 — change it in Admin → Account.',
    'database' => is_sqlite() ? 'sqlite (development)' : 'mysql',
]);
