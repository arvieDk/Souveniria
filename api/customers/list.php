<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

$page = max(1, intval($_GET['page'] ?? 1));
$limit = 20;
$offset = ($page - 1) * $limit;
$search = $_GET['search'] ?? '';
$sort = $_GET['sort'] ?? 'newest';

try {
    $where = [];
    $params = [];
    
    if (!empty($search)) {
        $where[] = '(name LIKE ? OR email LIKE ? OR contact_number LIKE ?)';
        $params[] = "%$search%";
        $params[] = "%$search%";
        $params[] = "%$search%";
    }
    
    $whereSQL = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';
    
    $orderSQL = 'ORDER BY created_date DESC';
    switch ($sort) {
        case 'oldest': $orderSQL = 'ORDER BY created_date ASC'; break;
        case 'orders-desc': $orderSQL = 'ORDER BY order_count DESC'; break;
        case 'orders-asc': $orderSQL = 'ORDER BY order_count ASC'; break;
    }

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM customer $whereSQL");
    $countStmt->execute($params);
    $total = $countStmt->fetchColumn();
    
    $stmt = $pdo->prepare("SELECT customerID, name, email, contact_number, customer_type, photo, created_date,
        (SELECT COUNT(*) FROM `order` WHERE customerID = customer.customerID) as order_count
        FROM customer 
        $whereSQL 
        $orderSQL 
        LIMIT $limit OFFSET $offset");
    $stmt->execute($params);
    $customers = $stmt->fetchAll();
    
    json_success([
        'customers' => $customers,
        'total' => $total,
        'page' => $page,
        'total_pages' => ceil($total / $limit)
    ]);
    
} catch (PDOException $e) {
    json_error('Failed to fetch customers', 500);
}
