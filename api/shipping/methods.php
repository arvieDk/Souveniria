<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/shipping_helper.php';
session_start();

$customerID = $_SESSION['user_id'] ?? 0;

try {
    // 1. Calculate Subtotal only (Weight/Province ignored)
    $subtotal = 0;
    
    if (!empty($customerID)) {
        $stmt = $pdo->prepare("SELECT ci.quantity, p.price 
                               FROM cart_items ci 
                               JOIN product p ON ci.productID = p.productID 
                               JOIN cart c ON ci.cartID = c.cartID 
                               WHERE c.customerID = ? AND ci.is_selected = TRUE");
        $stmt->execute([$customerID]);
        $items = $stmt->fetchAll();
        
        foreach ($items as $item) {
            $subtotal += ($item['price'] * $item['quantity']);
        }
    }

    // 2. Fetch official methods from database
    $stmt = $pdo->prepare("SELECT methodID, name, description, base_fee, free_threshold, estimated_days 
                           FROM shipping_methods 
                           WHERE is_active = 1 
                           ORDER BY base_fee ASC");
    $stmt->execute();
    $methods = $stmt->fetchAll();

    // 3. Apply Calculations (Direct use of base_fee)
    foreach ($methods as &$m) {
        // We pass dummy values for weight/province as they are no longer used by the simplified helper
        $m['estimated_fee'] = calculateShippingFee($m['name'], 0, 'STANDARD', $subtotal, $m['free_threshold'], $m['base_fee']);
    }

    json_success($methods);
} catch (PDOException $e) {
    json_error('Database Error: ' . $e->getMessage(), 500);
}
