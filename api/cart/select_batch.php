<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$itemIDs = $input['itemIDs'] ?? [];

if (!is_array($itemIDs)) json_error('Invalid item list');

try {
    $customerID = $_SESSION['user_id'];
    
    // 1. Find the active cart
    $stmt = $pdo->prepare('SELECT cartID FROM cart WHERE customerID = ? LIMIT 1');
    $stmt->execute([$customerID]);
    $cart = $stmt->fetch();
    
    if (!$cart) json_error('No active cart found');
    $cartID = $cart['cartID'];

    // 2. Clear all selections first for this cart
    $pdo->prepare('UPDATE cart_items SET is_selected = 0 WHERE cartID = ?')->execute([$cartID]);

    // 3. Mark only the provided IDs as selected (if they belong to this cart)
    if (!empty($itemIDs)) {
        $placeholders = implode(',', array_fill(0, count($itemIDs), '?'));
        $q = "UPDATE cart_items SET is_selected = 1 WHERE cartID = ? AND itemID IN ($placeholders)";
        $params = array_merge([$cartID], $itemIDs);
        $pdo->prepare($q)->execute($params);
    }

    json_success(null, 'Cart selections updated');
} catch (PDOException $e) {
    json_error('Failed to update selections: ' . $e->getMessage(), 500);
}
