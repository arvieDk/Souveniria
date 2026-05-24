<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

try {
    $stmt = $pdo->prepare('SELECT w.wishlistID, w.productID, w.created_date, p.name, p.price, p.stock,
        (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID AND pi.display_order = 0 LIMIT 1) as primary_image
        FROM wishlist w JOIN product p ON w.productID = p.productID
        WHERE w.customerID = ? AND p.is_hidden = FALSE ORDER BY w.created_date DESC');
    $stmt->execute([$_SESSION['user_id']]);
    json_success($stmt->fetchAll());
} catch (PDOException $e) { json_error('Failed to fetch wishlist', 500); }
