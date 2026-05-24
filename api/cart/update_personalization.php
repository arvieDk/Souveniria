<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$itemID = trim($input['itemID'] ?? '');
$custom_text = trim($input['custom_text'] ?? '');
$custom_font = trim($input['custom_font'] ?? '');
$custom_color = trim($input['custom_color'] ?? '');
$custom_size = trim($input['custom_size'] ?? '');
$custom_design = trim($input['custom_design'] ?? '');

if (empty($itemID)) json_error('Item ID required');

try {
    $stmt = $pdo->prepare('UPDATE cart_items SET 
        custom_text = ?, 
        custom_font = ?, 
        custom_color = ?
        WHERE itemID = ? AND cartID IN (SELECT cartID FROM cart WHERE customerID = ?)');
    $stmt->execute([$custom_text, $custom_font, $custom_color, $itemID, $_SESSION['user_id']]);
    
    json_success(null, 'Personalization updated');
} catch (PDOException $e) {
    json_error('Failed to update personalization', 500);
}
