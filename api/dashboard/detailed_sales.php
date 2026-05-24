<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

try {
    $year = $_GET['year'] ?? date('Y');
    $month = $_GET['month'] ?? '';

    $sql = "SELECT o.reference_number, o.order_date, p.name as product_name, il.quantity, il.price_at_purchase as price, (il.quantity * il.price_at_purchase) as total_price
            FROM `order` o
            JOIN item_list il ON o.checkoutID = il.checkoutID
            JOIN product p ON il.productID = p.productID
            WHERE o.status = 'Completed' AND YEAR(o.order_date) = ?";
    
    $params = [$year];
    if (!empty($month)) {
        $sql .= " AND MONTH(o.order_date) = ?";
        $params[] = $month;
    }
    
    $sql .= " ORDER BY o.order_date DESC";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $sales = $stmt->fetchAll();
    
    json_success($sales);
} catch (PDOException $e) {
    json_error('Failed to fetch detailed sales', 500);
}
