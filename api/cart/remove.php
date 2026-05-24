<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$itemID = trim($input['itemID'] ?? '');
if (empty($itemID)) json_error('Item ID required');

try {
    $stmt = $pdo->prepare('SELECT ci.itemID, c.customerID, c.cartID FROM cart_items ci JOIN cart c ON ci.cartID = c.cartID WHERE ci.itemID = ?');
    $stmt->execute([$itemID]);
    $item = $stmt->fetch();
    if (!$item || $item['customerID'] != $_SESSION['user_id']) json_error('Item not found');
    
    $pdo->prepare('DELETE FROM cart_items WHERE itemID = ?')->execute([$itemID]);
    
    $stmt = $pdo->prepare('SELECT SUM(quantity) as total FROM cart_items WHERE cartID = ?');
    $stmt->execute([$item['cartID']]);
    $count = $stmt->fetchColumn() ?: 0;
    
    json_success(['count' => $count], 'Item removed');
} catch (PDOException $e) {
    json_error('Failed to remove item', 500);
}
