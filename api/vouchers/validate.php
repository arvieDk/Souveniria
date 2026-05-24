<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';

$code = strtoupper(trim($_GET['code'] ?? ''));
if (empty($code)) json_error('Voucher code required');

try {
    $stmt = $pdo->prepare('SELECT * FROM voucher WHERE code = ? AND start_date <= CURDATE() AND expiration_date >= CURDATE()');
    $stmt->execute([$code]);
    $voucher = $stmt->fetch();
    if (!$voucher) json_error('Invalid or expired voucher code');
    json_success($voucher, 'Voucher is valid');
} catch (PDOException $e) { json_error('Failed', 500); }
