<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$productID = trim($input['productID'] ?? '');
if (empty($productID)) json_error('Product ID required');

try {
    $stmt = $pdo->prepare('SELECT is_hidden, name FROM product WHERE productID = ?');
    $stmt->execute([$productID]);
    $product = $stmt->fetch();
    if (!$product) json_error('Product not found', 404);
    
    $newState = !$product['is_hidden'];
    $pdo->prepare('UPDATE product SET is_hidden = ? WHERE productID = ?')->execute([$newState, $productID]);
    
    $adminID = $_SESSION['user_id'];
    $stateText = $newState ? 'hidden' : 'visible';
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, "Product {$product['name']} set to $stateText"]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, ?, ?, ?, ?)')
        ->execute([$updateID, $adminID, $logID, 'Update', "Product visibility toggled: $stateText"]);
    
    json_success(['is_hidden' => $newState], "Product is now $stateText");
    
} catch (PDOException $e) {
    json_error('Failed to toggle visibility', 500);
}
