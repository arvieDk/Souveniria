<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

// Synchronously run the courier update before fetching the orders so the data is always 100% dynamic and live!
require_once __DIR__ . '/courier_cron.php';

$page = max(1, intval($_GET['page'] ?? 1));
$limit = 15;
$offset = ($page - 1) * $limit;
$search = $_GET['search'] ?? '';
$status = $_GET['status'] ?? '';
$sort = $_GET['sort'] ?? '';

try {
    $where = [];
    $params = [];
    
    if (!empty($search)) {
        $where[] = '(o.reference_number LIKE ? OR c.name LIKE ? OR c.email LIKE ?)';
        $params[] = "%$search%";
        $params[] = "%$search%";
        $params[] = "%$search%";
    }
    if (!empty($status)) {
        $where[] = 'o.status = ?';
        $params[] = $status;
    }
    
    $whereSQL = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';
    
    $orderSQL = 'ORDER BY o.created_date DESC';
    switch ($sort) {
        case 'asc': $orderSQL = 'ORDER BY o.created_date ASC'; break;
        case 'desc': $orderSQL = 'ORDER BY o.created_date DESC'; break;
        case 'oldest': $orderSQL = 'ORDER BY o.created_date ASC'; break;
        case 'price-hi': $orderSQL = 'ORDER BY o.item_amount_due DESC'; break;
        case 'price-lo': $orderSQL = 'ORDER BY o.item_amount_due ASC'; break;
    }
    
    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM `order` o JOIN customer c ON o.customerID = c.customerID $whereSQL");
    $countStmt->execute($params);
    $total = $countStmt->fetchColumn();
    
    $stmt = $pdo->prepare("SELECT o.orderID, o.reference_number, o.order_date, o.status, o.item_amount_due, o.order_mode, o.checkoutID, o.paymentID,
        c.name as customer_name, c.email as customer_email,
        p.payment_category
        FROM `order` o
        JOIN customer c ON o.customerID = c.customerID
        LEFT JOIN payment p ON o.paymentID = p.paymentID
        $whereSQL $orderSQL
        LIMIT $limit OFFSET $offset");
    $stmt->execute($params);
    $orders = $stmt->fetchAll();
    
    // Get product names, variants and quantities for each order
    foreach ($orders as &$order) {
        $stmt2 = $pdo->prepare('
            SELECT pr.name, pv.variant_label, d.quantity 
            FROM direct d 
            JOIN product pr ON d.productID = pr.productID 
            LEFT JOIN product_variant pv ON d.variantID = pv.variantID 
            WHERE d.checkoutID = ?
            
            UNION ALL
            
            SELECT pr.name, pv.variant_label, il.quantity 
            FROM item_list il 
            JOIN product pr ON il.productID = pr.productID 
            LEFT JOIN product_variant pv ON il.variantID = pv.variantID 
            WHERE il.checkoutID = ?
        ');
        $stmt2->execute([$order['checkoutID'], $order['checkoutID']]);
        $items = $stmt2->fetchAll(PDO::FETCH_ASSOC);
        
        $itemStrings = [];
        $plainProductNames = [];
        foreach ($items as $item) {
            $variantBadge = !empty($item['variant_label']) ? "<span style='font-size:9.5px; background:#e2e8f0; color:#475569; padding:1px 5px; border-radius:3px; font-weight:600; text-transform:uppercase;'>" . htmlspecialchars($item['variant_label'], ENT_QUOTES, 'UTF-8') . "</span>" : "";
            $qtyLabel = "<span style='color:#64748b; font-size:11px;'>Qty: <span style='font-weight:700; color:var(--gold);'>x" . intval($item['quantity']) . "</span></span>";
            
            $subInfo = "<div style='margin-top:2px; display:flex; align-items:center; gap:6px;'>" . $variantBadge . $qtyLabel . "</div>";
            
            $itemStrings[] = "<div style='margin-bottom:8px; line-height:1.4;'><div style='font-weight:600; color:var(--dark); font-size:13px;'>" . htmlspecialchars($item['name'], ENT_QUOTES, 'UTF-8') . "</div>" . $subInfo . "</div>";
            $plainProductNames[] = $item['name'];
        }
        
        $order['items_details'] = count($itemStrings) > 0 ? implode('', $itemStrings) : '<span style="color:#94a3b8;font-style:italic;">No items</span>';
        $order['product_names'] = implode(', ', $plainProductNames);

        // Fetch first product image
        $stmtImg = $pdo->prepare('
            SELECT pi.image_path 
            FROM product_images pi 
            WHERE pi.productID IN (
                SELECT productID FROM direct WHERE checkoutID = ?
                UNION
                SELECT productID FROM item_list WHERE checkoutID = ?
            )
            ORDER BY pi.display_order ASC 
            LIMIT 1
        ');
        $stmtImg->execute([$order['checkoutID'], $order['checkoutID']]);
        $order['primary_image'] = $stmtImg->fetchColumn() ?: null;
    }
    
    json_success(['orders' => $orders, 'total' => $total, 'page' => $page, 'total_pages' => ceil($total / $limit)]);
    
} catch (PDOException $e) {
    json_error('Failed to fetch orders', 500);
}
