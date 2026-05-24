<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);

$code = strtoupper(trim($input['code'] ?? ''));
$name = trim($input['name'] ?? '');
$voucher_type = $input['voucher_type'] ?? 'Item Percentage';
$discount_value = trim($input['discount_value'] ?? '0');
$start_date = $input['start_date'] ?? date('Y-m-d');
$expiration_date = $input['expiration_date'] ?? date('Y-m-d', strtotime('+30 days'));

if (empty($code) || empty($name)) json_error('Code and name required');

try {
    $stmt = $pdo->prepare('SELECT voucherID FROM voucher WHERE code = ?');
    $stmt->execute([$code]);
    if ($stmt->fetch()) json_error('Voucher code already exists');
    
    $voucherID = generateID('voucher', 'voucherID', 'VOU');
    $pdo->prepare('INSERT INTO voucher (voucherID, code, name, voucher_type, discount_value, start_date, expiration_date) VALUES (?,?,?,?,?,?,?)')
        ->execute([$voucherID, $code, $name, $voucher_type, $discount_value, $start_date, $expiration_date]);
    
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, "Created voucher: $code"]);

    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, ?, ?, "Add", ?)')
        ->execute([$updateID, $adminID, $logID, "New voucher $code created."]);
    
    json_success(['voucherID' => $voucherID], 'Voucher created');
} catch (PDOException $e) { json_error('Failed to create voucher', 500); }
