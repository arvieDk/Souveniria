<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
date_default_timezone_set('Asia/Manila');

// Allow calling via CLI or GET/POST (for ajax triggers)
$is_cli = (php_sapi_name() === 'cli');

try {
    // 1. Fetch active shipping orders
    $stmt = $pdo->query("
        SELECT o.*, c.name as customer_name, c.customerID,
               sa.region, sa.province,
               sd.courier_name
        FROM `order` o
        JOIN customer c ON o.customerID = c.customerID
        LEFT JOIN in_ship ish ON o.orderID = ish.orderID
        LEFT JOIN shipping_address sa ON ish.shippingAddressID = sa.shippingAddressID
        LEFT JOIN shipment_details sd ON ish.shipmentID = sd.shipmentID
        WHERE (o.order_mode != 'Pickup' AND o.status IN ('Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery', 'Delivered'))
           OR (o.order_mode = 'Pickup' AND o.status = 'Ready for Pickup')
    ");
    $orders = $stmt->fetchAll();

    $updatesCount = 0;

    foreach ($orders as $o) {
        $orderID = $o['orderID'];
        $currentStatus = $o['status'];
        
        // 2. Classify Tier & Region
        $isExpress = (stripos($o['courier_name'] ?? '', 'express') !== false);
        $tier = $isExpress ? 'Express' : 'Standard';
        
        $regionName = strtoupper($o['region'] ?? '');
        $provinceName = strtoupper($o['province'] ?? '');
        
        // Very basic Philippines classification logic (assuming strings like "Region V", "NCR", "Cebu", etc)
        // Adjust strings as necessary based on how the address is stored.
        $visMinKeywords = ['VISAYAS', 'MINDANAO', 'CEBU', 'ILOILO', 'DAVAO', 'BOHOL', 'LEYTE', 'SAMAR', 'NEGROS', 'ZAMBOANGA', 'PALAWAN', 'REGION VI', 'REGION VII', 'REGION VIII', 'REGION IX', 'REGION X', 'REGION XI', 'REGION XII', 'REGION XIII', 'CARAGA', 'BARMM'];
        
        $isVisMin = false;
        foreach ($visMinKeywords as $kw) {
            if (strpos($regionName, $kw) !== false || strpos($provinceName, $kw) !== false) {
                $isVisMin = true; break;
            }
        }
        $regionCat = $isVisMin ? 'VisMin' : 'Luzon';
        
        // Auto-Cancel Logic for Pickup Orders (72 Hours)
        if ($currentStatus === 'Ready for Pickup') {
            $stmtRdy = $pdo->prepare("SELECT date FROM `update` WHERE orderID = ? AND update_description = 'Ready for Pickup' ORDER BY date DESC LIMIT 1");
            $stmtRdy->execute([$orderID]);
            $rdyTime = $stmtRdy->fetchColumn();
            
            if ($rdyTime) {
                $hoursSinceReady = (time() - strtotime($rdyTime)) / 3600;
                if ($hoursSinceReady >= 72) {
                    $pdo->beginTransaction();
                    $pdo->prepare('UPDATE `order` SET status = "Item Not Picked Up by Customer" WHERE orderID = ?')->execute([$orderID]);
                    
                    // Restock items
                    $items = $pdo->prepare('SELECT productID, quantity FROM item_list WHERE checkoutID = (SELECT checkoutID FROM `order` WHERE orderID = ?) UNION ALL SELECT productID, quantity FROM direct WHERE checkoutID = (SELECT checkoutID FROM `order` WHERE orderID = ?)');
                    $items->execute([$orderID, $orderID]);
                    foreach ($items->fetchAll() as $item) {
                        $pdo->prepare('UPDATE product SET stock = stock + ? WHERE productID = ?')
                            ->execute([$item['quantity'], $item['productID']]);
                    }
                    
                    // Notifications
                    $notifMsg = "Important: Your order was not picked up within the 3-day window and has been automatically cancelled.";
                    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
                    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Order Auto-Cancelled", "Order", ?, "Item Not Picked Up by Customer", ?, 0, NOW())')
                        ->execute([$notificationID, $o['customerID'], $orderID, $notifMsg]);
                    
                    $updateID = generateID('update', 'updateID', 'UPD');
                    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) VALUES (?, NULL, NULL, "Update", "Order Cancelled (Auto - Not Picked Up)", ?, NOW())')
                        ->execute([$updateID, $orderID]);
                        
                    $pdo->commit();
                    $updatesCount++;
                }
            }
            continue;
        }
        
        // Auto-Complete Logic for Delivered Orders (72 Hours)
        if ($currentStatus === 'Delivered') {
            $stmtDel = $pdo->prepare("SELECT date FROM `update` WHERE orderID = ? AND update_description LIKE 'Delivered%' ORDER BY date DESC LIMIT 1");
            $stmtDel->execute([$orderID]);
            $delTime = $stmtDel->fetchColumn();
            
            if ($delTime) {
                $hoursSinceDelivered = (time() - strtotime($delTime)) / 3600;
                if ($hoursSinceDelivered >= 72) {
                    // Auto-complete
                    $pdo->beginTransaction();
                    $pdo->prepare('UPDATE `order` SET status = "Completed" WHERE orderID = ?')->execute([$orderID]);
                    $pdo->prepare('UPDATE `payment` SET payment_status = "Paid" WHERE paymentID = ?')->execute([$o['paymentID']]);
                    
                    // Notifications
                    $notifMsg = "Order Completed. The 72-hour refund/return window has expired.";
                    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
                    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Order Auto-Completed", "Order", ?, "Completed", ?, 0, NOW())')
                        ->execute([$notificationID, $o['customerID'], $orderID, $notifMsg]);
                    
                    $updateID = generateID('update', 'updateID', 'UPD');
                    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) VALUES (?, NULL, NULL, "Update", "Order Completed (Auto-Complete)", ?, NOW())')
                        ->execute([$updateID, $orderID]);
                        
                    $pdo->commit();
                    $updatesCount++;
                }
            }
            continue; // Skip the transit logic if already delivered
        }

        // Define hierarchy of statuses to know if target is greater than current
        $hierarchy = [
            'Pickup by Trusted Courier' => 1,
            'In Transit' => 2,
            'Arrived at Local Delivery Hub' => 3,
            'Item Out for Delivery' => 4,
            'Delivered' => 5
        ];
        
        $currentLvl = $hierarchy[$currentStatus] ?? 0;
        if ($currentLvl === 0 || $currentLvl === 5) continue; // Already delivered or unknown status

        // 3. Transit Tracking Matrix Evaluation (Step-by-Step)
        // Fetch the timestamp of the CURRENT status
        $stmtCurr = $pdo->prepare("SELECT date FROM `update` WHERE orderID = ? AND update_description = ? ORDER BY date DESC LIMIT 1");
        $stmtCurr->execute([$orderID, $currentStatus]);
        $currTime = $stmtCurr->fetchColumn();
        
        if (!$currTime) {
            // Safety fallback: if the exact status row is missing, find the earliest valid shipping date
            $stmtFallback = $pdo->prepare("SELECT date FROM `update` WHERE orderID = ? AND update_description IN ('Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery') ORDER BY date ASC LIMIT 1");
            $stmtFallback->execute([$orderID]);
            $currTime = $stmtFallback->fetchColumn();
        }
        
        if (!$currTime) continue; // Ultimate safety fallback
        
        $hoursElapsed = (time() - strtotime($currTime)) / 3600;
        
        // Define required hours to advance to the NEXT step
        $hoursNeeded = 999;
        $targetStatus = $currentStatus;
        
        if ($regionCat === 'Luzon' && $tier === 'Express') {
            if ($currentStatus === 'Pickup by Trusted Courier') { $hoursNeeded = 4; $targetStatus = 'In Transit'; }
            elseif ($currentStatus === 'In Transit') { $hoursNeeded = 12; $targetStatus = 'Arrived at Local Delivery Hub'; }
            elseif ($currentStatus === 'Arrived at Local Delivery Hub') { $hoursNeeded = 8; $targetStatus = 'Item Out for Delivery'; }
            elseif ($currentStatus === 'Item Out for Delivery') { $hoursNeeded = 4; $targetStatus = 'Delivered'; }
        } 
        elseif ($regionCat === 'Luzon' && $tier === 'Standard') {
            if ($currentStatus === 'Pickup by Trusted Courier') { $hoursNeeded = 12; $targetStatus = 'In Transit'; }
            elseif ($currentStatus === 'In Transit') { $hoursNeeded = 36; $targetStatus = 'Arrived at Local Delivery Hub'; }
            elseif ($currentStatus === 'Arrived at Local Delivery Hub') { $hoursNeeded = 24; $targetStatus = 'Item Out for Delivery'; }
            elseif ($currentStatus === 'Item Out for Delivery') { $hoursNeeded = 6; $targetStatus = 'Delivered'; }
        }
        elseif ($regionCat === 'VisMin' && $tier === 'Express') {
            if ($currentStatus === 'Pickup by Trusted Courier') { $hoursNeeded = 6; $targetStatus = 'In Transit'; }
            elseif ($currentStatus === 'In Transit') { $hoursNeeded = 24; $targetStatus = 'Arrived at Local Delivery Hub'; }
            elseif ($currentStatus === 'Arrived at Local Delivery Hub') { $hoursNeeded = 12; $targetStatus = 'Item Out for Delivery'; }
            elseif ($currentStatus === 'Item Out for Delivery') { $hoursNeeded = 6; $targetStatus = 'Delivered'; }
        }
        elseif ($regionCat === 'VisMin' && $tier === 'Standard') {
            if ($currentStatus === 'Pickup by Trusted Courier') { $hoursNeeded = 24; $targetStatus = 'In Transit'; }
            elseif ($currentStatus === 'In Transit') { $hoursNeeded = 60; $targetStatus = 'Arrived at Local Delivery Hub'; }
            elseif ($currentStatus === 'Arrived at Local Delivery Hub') { $hoursNeeded = 24; $targetStatus = 'Item Out for Delivery'; }
            elseif ($currentStatus === 'Item Out for Delivery') { $hoursNeeded = 8; $targetStatus = 'Delivered'; }
        }
        
        if ($hoursElapsed >= $hoursNeeded) {
            // Update to target status! (Simulating the webhook but locally)
            $pdo->beginTransaction();
            $pdo->prepare('UPDATE `order` SET status = ? WHERE orderID = ?')->execute([$targetStatus, $orderID]);
            
            if ($targetStatus === 'Delivered') {
                $pdo->prepare('UPDATE `payment` SET payment_status = "Paid" WHERE paymentID = ?')->execute([$o['paymentID']]);
                $pdo->prepare('UPDATE cashOnDelivery SET is_received_by_customer = 1, collection_date = NOW() WHERE paymentID = ?')->execute([$o['paymentID']]);
                $pdo->prepare('UPDATE onlinePayment SET is_successfull = TRUE WHERE paymentID = ?')->execute([$o['paymentID']]);
            }
            
            $notifMsg = $targetStatus;
            
            $notificationID = generateID('notification', 'notificationID', 'NOTIF');
            $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Courier Update (Auto)", "Order", ?, ?, ?, 0, NOW())')
                ->execute([$notificationID, $o['customerID'], $orderID, $targetStatus, $notifMsg]);
            
            $updateID = generateID('update', 'updateID', 'UPD');
            $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description, orderID, date) VALUES (?, NULL, NULL, "Update", ?, ?, NOW())')
                ->execute([$updateID, $notifMsg, $orderID]);
                
            $pdo->commit();
            $updatesCount++;
        }
    }

    if (basename(__FILE__) == basename($_SERVER["SCRIPT_FILENAME"])) {
        echo json_encode(['success' => true, 'updates' => $updatesCount, 'message' => "Cron completed successfully. Processed $updatesCount transition(s)."]);
    }
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if (basename(__FILE__) == basename($_SERVER["SCRIPT_FILENAME"])) {
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }
}
