<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$requestID = trim($input['requestID'] ?? '');
$action = $input['action'] ?? ''; // 'Approve' or 'Reject'
$rejectionReason = $input['rejectionReason'] ?? '';

if (empty($requestID)) json_error('Request ID required');
if (!in_array($action, ['Approve', 'Reject'])) json_error('Invalid action. Must be Approve or Reject.');

try {
    // 1. Fetch the Request and Order details
    $stmt = $pdo->prepare('
        SELECT r.*, o.reference_number 
        FROM order_request r 
        JOIN `order` o ON r.orderID = o.orderID 
        WHERE r.requestID = ? AND r.status = "Pending"
    ');
    $stmt->execute([$requestID]);
    $req = $stmt->fetch();
    
    if (!$req) json_error('Pending request not found', 404);
    
    $orderID = $req['orderID'];
    $adminID = $_SESSION['user_id'];
    
    $pdo->beginTransaction();
    
    // 2. Update Request Status & Save Rejection Reason if applicable
    $newReqStatus = ($action === 'Approve') ? 'Approved' : 'Rejected';
    $pdo->prepare('UPDATE order_request SET status = ?, rejection_reason = ? WHERE requestID = ?')
        ->execute([$newReqStatus, ($action === 'Reject' ? $rejectionReason : NULL), $requestID]);
        
    // 3. Determine the outcome and notification text (PRE-PROCESS)
    $newOrderStatus = null;
    $notificationDescription = "";
    $finalNotifStatus = ($action === 'Approve') ? 'Approved' : 'Rejected';

    if ($action === 'Approve') {
        if ($req['request_type'] === 'Cancellation') {
            $newOrderStatus = 'Cancelled';
            $notificationDescription = "Your cancellation request for your order #{$req['reference_number']} has been APPROVED.";
        } else if ($req['request_type'] === 'Refund') {
            $newOrderStatus = 'Refunded';
            $notificationDescription = "Your refund request for your order #{$req['reference_number']} has been APPROVED and is being processed.";
        }
    } else {
        if ($req['request_type'] === 'Cancellation') {
            $newOrderStatus = 'Processing'; 
            $notificationDescription = "Your cancellation request for your order #{$req['reference_number']} was REJECTED.";
        } else {
            $newOrderStatus = 'Delivered';
            $notificationDescription = "Your refund request for your order #{$req['reference_number']} was REJECTED.";
        }
        if ($rejectionReason) {
            $notificationDescription .= " Reason: " . $rejectionReason;
        }
    }

    // 4. Notify Customer (STORE FIRST per user request)
    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_request, snapshot_status, requestID, description, is_read, date) 
                   VALUES (?, ?, "Request Status Update", "Order", ?, ?, ?, ?, ?, 0, NOW())')
        ->execute([$notificationID, $req['customerID'], $orderID, $req['request_type'], $finalNotifStatus, $requestID, $notificationDescription]);

    // 5. Update Order Status
    $pdo->prepare('UPDATE `order` SET status = ? WHERE orderID = ?')->execute([$newOrderStatus, $orderID]);
        
    // 6. Post-update operations (Restocking, etc)
    if ($action === 'Approve') {
        // Fetch from item_list
        $items = $pdo->prepare('SELECT productID, variantID, quantity FROM item_list WHERE checkoutID = (SELECT checkoutID FROM `order` WHERE orderID = ?)');
        $items->execute([$orderID]);
        $orderItems = $items->fetchAll();
        
        // Fetch from direct checkout if not found in item_list
        if (empty($orderItems)) {
            $directs = $pdo->prepare('SELECT productID, variantID, quantity FROM direct WHERE checkoutID = (SELECT checkoutID FROM `order` WHERE orderID = ?)');
            $directs->execute([$orderID]);
            $orderItems = $directs->fetchAll();
        }

        foreach ($orderItems as $item) {
            if (!empty($item['variantID'])) {
                $pdo->prepare('UPDATE product_variant SET stock = stock + ? WHERE variantID = ?')
                    ->execute([$item['quantity'], $item['variantID']]);
            }
            $pdo->prepare('UPDATE product SET stock = stock + ? WHERE productID = ?')
                ->execute([$item['quantity'], $item['productID']]);
        }
    }

    // 7. Admin Logs
    $logMsg = "Admin {$action}D {$req['request_type']} request for Order #{$req['reference_number']}.";
    if ($action === 'Reject' && $rejectionReason) $logMsg .= " Reason: " . $rejectionReason;
    
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, $logMsg]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) 
                   VALUES (?, ?, ?, "Update", ?, ?, NOW())')
        ->execute([$updateID, $adminID, $logID, "Processed {$req['request_type']} => {$action}" . ($action === 'Reject' ? " (Reason: $rejectionReason)" : "") . " (Order: {$req['reference_number']})", $orderID]);

    $pdo->commit();
    json_success(null, "Request {$action} successfully.");
    
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
