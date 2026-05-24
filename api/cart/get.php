<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

$customerID = $_SESSION['user_id'];

try {
    // Get or create active cart
    $stmt = $pdo->prepare('SELECT cartID FROM cart WHERE customerID = ? ORDER BY created_date DESC LIMIT 1');
    $stmt->execute([$customerID]);
    $cart = $stmt->fetch();
    
    if (!$cart) {
        json_success(['items' => [], 'subtotal' => 0, 'count' => 0]);
    }
    
    $stmt = $pdo->prepare('SELECT ci.*, p.name, p.price, p.discount_percentage, p.stock, p.is_customizable, p.description,
        pv.variant_type, pv.variant_label, pv.stock as variant_stock,
        (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
        FROM cart_items ci
        JOIN product p ON ci.productID = p.productID
        LEFT JOIN product_variant pv ON ci.variantID = pv.variantID
        WHERE ci.cartID = ?
        ORDER BY ci.date_added DESC');
    $stmt->execute([$cart['cartID']]);
    $items = $stmt->fetchAll();
    
    $subtotal = 0;
    $count = 0;
    foreach ($items as &$item) {
        $price = (float)$item['price'];
        if (!empty($item['discount_percentage']) && $item['discount_percentage'] > 0) {
            $price = $price * (1 - ($item['discount_percentage'] / 100));
        }

        $item['unit_price'] = $price;
        $item['line_total'] = $price * $item['quantity'];
        
        if ($item['is_selected']) {
            $subtotal += $item['line_total'];
        }
        $count++;
        $item['name'] = htmlspecialchars($item['name'], ENT_QUOTES, 'UTF-8');
    }
    
    json_success(['items' => $items, 'subtotal' => $subtotal, 'count' => $count, 'cartID' => $cart['cartID']]);
    
} catch (PDOException $e) {
    json_error('Failed to fetch cart', 500);
}
