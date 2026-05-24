<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

// Synchronously run the courier update before fetching the orders so the data is always 100% dynamic and live!
require_once __DIR__ . '/courier_cron.php';

$customerID = $_SESSION['user_id'];
$page = max(1, intval($_GET['page'] ?? 1));
$limit = 10;
$offset = ($page - 1) * $limit;
$status = $_GET['status'] ?? '';

try {
    $where = 'WHERE o.customerID = ?';
    $params = [$customerID];
    
    if ($status === 'to_rate') {
        $where .= ' AND o.status = "Completed" AND NOT EXISTS (SELECT 1 FROM product_review pr WHERE pr.orderID = o.orderID)';
    } else if ($status === 'history') {
        $where .= ' AND o.status IN ("Cancelled", "Refunded", "Completed")';
    } else if (!empty($status)) {
        $statusArray = explode(',', $status);
        $placeholders = implode(',', array_fill(0, count($statusArray), '?'));
        $where .= " AND o.status IN ($placeholders)";
        $params = array_merge($params, $statusArray);
    }
    
    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM `order` o $where");
    $countStmt->execute($params);
    $total = $countStmt->fetchColumn();
    
    $stmt = $pdo->prepare("SELECT o.*, p.payment_category, p.total_amount_due,
        o.reference_number
        FROM `order` o
        LEFT JOIN payment p ON o.paymentID = p.paymentID
        $where
        ORDER BY o.created_date DESC
        LIMIT $limit OFFSET $offset");
    $stmt->execute($params);
    $orders = $stmt->fetchAll();
    
    // Get product info for each order
    foreach ($orders as &$order) {
        // Check direct checkout
        $stmt2 = $pdo->prepare('SELECT d.productID, d.variantID, d.quantity, pr.name, pr.price,
            pv.variant_type, pv.variant_label,
            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = pr.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
            FROM direct d
            JOIN checkout co ON d.checkoutID = co.checkoutID
            JOIN product pr ON d.productID = pr.productID
            LEFT JOIN product_variant pv ON d.variantID = pv.variantID
            WHERE co.checkoutID = ?');
        $stmt2->execute([$order['checkoutID']]);
        $directItems = $stmt2->fetchAll();
        
        // Check cart checkout
        $stmt3 = $pdo->prepare('SELECT il.productID, il.variantID, pr.name, pr.price, il.quantity,
            pv.variant_type, pv.variant_label,
            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = pr.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
            FROM item_list il
            JOIN product pr ON il.productID = pr.productID
            LEFT JOIN product_variant pv ON il.variantID = pv.variantID
            WHERE il.checkoutID = ?');
        $stmt3->execute([$order['checkoutID']]);
        $cartItems = $stmt3->fetchAll();
        
        $order['items'] = array_merge($directItems, $cartItems);
        unset($order['proof_of_delivery_img']);
        
        // Fetch review details
        $stmtRev = $pdo->prepare('SELECT rating, description, date FROM product_review WHERE orderID = ?');
        $stmtRev->execute([$order['orderID']]);
        $review = $stmtRev->fetch();
        $order['review'] = $review ? [
            'rating' => intval($review['rating']),
            'description' => $review['description'],
            'date' => $review['date']
        ] : null;

        // Fetch requests for status association
        $stmtReqs = $pdo->prepare('SELECT requestID, request_type, reason, description, status, rejection_reason, created_at FROM order_request WHERE orderID = ? ORDER BY created_at ASC');
        $stmtReqs->execute([$order['orderID']]);
        $order['all_requests'] = $stmtReqs->fetchAll();

        // Fetch all updates
        $stmtUpdates = $pdo->prepare('
            SELECT u.update_description, u.date, u.adminID, a.name as admin_name 
            FROM `update` u
            LEFT JOIN admin a ON u.adminID = a.adminID
            WHERE u.orderID = ?
            ORDER BY u.date ASC
        ');
        $stmtUpdates->execute([$order['orderID']]);
        $order['update_table_logs'] = $stmtUpdates->fetchAll();
    }
    
    json_success(['orders' => $orders, 'total' => $total, 'page' => $page, 'total_pages' => ceil($total / $limit)]);
    
} catch (PDOException $e) {
    json_error('Failed to fetch orders', 500);
}
