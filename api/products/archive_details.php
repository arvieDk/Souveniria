<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

$id = $_GET['id'] ?? '';
if (empty($id)) json_error('Product ID required');

try {
    // 1. Get Product Details
    $stmt = $pdo->prepare("SELECT p.*, c.product_type as category_name FROM product p JOIN category c ON p.categoryID = c.categoryID WHERE p.productID = ?");
    $stmt->execute([$id]);
    $product = $stmt->fetch();
    if (!$product) json_error('Product not found');

    // 2. Get Related Changelogs
    // We search for the product ID in the description
    $logStmt = $pdo->prepare("SELECT l.*, a.name as admin_name FROM changelogs l LEFT JOIN admin a ON l.adminID = a.adminID WHERE l.description LIKE ? ORDER BY l.created_date DESC");
    $logStmt->execute(["%$id%"]);
    $logs = $logStmt->fetchAll();

    json_success([
        'product' => $product,
        'logs' => $logs
    ]);

} catch (PDOException $e) {
    json_error('Server error: ' . $e->getMessage());
}
