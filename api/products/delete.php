<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_once __DIR__ . '/../../includes/upload_helper.php';

require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);



$input = json_decode(file_get_contents('php://input'), true);
$productID = trim($input['productID'] ?? '');
if (empty($productID)) json_error('Product ID required');

try {

    // ARCHIVE LOGIC
    // 1. Find all related orders (from item_list and direct)
    $stmt = $pdo->prepare('
        SELECT il.quantity, il.price_at_purchase, il.custom_text, il.custom_font, il.custom_color,
               o.orderID, o.reference_number, o.status as order_status, o.order_date,
               c.name as cust_name, c.email as cust_email,
               v.variant_label, v.variant_type
        FROM item_list il
        JOIN checkout co ON il.checkoutID = co.checkoutID
        JOIN `order` o ON o.checkoutID = co.checkoutID
        JOIN customer c ON o.customerID = c.customerID
        LEFT JOIN product_variant v ON il.variantID = v.variantID
        WHERE il.productID = ?
    ');
    $stmt->execute([$productID]);
    $items1 = $stmt->fetchAll();

    $stmt = $pdo->prepare('
        SELECT d.quantity, d.price_at_purchase, d.custom_text, d.custom_font, d.custom_color,
               o.orderID, o.reference_number, o.status as order_status, o.order_date,
               c.name as cust_name, c.email as cust_email,
               v.variant_label, v.variant_type
        FROM direct d
        JOIN checkout co ON d.checkoutID = co.checkoutID
        JOIN `order` o ON o.checkoutID = co.checkoutID
        JOIN customer c ON o.customerID = c.customerID
        LEFT JOIN product_variant v ON d.variantID = v.variantID
        WHERE d.productID = ?
    ');
    $stmt->execute([$productID]);
    $items2 = $stmt->fetchAll();

    $allItems = array_merge($items1, $items2);

    $pdo->beginTransaction();

    foreach ($allItems as $item) {
        // Get Addresses
        $shipAddr = '';
        $billAddr = '';
        
        // Try in_ship
        $st = $pdo->prepare('SELECT i.*, sa.* FROM in_ship i 
                             LEFT JOIN shipping_address sa ON i.shippingAddressID = sa.shippingAddressID
                             WHERE i.orderID = ?');
        $st->execute([$item['orderID']]);
        $addr = $st->fetch();
        if ($addr) {
            $shipAddr = "{$addr['first_name']} {$addr['last_name']}, {$addr['home_address']}, {$addr['barangay']}, {$addr['city_municipality']}, {$addr['province']}, {$addr['postal_code']}";
            $billAddr = $shipAddr; // Simplified or get real bill if different
        } else {
            // Try in_pickup
            $st = $pdo->prepare('SELECT b.* FROM in_pickup i 
                                 LEFT JOIN customer_address b ON i.customerAddressID = b.customerAddressID
                                 WHERE i.orderID = ?');
            $st->execute([$item['orderID']]);
            $addr = $st->fetch();
            if ($addr) {
                $billAddr = "{$addr['first_name']} {$addr['last_name']}, {$addr['home_address']}, {$addr['barangay']}, {$addr['city_municipality']}, {$addr['province']}, {$addr['postal_code']}";
                $shipAddr = "PICKUP";
            }
        }

        $variantStr = $item['variant_type'] ? "{$item['variant_type']}: {$item['variant_label']}" : 'None';
        $persStr = "Text: {$item['custom_text']}, Font: {$item['custom_font']}, Color: {$item['custom_color']}";

        $archiveID = generateID('product_order_archive', 'archiveID', 'ARCH');
        $pdo->prepare('INSERT INTO product_order_archive 
            (archiveID, productID, original_orderID, order_reference, customer_name, customer_email, variant_details, personalization_details, order_status, shipping_address, customer_address, price_at_purchase, quantity, order_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                $archiveID, $productID, $item['orderID'], $item['reference_number'], 
                $item['cust_name'], $item['cust_email'],
                $variantStr, $persStr, $item['order_status'], $shipAddr, $billAddr,
                $item['price_at_purchase'], $item['quantity'], $item['order_date']
            ]);
    }

    // 2. Clean up active records
    $pdo->prepare('DELETE FROM item_list WHERE productID = ?')->execute([$productID]);
    $pdo->prepare('DELETE FROM direct WHERE productID = ?')->execute([$productID]);
    
    // Cleanup notifications for ANY order that had this product
    $allOrderIDs = array_unique(array_map(function($i){ return $i['orderID']; }, $allItems));
    if (!empty($allOrderIDs)) {
        $placeholders = implode(',', array_fill(0, count($allOrderIDs), '?'));
        $pdo->prepare("DELETE FROM notification WHERE orderID IN ($placeholders)")->execute($allOrderIDs);
    }

    $pdo->prepare('DELETE FROM cart_items WHERE productID = ?')->execute([$productID]);
    $pdo->prepare('DELETE FROM wishlist WHERE productID = ?')->execute([$productID]);
    
    // Delete product images from disk and database
    deleteProductImages($productID);
    $pdo->prepare('DELETE FROM product_images WHERE productID = ?')->execute([$productID]);
    
    // 3. Mark as deleted
    $pdo->prepare('UPDATE product SET is_deleted = TRUE, is_hidden = TRUE WHERE productID = ?')->execute([$productID]);

    // 4. Log the deletion
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, "Product removed and history archived (ID: $productID)"]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, ?, ?, ?, ?)')
        ->execute([$updateID, $adminID, $logID, 'Delete', "Product removed (ID: $productID)"]);

    $pdo->commit();
    json_success(null, "Product removed and history archived successfully");

} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log("DELETE PRODUCT ERROR (ID $productID): " . $e->getMessage());
    json_error($e->getMessage(), 500);
}
