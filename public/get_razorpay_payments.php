<?php
// CORS headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Admin-Token");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Max-Age: 86400");
header("Content-Type: application/json; charset=UTF-8");

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    echo '{}';
    exit();
}

// ── Admin-only guard (prevents public access to payment records) ──
$expectedAdminToken = getenv('ADMIN_PAYMENT_TOKEN') ?: 'sgk_admin_rzp_2026_lock';
$providedToken = $_SERVER['HTTP_X_ADMIN_TOKEN'] ?? '';

if (!$providedToken || !hash_equals($expectedAdminToken, $providedToken)) {
    http_response_code(403);
    echo json_encode(["error" => "Unauthorized: Admin access required."]);
    exit();
}

// ── Load Razorpay Live Keys (never returned to client) ──
// Optionally place an untracked razorpay_secrets.php alongside this file on Hostinger
$secretsFile = __DIR__ . '/razorpay_secrets.php';
if (file_exists($secretsFile)) {
    include $secretsFile;
}

$keyId     = $RAZORPAY_LIVE_KEY_ID     ?? (getenv('RAZORPAY_LIVE_KEY_ID')     ?: 'rzp_live_TRgZXfPjk5xEuo');
$keySecret = $RAZORPAY_LIVE_KEY_SECRET ?? (getenv('RAZORPAY_LIVE_KEY_SECRET') ?: 'jYgzCW21ajQTQMbbk9YWYIlK');

$count    = isset($_GET['count']) ? min(100, max(1, (int)$_GET['count'])) : 100;
$skip     = isset($_GET['skip'])  ? max(0, (int)$_GET['skip']) : 0;
$fetchAll = !isset($_GET['skip']);

$captured = [];
for ($page = 0; $page < 10; $page++) {
    $url = "https://api.razorpay.com/v1/payments?count={$count}&skip={$skip}";

    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        "Authorization: Basic " . base64_encode($keyId . ":" . $keySecret),
    ]);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);

    $response       = curl_exec($ch);
    $httpStatusCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError      = curl_error($ch);
    curl_close($ch);

    if ($curlError) {
        http_response_code(500);
        echo json_encode(["error" => "cURL Error: " . $curlError]);
        exit();
    }

    if ($httpStatusCode !== 200) {
        $decoded = json_decode($response, true);
        http_response_code($httpStatusCode);
        echo json_encode([
            "error" => "Razorpay API Error (HTTP $httpStatusCode)",
            "razorpay_msg" => $decoded['error']['description'] ?? 'Failed to fetch payments',
        ]);
        exit();
    }

    $decoded  = json_decode($response, true);
    $rawItems = isset($decoded['items']) && is_array($decoded['items']) ? $decoded['items'] : [];

    foreach ($rawItems as $p) {
        if (($p['status'] ?? '') !== 'captured') {
            continue;
        }
        $notes = isset($p['notes']) && is_array($p['notes']) ? $p['notes'] : [];
        $captured[] = [
            "id"          => $p['id'] ?? '',
            "order_id"    => $p['order_id'] ?? '',
            "amount"      => (int)($p['amount'] ?? 0),
            "currency"    => $p['currency'] ?? 'INR',
            "status"      => "captured",
            "method"      => $p['method'] ?? 'upi',
            "email"       => $p['email'] ?? '',
            "contact"     => $p['contact'] ?? '',
            "description" => $p['description'] ?? '',
            "created_at"  => (int)($p['created_at'] ?? 0),
            "notes"       => $notes,
        ];
    }

    if (!$fetchAll || count($rawItems) < $count) {
        break;
    }
    $skip += $count;
}

http_response_code(200);
echo json_encode([
    "ok"    => true,
    "count" => count($captured),
    "items" => $captured,
]);
