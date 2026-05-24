<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$orderID = trim($input['orderID'] ?? '');
$customerID = $_SESSION['user_id'];

if (empty($orderID)) json_error('Order ID required');

try {
    $stmt = $pdo->prepare('SELECT status, reference_number, checkoutID, paymentID FROM `order` WHERE orderID = ? AND customerID = ?');
    $stmt->execute([$orderID, $customerID]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    
    // Check if we can receive
    $allowedStatuses = ['Delivered', 'Picked Up', 'Pickup'];
    if (!in_array($order['status'], $allowedStatuses)) {
        json_error("Order must be Delivered or Picked Up before it can be marked as received (Currently: {$order['status']})");
    }

    $pdo->beginTransaction();
    
    // Fetch product name for the order items from direct or item_list via checkoutID
    $stmtItem = $pdo->prepare('
        SELECT pr.name 
        FROM direct d 
        JOIN product pr ON d.productID = pr.productID 
        WHERE d.checkoutID = ?
        UNION ALL
        SELECT pr.name 
        FROM item_list il 
        JOIN product pr ON il.productID = pr.productID 
        WHERE il.checkoutID = ?
        LIMIT 1
    ');
    $stmtItem->execute([$order['checkoutID'], $order['checkoutID']]);
    $itemRow = $stmtItem->fetch();
    $orderName = $itemRow ? $itemRow['name'] : 'Artisanal Item';

    // Set to Completed and update payment status
    $pdo->prepare('UPDATE `order` SET status = "Completed" WHERE orderID = ?')
        ->execute([$orderID]);
    $pdo->prepare('UPDATE `payment` SET payment_status = "Paid" WHERE paymentID = ?')
        ->execute([$order['paymentID']]);
        
    // Check if review exists for this order
    $stmtRev = $pdo->prepare('SELECT 1 FROM product_review WHERE orderID = ?');
    $stmtRev->execute([$orderID]);
    $reviewExists = (bool)$stmtRev->fetch();
    
    if (!$reviewExists) {
        $notifMsg = "Thank you for shopping with us! Your order for '{$orderName}' is completed. You may receive a voucher by reviewing the item.";
    } else {
        $notifMsg = "Thank you for your review. Your voucher is now processing for the review.";
    }
    
    // Add Customer Notification
    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Order Completed", "Order", ?, "Completed", ?, 0, NOW())')
        ->execute([$notificationID, $customerID, $orderID, $notifMsg]);
        
    // Add to Update Table
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) VALUES (?, NULL, NULL, "Update", ?, ?, NOW())')
        ->execute([$updateID, "Order Completed. Customer notified: " . $notifMsg, $orderID]);
        
    // Add Admin Notification
    require_once __DIR__ . '/../../includes/admin_notif_helper.php';
    sendAdminNotification('Order', $orderID, 'Order Completed', "Customer #$customerID has confirmed receipt of order #{$order['reference_number']}. The order is now marked as Completed.");

    $pdo->commit();
    json_success(null, 'Order marked as Received');
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
