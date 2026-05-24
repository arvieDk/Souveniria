<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';

$productID = trim($_GET['productID'] ?? '');
try {
    if (!empty($productID)) {
        $stmt = $pdo->prepare('SELECT pr.*, c.name as customer_name, o.customerID, 
            COALESCE(vr.status, "None") as voucher_request_status, vr.requestID,
            (SELECT COUNT(*) FROM voucher_allocation va WHERE va.reviewID = pr.reviewID) as is_rewarded,
            (SELECT GROUP_CONCAT(p_all.name SEPARATOR ", ") FROM (
                SELECT p.name, il.checkoutID FROM item_list il JOIN product p ON il.productID = p.productID
                UNION ALL
                SELECT p.name, d.checkoutID FROM direct d JOIN product p ON d.productID = p.productID
            ) p_all WHERE p_all.checkoutID = o.checkoutID) as product_name
            FROM product_review pr
            JOIN `order` o ON pr.orderID = o.orderID JOIN customer c ON o.customerID = c.customerID
            LEFT JOIN voucher_request vr ON pr.reviewID = vr.reviewID
            WHERE o.checkoutID IN (
                SELECT checkoutID FROM item_list WHERE productID = ?
                UNION
                SELECT checkoutID FROM direct WHERE productID = ?
            )
            ORDER BY pr.date DESC');
        $stmt->execute([$productID, $productID]);
    } else {
        $stmt = $pdo->query('SELECT pr.*, c.name as customer_name, o.customerID, 
            COALESCE(vr.status, "None") as voucher_request_status, vr.requestID,
            (SELECT COUNT(*) FROM voucher_allocation va WHERE va.reviewID = pr.reviewID) as is_rewarded,
            (SELECT GROUP_CONCAT(p_all.name SEPARATOR ", ") FROM (
                SELECT p.name, il.checkoutID FROM item_list il JOIN product p ON il.productID = p.productID
                UNION ALL
                SELECT p.name, d.checkoutID FROM direct d JOIN product p ON d.productID = p.productID
            ) p_all WHERE p_all.checkoutID = o.checkoutID) as product_name
            FROM product_review pr
            JOIN `order` o ON pr.orderID = o.orderID JOIN customer c ON o.customerID = c.customerID
            LEFT JOIN voucher_request vr ON pr.reviewID = vr.reviewID
            ORDER BY pr.date DESC LIMIT 50');
    }
    json_success($stmt->fetchAll());
} catch (PDOException $e) { json_error('Database Error: ' . $e->getMessage(), 500); }
