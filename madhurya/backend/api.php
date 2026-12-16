<?php
/**
 * Madhurya site backend: enquiry form and cart order requests.
 * GET  api.php?action=token          -> { token }
 * POST api.php  JSON { action: 'enquiry' | 'order', ... } with header X-CSRF-Token
 * Responses: { ok: true } or { ok: false, error: '...' }
 */
declare(strict_types=1);

session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => !empty($_SERVER['HTTPS'])]);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function out(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) out(['ok' => false, 'error' => 'The site is not set up yet.'], 500);
$cfg = require $cfgFile;

if (($_GET['action'] ?? '') === 'token' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    out(['token' => $_SESSION['csrf']]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['ok' => false, 'error' => 'Method not allowed.'], 405);

// Same-origin check
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && rtrim($origin, '/') !== rtrim((string)$cfg['allowed_origin'], '/')) {
    out(['ok' => false, 'error' => 'Request refused.'], 403);
}
// CSRF check
$sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $sent)) {
    out(['ok' => false, 'error' => 'Please reload the page and try again.'], 403);
}
// Simple per-session and per-IP rate limit
$ip = substr($_SERVER['REMOTE_ADDR'] ?? '', 0, 45);
$now = time();
$_SESSION['hits'] = array_values(array_filter($_SESSION['hits'] ?? [], fn($t) => $t > $now - 600));
if (count($_SESSION['hits']) >= (int)$cfg['rate_limit']) out(['ok' => false, 'error' => 'Too many requests. Please try again later.'], 429);
$_SESSION['hits'][] = $now;

$raw = file_get_contents('php://input', false, null, 0, 20000);
$in = json_decode((string)$raw, true);
if (!is_array($in)) out(['ok' => false, 'error' => 'Bad request.'], 400);

function clean($v, int $max): string {
    $v = trim(strip_tags((string)$v));
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $v) ?? '';
    return mb_substr($v, 0, $max);
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
try {
    $db = new mysqli($cfg['db_host'], $cfg['db_user'], $cfg['db_pass'], $cfg['db_name']);
    $db->set_charset('utf8mb4');
} catch (Throwable $e) {
    error_log('madhurya db: ' . $e->getMessage());
    out(['ok' => false, 'error' => 'Sorry, we could not save that right now.'], 500);
}

$action = $in['action'] ?? '';
$name = clean($in['name'] ?? '', 80);
$contact = clean($in['contact'] ?? '', 120);
if ($name === '' || $contact === '') out(['ok' => false, 'error' => 'Please add your name and a phone number or email.'], 422);

try {
    if ($action === 'enquiry') {
        $topic = clean($in['topic'] ?? '', 40);
        $message = clean($in['message'] ?? '', 2000);
        if ($message === '') out(['ok' => false, 'error' => 'Please add a message.'], 422);
        $st = $db->prepare('INSERT INTO enquiries (name, contact, topic, message, ip) VALUES (?, ?, ?, ?, ?)');
        $st->bind_param('sssss', $name, $contact, $topic, $message, $ip);
        $st->execute();
        $summary = "Enquiry ($topic) from $name, $contact:\n\n$message";
    } elseif ($action === 'order') {
        $items = is_array($in['items'] ?? null) ? array_slice($in['items'], 0, 50) : [];
        if (!$items) out(['ok' => false, 'error' => 'Your cart is empty.'], 422);
        $db->begin_transaction();
        $st = $db->prepare('INSERT INTO orders (name, contact, ip) VALUES (?, ?, ?)');
        $st->bind_param('sss', $name, $contact, $ip);
        $st->execute();
        $orderId = $db->insert_id;
        $it = $db->prepare('INSERT INTO order_items (order_id, product_id, pack_index, qty) VALUES (?, ?, ?, ?)');
        $lines = [];
        foreach ($items as $i) {
            $pid = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($i['id'] ?? '')));
            $pack = max(0, min(20, (int)($i['pack'] ?? 0)));
            $qty = max(1, min(99, (int)($i['qty'] ?? 1)));
            if ($pid === '') continue;
            $it->bind_param('isii', $orderId, $pid, $pack, $qty);
            $it->execute();
            $lines[] = "- $pid (pack $pack) x $qty";
        }
        $db->commit();
        $summary = "Order request #$orderId from $name, $contact:\n" . implode("\n", $lines);
    } else {
        out(['ok' => false, 'error' => 'Unknown request.'], 400);
    }
} catch (Throwable $e) {
    error_log('madhurya save: ' . $e->getMessage());
    out(['ok' => false, 'error' => 'Sorry, we could not save that right now.'], 500);
}

if (!empty($cfg['notify_email']) && filter_var($cfg['notify_email'], FILTER_VALIDATE_EMAIL)) {
    @mail($cfg['notify_email'], 'New ' . $action . ' from the website', $summary);
}
out(['ok' => true]);
