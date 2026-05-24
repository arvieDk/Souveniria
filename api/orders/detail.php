<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_login();

$orderID = trim($_GET['id'] ?? '');
if (empty($orderID)) json_error('Order ID required');

try {
    $stmt = $pdo->prepare('SELECT o.*, c.name as customer_name, c.email as customer_email, c.contact_number, c.created_date as registration_date,
        p.payment_category, p.total_amount_due as payment_total,
        co.subtotal, co.checkout_type
        FROM `order` o
        JOIN customer c ON o.customerID = c.customerID
        LEFT JOIN payment p ON o.paymentID = p.paymentID
        LEFT JOIN checkout co ON o.checkoutID = co.checkoutID
        WHERE o.orderID = ?');
    $stmt->execute([$orderID]);
    $order = $stmt->fetch();
    if (!$order) json_error('Order not found', 404);
    
    // Security: customers can only see their own orders
    if ($_SESSION['role'] === 'customer' && $order['customerID'] != $_SESSION['user_id']) {
        json_error('Unauthorized', 401);
    }
    
    // Get items
    $stmt2 = $pdo->prepare('SELECT d.productID, d.variantID, d.quantity, pr.name, pr.price as current_price, pr.discount_percentage, d.price_at_purchase, pr.description,
        pv.variant_type, pv.variant_label,
        d.custom_text, d.custom_font, d.custom_color,
        (SELECT pi.image_path FROM product_images pi WHERE pi.productID = pr.productID AND pi.display_order = 0 LIMIT 1) as primary_image
        FROM direct d 
        JOIN product pr ON d.productID = pr.productID 
        LEFT JOIN product_variant pv ON d.variantID = pv.variantID
        WHERE d.checkoutID = ?
        UNION ALL
        SELECT il.productID, il.variantID, il.quantity, pr.name, pr.price as current_price, pr.discount_percentage, il.price_at_purchase, pr.description,
        pv2.variant_type, pv2.variant_label,
        il.custom_text, il.custom_font, il.custom_color,
        (SELECT pi.image_path FROM product_images pi WHERE pi.productID = pr.productID AND pi.display_order = 0 LIMIT 1) as primary_image
        FROM item_list il 
        JOIN product pr ON il.productID = pr.productID 
        LEFT JOIN product_variant pv2 ON il.variantID = pv2.variantID
        WHERE il.checkoutID = ?');
    $stmt2->execute([$order['checkoutID'], $order['checkoutID']]);
    $order['items'] = $stmt2->fetchAll();
    
    // Shipping info
    $stmt3 = $pdo->prepare('SELECT sa.*,
        sd.courier_name, sd.amount_due as shipping_fee
        FROM in_ship ish 
        LEFT JOIN shipping_address sa ON ish.shippingAddressID = sa.shippingAddressID
        LEFT JOIN shipment_details sd ON ish.shipmentID = sd.shipmentID
        WHERE ish.orderID = ?');
    $stmt3->execute([$orderID]);
    $order['shipping'] = $stmt3->fetch() ?: null;
    
    // Pickup info
    $stmt4 = $pdo->prepare('SELECT ip.*, 
        ba.first_name as b_first_name, ba.last_name as b_last_name, ba.phone as b_phone,
        ba.country_region as b_country_region, ba.home_address as b_home_address, 
        ba.city_municipality as b_city_municipality, ba.region as b_region, ba.postal_code as b_postal_code, ba.company as b_company, ba.email as b_email,
        ba.barangay as b_barangay, ba.province as b_province
        FROM in_pickup ip
        LEFT JOIN customer_address ba ON ip.customerAddressID = ba.customerAddressID
        WHERE ip.orderID = ?');
    $stmt4->execute([$orderID]);
    $order['pickup'] = $stmt4->fetch() ?: null;
    
    // Payment detail
    if ($order['payment_category'] === 'COD') {
        $stmt5 = $pdo->prepare('SELECT * FROM `cashondelivery` WHERE paymentID = ?');
        $stmt5->execute([$order['paymentID']]);
        $order['payment_detail'] = $stmt5->fetch() ?: null;
    } else {
        $stmt5 = $pdo->prepare('SELECT * FROM `onlinePayment` WHERE paymentID = ?');
        $stmt5->execute([$order['paymentID']]);
        $order['payment_detail'] = $stmt5->fetch() ?: null;
    }
    
    // Voucher info
    $stmt6 = $pdo->prepare('SELECT v.* FROM payment pm JOIN voucher v ON pm.voucherID = v.voucherID WHERE pm.paymentID = ?');
    $stmt6->execute([$order['paymentID']]);
    $order['voucher'] = $stmt6->fetch() ?: null;

    // Review info
    $stmt7 = $pdo->prepare('SELECT * FROM product_review WHERE orderID = ?');
    $stmt7->execute([$orderID]);
    $order['review'] = $stmt7->fetch() ?: null;
    
    // Notifications (For timeline basing)
    $stmt8 = $pdo->prepare('SELECT snapshot_status, snapshot_request, date as milestone_date FROM notification WHERE orderID = ? AND snapshot_status IS NOT NULL ORDER BY date ASC');
    $stmt8->execute([$orderID]);
    $order['milestones'] = $stmt8->fetchAll();
    
    // Pending/Latest Request (Step 11: Cancel/Refund History)
    $stmt9 = $pdo->prepare('SELECT * FROM order_request WHERE orderID = ? ORDER BY requestID DESC LIMIT 1');
    $stmt9->execute([$orderID]);
    $req = $stmt9->fetch();
    $order['pending_request'] = ($req && $req['status'] === 'Pending') ? $req : null;
    // Fetch all requests
    $stmtReqs = $pdo->prepare('SELECT requestID, request_type, reason, description, status, rejection_reason, created_at FROM order_request WHERE orderID = ? ORDER BY created_at ASC');
    $stmtReqs->execute([$orderID]);
    $order['all_requests'] = $stmtReqs->fetchAll();

    // Fetch all status updates from the update table
    $stmtUpdates = $pdo->prepare('
        SELECT u.update_description, u.date, u.adminID, a.name as admin_name 
        FROM `update` u
        LEFT JOIN admin a ON u.adminID = a.adminID
        WHERE u.orderID = ?
        ORDER BY u.date ASC
    ');
    $stmtUpdates->execute([$orderID]);
    $order['update_table_logs'] = $stmtUpdates->fetchAll();
    
    unset($order['proof_of_delivery_img']);
    
    json_success($order);
    
} catch (PDOException $e) {
    json_error('Database Error: ' . $e->getMessage(), 500);
}
