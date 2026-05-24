<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

$customerID = $_SESSION['user_id'];

try {
    // Get vouchers allocated to this customer via review -> order -> customer
    // We join voucher_allocation to product_review, then order, then customer
    $stmt = $pdo->prepare("
        SELECT v.*, va.status as allocation_status, va.created_date as granted_date
        FROM voucher v
        JOIN voucher_allocation va ON v.voucherID = va.voucherID
        JOIN product_review pr ON va.reviewID = pr.reviewID
        JOIN `order` o ON pr.orderID = o.orderID
        WHERE o.customerID = ? 
          AND va.status = 'Active' 
          AND v.expiration_date >= CURDATE()
        ORDER BY va.created_date DESC
    ");
    $stmt->execute([$customerID]);
    $vouchers = $stmt->fetchAll(PDO::FETCH_ASSOC);

    json_success($vouchers);
} catch (PDOException $e) {
    json_error('Database Error: ' . $e->getMessage(), 500);
}
