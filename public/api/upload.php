<?php
require __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['error' => 'POST only'], 405);
}
require_admin();

if (empty($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
    json_out(['error' => 'No image uploaded'], 400);
}
$file = $_FILES['image'];
if ($file['size'] > 5 * 1024 * 1024) {
    json_out(['error' => 'Image too large (max 5MB)'], 400);
}

$mime = mime_content_type($file['tmp_name']);
$exts = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
];
if (!isset($exts[$mime])) {
    json_out(['error' => 'Only JPG, PNG, WEBP or GIF images allowed'], 400);
}

$dir = dirname(__DIR__) . '/uploads';
if (!is_dir($dir)) mkdir($dir, 0755, true);
// never execute code from the uploads dir on Apache
if (!file_exists($dir . '/.htaccess')) {
    file_put_contents(
        $dir . '/.htaccess',
        "php_flag engine off\nRemoveHandler .php .phtml .php3 .php4 .php5\nRemoveType .php\n"
    );
}

$name = bin2hex(random_bytes(8)) . '.' . $exts[$mime];
if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
    json_out(['error' => 'Could not save file'], 500);
}

json_out(['ok' => true, 'path' => '/uploads/' . $name], 201);
