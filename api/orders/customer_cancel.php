<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$orderID = trim($input['orderID'] ?? '');
$reason = trim($input['reason'] ?? '');
$customerID = $_SESSION['user_id'];

if (empty($orderID)) json_error('Order ID required');
if (empty($reason)) json_error('Please select a reason for cancellation');

try {
    $stmt = $pdo->prepare('SELECT status, reference_number FROM `order` WHERE orderID = ? AND customerID = ?');
    $stmt->execute([$orderID, $customerID]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    
    // Check if we can cancel
    if (!in_array($order['status'], ['Pending', 'Processing'])) {
        json_error("Cannot cancel an order in {$order['status']} status");
    }

    $pdo->beginTransaction();
    
    // Set to Cancel Requested
    $pdo->prepare('UPDATE `order` SET status = "Cancel Requested" WHERE orderID = ?')
        ->execute([$orderID]);

    // Insert into order_request
    $requestID = generateID('order_request', 'requestID', 'OREQ');
    $stmtReq = $pdo->prepare('INSERT INTO order_request (requestID, orderID, customerID, request_type, reason, description, status) VALUES (?, ?, ?, "Cancellation", ?, "Customer requested cancellation via portal", "Pending")');
    $stmtReq->execute([$requestID, $orderID, $customerID, $reason]);

    // Add Notification
    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
    $pdo->prepare('INSERT INTO notification (notificationID, customerID, orderID, snapshot_request, snapshot_status, requestID, description, is_read, date) VALUES (?, ?, ?, "Cancellation", "Cancel Requested", ?, ?, 0, NOW())')
        ->execute([$notificationID, $customerID, $orderID, $requestID, "You have requested to cancel order #{$order['reference_number']}. Pending Admin Approval."]);
        
    // Add Admin Changelog
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, NULL, ?)')
        ->execute([$logID, "Order #{$order['reference_number']} cancellation requested by customer. Reason: $reason"]);

    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, NULL, ?, "Update", ?)')
        ->execute([$updateID, $logID, "Order Cancellation Requested: $reason (Order Reference: {$order['reference_number']})"]);
    
    // Standardized Admin Notification
    require_once __DIR__ . '/../../includes/admin_notif_helper.php';
    sendAdminNotification('Request', $requestID, 'Order Cancellation Request', "Customer has requested to cancel order #{$order['reference_number']}. Reason: $reason");

    $pdo->commit();
    json_success(null, 'Order cancellation requested successfully');
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
