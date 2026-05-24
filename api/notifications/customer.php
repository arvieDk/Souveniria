<?php
/**
 * SOUVENIRIA — CUSTOMER NOTIFICATIONS API (Step 8)
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_customer();

try {
    $stmt = $pdo->prepare('
        SELECT n.*, o.reference_number,
        COALESCE(
            (SELECT d.productID FROM direct d WHERE d.checkoutID = o.checkoutID LIMIT 1),
            (SELECT il.productID FROM item_list il WHERE il.checkoutID = o.checkoutID LIMIT 1),
            (SELECT p.productID FROM product p WHERE p.productID = n.snapshot_request AND n.title = "Item Restocked!")
        ) as productID,
        COALESCE(
            (SELECT GROUP_CONCAT(pi.image_path SEPARATOR "|") FROM direct d JOIN product_images pi ON d.productID = pi.productID WHERE d.checkoutID = o.checkoutID AND pi.display_order = 0),
            (SELECT GROUP_CONCAT(pi.image_path SEPARATOR "|") FROM item_list il JOIN product_images pi ON il.productID = pi.productID WHERE il.checkoutID = o.checkoutID AND pi.display_order = 0),
            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = n.snapshot_request AND n.title = "Item Restocked!" ORDER BY pi.display_order ASC LIMIT 1)
        ) as image_paths,
        COALESCE(
            (SELECT GROUP_CONCAT(p.name SEPARATOR ", ") FROM direct d JOIN product p ON d.productID = p.productID WHERE d.checkoutID = o.checkoutID),
            (SELECT GROUP_CONCAT(p.name SEPARATOR ", ") FROM item_list il JOIN product p ON il.productID = p.productID WHERE il.checkoutID = o.checkoutID),
            (SELECT p.name FROM product p WHERE p.productID = n.snapshot_request AND n.title = "Item Restocked!")
        ) as product_names,
        COALESCE(
            (SELECT CONCAT(pv.variant_type, ": ", pv.variant_label) FROM direct d JOIN product_variant pv ON d.variantID = pv.variantID WHERE d.checkoutID = o.checkoutID LIMIT 1),
            (SELECT CONCAT(pv.variant_type, ": ", pv.variant_label) FROM item_list il JOIN product_variant pv ON il.variantID = pv.variantID WHERE il.checkoutID = o.checkoutID LIMIT 1)
        ) as variant_info,
        COALESCE(
            (SELECT p.price FROM direct d JOIN product p ON d.productID = p.productID WHERE d.checkoutID = o.checkoutID LIMIT 1),
            (SELECT p.price FROM item_list il JOIN product p ON il.productID = p.productID WHERE il.checkoutID = o.checkoutID LIMIT 1)
        ) as product_price
        FROM notification n 
        LEFT JOIN `order` o ON n.orderID = o.orderID 
        WHERE n.customerID = ? 
        ORDER BY n.date DESC LIMIT 50
    ');
    $stmt->execute([$_SESSION['user_id']]);
    $notifications = $stmt->fetchAll();
    
    // Count ALL unread notifications for accurate badge
    $stmtUnread = $pdo->prepare('SELECT COUNT(*) FROM notification WHERE customerID = ? AND is_read = 0');
    $stmtUnread->execute([$_SESSION['user_id']]);
    $unread_count = (int)$stmtUnread->fetchColumn();
    
    json_success([
        'notifications' => $notifications, 
        'unread_count' => $unread_count
    ]);
} catch (PDOException $e) {
    json_error('Failed to fetch customer notifications', 500);
}
