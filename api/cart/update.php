<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$itemID = trim($input['itemID'] ?? '');
$quantity = intval($input['quantity'] ?? 1);
$is_selected = $input['is_selected'] ?? null;

if (empty($itemID)) json_error('Item ID required');

try {
    // Verify ownership
    $stmt = $pdo->prepare('SELECT ci.itemID, c.customerID FROM cart_items ci JOIN cart c ON ci.cartID = c.cartID WHERE ci.itemID = ?');
    $stmt->execute([$itemID]);
    $item = $stmt->fetch();
    if (!$item || $item['customerID'] != $_SESSION['user_id']) json_error('Item not found');
    
    if ($quantity <= 0) {
        $pdo->prepare('DELETE FROM cart_items WHERE itemID = ?')->execute([$itemID]);
    } else {
        $sql = 'UPDATE cart_items SET quantity = ?';
        $params = [$quantity];
        if ($is_selected !== null) {
            $sql .= ', is_selected = ?';
            $params[] = $is_selected ? 1 : 0;
        }
        $sql .= ' WHERE itemID = ?';
        $params[] = $itemID;
        $pdo->prepare($sql)->execute($params);
    }
    
    json_success(null, 'Cart updated');
} catch (PDOException $e) {
    json_error('Failed to update cart', 500);
}
