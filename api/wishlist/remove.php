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
    $pdo->prepare('DELETE FROM wishlist WHERE customerID = ? AND productID = ?')->execute([$_SESSION['user_id'], $productID]);
    json_success(null, 'Removed from wishlist');
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
