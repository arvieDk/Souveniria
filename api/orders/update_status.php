<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$orderID = trim($input['orderID'] ?? '');
$newStatus = $input['status'] ?? '';

if (empty($orderID)) json_error('Order ID required');

$validStatuses = [
    'Pending', 'Processing', 'Packed', 'Ready to Ship', 'Pickup by Trusted Courier', 
    'In Transit', 'Item Out for Delivery', 'Delivered', 'Item Not Claimed by Customer', 
    'Returned to Shop', 'Ready for Pickup', 'Picked Up', 'Pickup', 'Item Not Picked Up by Customer', 
    'Completed', 'Cancelled', 'Cancel Requested', 'Return Requested', 'Returned', 'Refunded', 'Shipped'
];
if (!in_array($newStatus, $validStatuses)) json_error('Invalid status: ' . $newStatus);

try {
    $stmt = $pdo->prepare('SELECT o.*, c.name as customer_name, c.customerID FROM `order` o JOIN customer c ON o.customerID = c.customerID WHERE o.orderID = ?');
    $stmt->execute([$orderID]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    
    if ($newStatus === 'Completed' && $order['order_mode'] !== 'Pickup') {
        json_error('Only the customer can mark the order as Completed.');
    }
    
    $pdo->beginTransaction();
    
    $pdo->prepare('UPDATE `order` SET status = ? WHERE orderID = ?')->execute([$newStatus, $orderID]);
    
    // Update payment status if applicable
    if ($newStatus === 'Delivered' || $newStatus === 'Completed' || $newStatus === 'Picked Up') {
        $pdo->prepare('UPDATE `payment` SET payment_status = "Paid" WHERE paymentID = ?')->execute([$order['paymentID']]);
    }
    if ($newStatus === 'Delivered') {
        $pdo->prepare('UPDATE cashOnDelivery SET is_received_by_customer = 1, collection_date = NOW() WHERE paymentID = ?')->execute([$order['paymentID']]);
        $pdo->prepare('UPDATE onlinePayment SET is_successfull = TRUE WHERE paymentID = ?')->execute([$order['paymentID']]);
    }
    
    // Restock items if Cancelled or Returned, and the previous status was not already restocked
    // We only restock if we are transitioning to Cancelled/Returned from a non-stock-restored status.
    $restockStatuses = ['Cancelled', 'Returned', 'Item Not Picked Up by Customer'];
    if (in_array($newStatus, $restockStatuses) && !in_array($order['status'], $restockStatuses)) {
        $items = $pdo->prepare('SELECT productID, quantity FROM item_list WHERE checkoutID = (SELECT checkoutID FROM `order` WHERE orderID = ?)');
        $items->execute([$orderID]);
        foreach ($items->fetchAll() as $item) {
            $pdo->prepare('UPDATE product SET stock = stock + ? WHERE productID = ?')
                ->execute([$item['quantity'], $item['productID']]);
        }
    }
    
    // Get product names for notification
    $stmtItems = $pdo->prepare('
        SELECT GROUP_CONCAT(p.name SEPARATOR ", ") 
        FROM item_list il 
        JOIN product p ON il.productID = p.productID 
        WHERE il.checkoutID = ?
    ');
    $stmtItems->execute([$order['checkoutID']]);
    $productSummary = $stmtItems->fetchColumn();
    
    // In case it was a direct order (fallback)
    if (!$productSummary) {
        $stmtDirect = $pdo->prepare('
            SELECT p.name 
            FROM direct d 
            JOIN product p ON d.productID = p.productID 
            WHERE d.checkoutID = ?
        ');
        $stmtDirect->execute([$order['checkoutID']]);
        $productSummary = $stmtDirect->fetchColumn();
    }

    // Customer notification
    $notifMsg = "Your order {$order['reference_number']} ($productSummary) status has been updated to $newStatus.";
    $statusUpdateDesc = $newStatus;
    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Order Status Update", "Order", ?, ?, ?, 0, NOW())')
        ->execute([$notificationID, $order['customerID'], $orderID, $newStatus, $notifMsg]);
    
    // Admin changelog
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, "Order {$order['reference_number']} status updated to $newStatus"]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) VALUES (?, ?, ?, ?, ?, ?, NOW())')
        ->execute([$updateID, $adminID, $logID, 'Update', $statusUpdateDesc, $orderID]);
    
    $pdo->commit();
    json_success(null, "Order status updated to $newStatus");
    
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
