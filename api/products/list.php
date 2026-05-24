<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

$search = $_GET['search'] ?? '';
$category = $_GET['category'] ?? '';
$categoryId = $_GET['categoryId'] ?? '';
$sort = $_GET['sort'] ?? 'newest';
$page = max(1, intval($_GET['page'] ?? 1));
$limit = intval($_GET['limit'] ?? 12);
$filter = $_GET['filter'] ?? ''; // new, customize, hot, sale
$is_admin = (isset($_SESSION['role']) && $_SESSION['role'] === 'admin');

$offset = ($page - 1) * $limit;

try {
    $where = [];
    $params = [];
    
    // Default: only show non-deleted unless visibility is explicitly set to deleted
    if (empty($_GET['visibility'])) {
        $where[] = 'p.is_deleted = FALSE';
        if (!$is_admin) $where[] = 'p.is_hidden = FALSE';
    }
    
    if (!empty($search)) {
        $where[] = '(p.name LIKE ? OR p.description LIKE ?)';
        $params[] = "%$search%";
        $params[] = "%$search%";
    }
    
    if (!empty($category)) {
        $where[] = 'c.product_type = ?';
        $params[] = $category;
    }
    
    if (!empty($categoryId)) {
        $where[] = 'p.categoryID = ?';
        $params[] = $categoryId;
    }

    $stockStatus = $_GET['stock_status'] ?? '';
    if ($stockStatus === 'instock') {
        $where[] = 'p.stock > 10';
    } elseif ($stockStatus === 'lowstock') {
        $where[] = 'p.stock > 0 AND p.stock <= 10';
    } elseif ($stockStatus === 'outofstock') {
        $where[] = 'p.stock = 0';
    }

    $visibility = $_GET['visibility'] ?? '';
    if ($visibility === 'visible') {
        $where[] = 'p.is_hidden = FALSE AND p.is_deleted = FALSE';
    } elseif ($visibility === 'hidden') {
        $where[] = 'p.is_hidden = TRUE AND p.is_deleted = FALSE';
    } elseif ($visibility === 'deleted') {
        $where[] = 'p.is_deleted = TRUE';
    }

    // New Filters
    if ($filter === 'new') {
        // Only products newly posted within the current month
        $where[] = 'YEAR(p.created_date) = YEAR(CURDATE()) AND MONTH(p.created_date) = MONTH(CURDATE())';
    } elseif ($filter === 'customize') {
        // Show all customizable products
        $where[] = 'p.is_customizable = 1';
    } elseif ($filter === 'hot') {
        // Hot Products: purchased >= 10 OR viewed >= 50
        $where[] = '(p.view_count >= 50 OR (SELECT IFNULL(SUM(il.quantity), 0) FROM item_list il JOIN `order` o ON il.checkoutID = o.checkoutID WHERE il.productID = p.productID AND o.status = "Completed") >= 10)';
    } elseif ($filter === 'popular') {
        // Popular Products: viewed >= 100
        $where[] = 'p.view_count >= 100';
    } elseif ($filter === 'sale') {
        // Sale Products: discount_percentage > 0
        $where[] = 'p.discount_percentage > 0';
    }

    $whereSQL = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';
    
    // Order logic
    $orderSQL = 'ORDER BY p.created_date DESC';
    if ($filter === 'hot') {
        // Hot Products: determined by most viewed and most purchased
        $orderSQL = 'ORDER BY (p.view_count + (SELECT IFNULL(SUM(il.quantity), 0) FROM item_list il WHERE il.productID = p.productID)) DESC';
    } else {
        switch ($sort) {
            case 'price_asc':  $orderSQL = 'ORDER BY p.price ASC'; break;
            case 'price_desc': $orderSQL = 'ORDER BY p.price DESC'; break;
            case 'name_asc':   $orderSQL = 'ORDER BY p.name ASC'; break;
            case 'name_desc':  $orderSQL = 'ORDER BY p.name DESC'; break;
            case 'hot':        $orderSQL = 'ORDER BY p.view_count DESC'; break;
            default:           $orderSQL = 'ORDER BY p.created_date DESC'; break;
        }
    }
    
    $countSQL = "SELECT COUNT(*) FROM product p JOIN category c ON p.categoryID = c.categoryID $whereSQL";
    $countStmt = $pdo->prepare($countSQL);
    $countStmt->execute($params);
    $total = $countStmt->fetchColumn();
    
    $sql = "SELECT p.*, c.product_type as category_name, c.sorting_type,
            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image,
            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1 OFFSET 1) as secondary_image
            FROM product p
            JOIN category c ON p.categoryID = c.categoryID
            $whereSQL
            $orderSQL
            LIMIT $limit OFFSET $offset";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $products = $stmt->fetchAll();

    foreach ($products as &$pItem) {
        $vStmt = $pdo->prepare('SELECT variant_label, stock FROM product_variant WHERE productID = ? ORDER BY variant_label ASC');
        $vStmt->execute([$pItem['productID']]);
        $pItem['variants'] = $vStmt->fetchAll();
    }

    json_success([
        'products' => $products,
        'total' => intval($total),
        'pages' => ceil($total / $limit),
        'current_page' => $page
    ]);
    
} catch (PDOException $e) {
    json_error('Server error', 500);
}
