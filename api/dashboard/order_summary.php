<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

try {
    $year = $_GET['year'] ?? date('Y');
    $month = $_GET['month'] ?? '';
    $status = $_GET['status'] ?? '';

    $sql = "SELECT o.orderID, o.reference_number, o.order_date, o.status, o.item_amount_due, c.name as customer_name
            FROM `order` o
            JOIN customer c ON o.customerID = c.customerID
            WHERE YEAR(o.order_date) = ?";
    
    $params = [$year];
    if (!empty($month)) {
        $sql .= " AND MONTH(o.order_date) = ?";
        $params[] = $month;
    }
    
    if (!empty($status)) {
        if ($status === 'Returned') {
            $sql .= " AND (
                o.status = 'Refunded'
                OR o.orderID IN (
                    SELECT DISTINCT u.orderID 
                    FROM `update` u 
                    WHERE u.orderID IS NOT NULL 
                      AND (u.update_description LIKE '%Refunded%' OR u.update_description LIKE '%Refund => Approve%')
                )
            )";
        } else {
            $sql .= " AND o.status = ?";
            $params[] = $status;
        }
    }
    
    $sql .= " ORDER BY o.order_date DESC LIMIT 50";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $orders = $stmt->fetchAll();
    
    json_success($orders);
} catch (PDOException $e) {
    json_error('Failed to fetch order summary', 500);
}
