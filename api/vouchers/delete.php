<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);
$voucherID = trim($input['voucherID'] ?? '');
if (empty($voucherID)) json_error('Voucher ID required');

try {
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM voucher_allocation WHERE voucherID = ?');
    $stmt->execute([$voucherID]);
    if ($stmt->fetchColumn() > 0) json_error('Cannot delete a voucher with allocations');
    
    $pdo->prepare('DELETE FROM voucher WHERE voucherID = ?')->execute([$voucherID]);
    json_success(null, 'Voucher deleted');
} catch (PDOException $e) { json_error('Failed', 500); }
