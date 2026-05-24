<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$requestID = trim($input['requestID'] ?? '');
$reviewID = trim($input['reviewID'] ?? '');
$voucherID = trim($input['voucherID'] ?? '');

if (empty($requestID) && empty($reviewID)) json_error('Request ID or Review ID required');
if (empty($voucherID)) json_error('Please select a voucher to grant');

try {
    $pdo->beginTransaction();

    // 1. Get the data
    if (!empty($requestID)) {
        $stmt = $pdo->prepare('SELECT vr.customerID, vr.status, vr.reviewID, pr.orderID 
                               FROM voucher_request vr 
                               JOIN product_review pr ON vr.reviewID = pr.reviewID
                               WHERE vr.requestID = ?');
        $stmt->execute([$requestID]);
    } else {
        $stmt = $pdo->prepare('SELECT o.customerID, pr.reviewID, pr.orderID, 
                               (SELECT status FROM voucher_request WHERE reviewID = pr.reviewID LIMIT 1) as status
                               FROM product_review pr
                               JOIN `order` o ON pr.orderID = o.orderID
                               WHERE pr.reviewID = ?');
        $stmt->execute([$reviewID]);
    }
    $request = $stmt->fetch();

    if (!$request) json_error('Voucher request or Review not found', 404);
    if (($request['status'] ?? '') === 'Approved') json_error('This review has already been rewarded with a voucher');

    // 2. Grant the voucher (Allocate)
    $codeID = generateID('voucher_allocation', 'codeID', 'VALL');
    $stmtAlloc = $pdo->prepare('INSERT INTO voucher_allocation (codeID, voucherID, reviewID, status, created_date) VALUES (?, ?, ?, "Active", NOW())');
    $stmtAlloc->execute([$codeID, $voucherID, $request['reviewID']]);
    
    // 3. Update request status (if exists)
    if ($requestID) {
        $stmtUpdate = $pdo->prepare('UPDATE voucher_request SET status = "Approved" WHERE requestID = ?');
        $stmtUpdate->execute([$requestID]);
    } else {
        // Just in case there's an existing request linked to this reviewID
        $pdo->prepare('UPDATE voucher_request SET status = "Approved" WHERE reviewID = ?')->execute([$request['reviewID']]);
    }

    // 4. Notify Customer
    $stmtVoucher = $pdo->prepare('SELECT name FROM voucher WHERE voucherID = ?');
    $stmtVoucher->execute([$voucherID]);
    $voucherName = $stmtVoucher->fetchColumn() ?: 'a shop voucher';
    
    $notifMsg = "Good news! Your review was appreciated and you've been granted: $voucherName. Check your voucher wallet!";
    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
    $stmtNotif = $pdo->prepare('INSERT INTO notification (notificationID, customerID, orderID, snapshot_request, snapshot_status, description, is_read, date) VALUES (?, ?, ?, "Reward", "Approved", ?, 0, NOW())');
    $stmtNotif->execute([$notificationID, $request['customerID'], $request['orderID'], $notifMsg]);

    // 5. Log Action
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, "Admin granted voucher (ID: $voucherID) for review ID: " . $request['reviewID']]);

    $pdo->commit();
    json_success(null, 'Voucher successfully granted to customer');

} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
