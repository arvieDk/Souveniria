<?php
/**
 * SOUVENIRIA — CART COUNT API (Step 3: Synchronization)
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_customer();

try {
    $stmt = $pdo->prepare('SELECT COUNT(ci.itemID) as count 
                           FROM cart_items ci 
                           JOIN cart c ON ci.cartID = c.cartID 
                           WHERE c.customerID = ?');
    $stmt->execute([$_SESSION['user_id']]);
    $res = $stmt->fetch();
    json_success(['count' => intval($res['count'] ?? 0)]);
} catch (PDOException $e) {
    json_error('Failed to count cart items');
}
