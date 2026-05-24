<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);
$productID = trim($input['productID'] ?? '');
if (empty($productID)) json_error('Product ID required');

try {
    $stmt = $pdo->prepare('SELECT wishlistID FROM wishlist WHERE customerID = ? AND productID = ?');
    $stmt->execute([$_SESSION['user_id'], $productID]);
    if ($stmt->fetch()) json_error('Already in wishlist');
    
    $wishlistID = generateID('wishlist', 'wishlistID', 'WISH');
    $pdo->prepare('INSERT INTO wishlist (wishlistID, productID, customerID) VALUES (?, ?, ?)')
        ->execute([$wishlistID, $productID, $_SESSION['user_id']]);
    json_success(null, 'Added to wishlist');
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
