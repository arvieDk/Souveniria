<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$orderID = trim($input['orderID'] ?? '');
$rating = intval($input['rating'] ?? 5);
$description = trim($input['description'] ?? '');
$customerID = $_SESSION['user_id'];

if (empty($orderID)) json_error('Order ID required');
if ($rating < 1 || $rating > 5) json_error('Rating must be between 1 and 5');

try {
    $stmt = $pdo->prepare('SELECT status, reference_number, checkoutID FROM `order` WHERE orderID = ? AND customerID = ?');
    $stmt->execute([$orderID, $customerID]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    
    // Check if we can review (Must be completed or delivered)
    if (!in_array($order['status'], ['Completed', 'Delivered'])) {
        json_error("You can only review an order that has been completed");
    }

    // Check if already reviewed
    $stmtRev = $pdo->prepare('SELECT reviewID FROM product_review WHERE orderID = ?');
    $stmtRev->execute([$orderID]);
    if ($stmtRev->fetch()) json_error('You have already submitted a review for this order');

    $pdo->beginTransaction();
    
    // Insert Review
    $reviewID = generateID('product_review', 'reviewID', 'REV');
    $pdo->prepare('INSERT INTO product_review (reviewID, orderID, rating, description, date) VALUES (?, ?, ?, ?, NOW())')
        ->execute([$reviewID, $orderID, $rating, $description]);
        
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

    // Insert into voucher_request
    $requestID = generateID('voucher_request', 'requestID', 'VREQ');
    $pdo->prepare('INSERT INTO voucher_request (requestID, reviewID, customerID, status, created_date) VALUES (?, ?, ?, "Pending", NOW())')
        ->execute([$requestID, $reviewID, $customerID]);
        
    // Add Customer Notification
    $custNotifID = generateID('notification', 'notificationID', 'NOTIF');
    $notifMsg = "Thank you for your review. Your voucher is now processing for the review.";
    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Review Submitted", "Order", ?, "Completed", ?, 0, NOW())')
        ->execute([$custNotifID, $customerID, $orderID, $notifMsg]);

    // Add to Update Table
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) VALUES (?, NULL, NULL, "Update", ?, ?, NOW())')
        ->execute([$updateID, "Customer submitted review for '{$orderName}'. Notification sent: " . $notifMsg, $orderID]);

    // Add Admin Notification
    require_once __DIR__ . '/../../includes/admin_notif_helper.php';
    sendAdminNotification('Review', $reviewID, 'New Product Review', "Customer #$customerID has submitted a $rating-star review for order #{$order['reference_number']}.");

    $pdo->commit();
    json_success(null, 'Review submitted and voucher requested successfully');
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
