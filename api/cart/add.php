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
$variantID = !empty($input['variantID']) ? trim($input['variantID']) : null;
$custom_text = trim($input['custom_text'] ?? '');
$custom_font = trim($input['custom_font'] ?? '');
$custom_color = trim($input['custom_color'] ?? '');
$custom_size = trim($input['custom_size'] ?? '');
$custom_design = trim($input['custom_design'] ?? '');
$quantity = max(1, intval($input['quantity'] ?? 1));

$customerID = $_SESSION['user_id'];

try {
    // Check product exists and has stock
    $stmt = $pdo->prepare('SELECT productID, stock, is_hidden, is_deleted FROM product WHERE productID = ?');
    $stmt->execute([$productID]);
    $product = $stmt->fetch();
    if (!$product || $product['is_hidden'] || $product['is_deleted']) json_error('Product not found');
    if ($product['stock'] < $quantity) json_error('Insufficient stock');
    
    // Get or create cart
    $stmt = $pdo->prepare('SELECT cartID FROM cart WHERE customerID = ? LIMIT 1');
    $stmt->execute([$customerID]);
    $cart = $stmt->fetch();
    
    if (!$cart) {
        $cartID = generateID('cart', 'cartID', 'CART');
        $pdo->prepare('INSERT INTO cart (cartID, customerID, created_date) VALUES (?, ?, NOW())')->execute([$cartID, $customerID]);
    } else {
        $cartID = $cart['cartID'];
    }
    
    // Check if product with SAME customization already in cart
    $stmt = $pdo->prepare('SELECT itemID, quantity FROM cart_items WHERE cartID = ? AND productID = ? AND (variantID = ? OR (variantID IS NULL AND ? IS NULL)) 
        AND (custom_text = ? OR (custom_text IS NULL AND ? IS NULL)) 
        AND (custom_font = ? OR (custom_font IS NULL AND ? IS NULL))
        AND (custom_color = ? OR (custom_color IS NULL AND ? IS NULL))');
    $stmt->execute([
        $cartID, $productID, $variantID, $variantID, 
        $custom_text, $custom_text, 
        $custom_font, $custom_font,
        $custom_color, $custom_color
    ]);
    $existing = $stmt->fetch();
    
    if ($existing) {
        $newQty = $existing['quantity'] + $quantity;
        $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE itemID = ?')->execute([$newQty, $existing['itemID']]);
    } else {
        $itemID = generateID('cart_items', 'itemID', 'ITEM');
        $pdo->prepare('INSERT INTO cart_items (itemID, cartID, productID, variantID, custom_text, custom_font, custom_color, quantity, date_added) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())')->execute([
            $itemID, $cartID, $productID, $variantID, $custom_text, $custom_font, $custom_color, $quantity
        ]);
    }
    
    // Get updated count
    $stmt = $pdo->prepare('SELECT SUM(quantity) as total FROM cart_items WHERE cartID = ?');
    $stmt->execute([$cartID]);
    $count = $stmt->fetchColumn() ?: 0;
    
    json_success(['count' => $count], 'Added to cart');
    
} catch (PDOException $e) {
    json_error('Failed to add to cart', 500);
}
