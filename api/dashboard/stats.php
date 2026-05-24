<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

try {
    $stats = [];
    
    // Filters
    $range = isset($_GET['range']) ? $_GET['range'] : 'month';
    $filterYear = isset($_GET['year']) && is_numeric($_GET['year']) ? $_GET['year'] : date('Y');
    $filterMonth = isset($_GET['month']) && is_numeric($_GET['month']) ? str_pad($_GET['month'], 2, '0', STR_PAD_LEFT) : '';
    $filterDay = isset($_GET['day']) ? $_GET['day'] : '';
    $filterWeek = isset($_GET['week']) ? $_GET['week'] : '';

    if ($range === 'day' && !empty($filterDay)) {
        // Daily view
        $timeFilterSQL = "DATE(o.order_date) = ?";
        $timeParams = [$filterDay];
        
        // Previous period = Yesterday
        $prevTimeFilterSQL = "DATE(o.order_date) = DATE_SUB(?, INTERVAL 1 DAY)";
        $prevTimeParams = [$filterDay];
    } else if ($range === 'week' && !empty($filterWeek)) {
        // Weekly view
        $parts = explode('-W', $filterWeek);
        $wYear = intval($parts[0]);
        $wWeek = intval($parts[1]);
        
        $dto = new DateTime();
        $dto->setISODate($wYear, $wWeek);
        $weekStart = $dto->format('Y-m-d');
        $weekEnd = $dto->modify('+6 days')->format('Y-m-d');
        
        $timeFilterSQL = "DATE(o.order_date) BETWEEN ? AND ?";
        $timeParams = [$weekStart, $weekEnd];
        
        // Previous period = previous week
        $prevDto = new DateTime();
        $prevDto->setISODate($wYear, $wWeek - 1);
        $prevWeekStart = $prevDto->format('Y-m-d');
        $prevWeekEnd = $prevDto->modify('+6 days')->format('Y-m-d');
        
        $prevTimeFilterSQL = "DATE(o.order_date) BETWEEN ? AND ?";
        $prevTimeParams = [$prevWeekStart, $prevWeekEnd];
    } else if ($range === 'month' && !empty($filterMonth)) {
        // Monthly view
        $timeFilterSQL = "YEAR(o.order_date) = ? AND MONTH(o.order_date) = ?";
        $timeParams = [$filterYear, $filterMonth];
        
        // Previous period = previous month
        $prevMonthVal = intval($filterMonth) - 1;
        $prevYearVal = intval($filterYear);
        if ($prevMonthVal === 0) {
            $prevMonthVal = 12;
            $prevYearVal -= 1;
        }
        $prevMonth = str_pad($prevMonthVal, 2, '0', STR_PAD_LEFT);
        $prevYear = strval($prevYearVal);
        
        $prevTimeFilterSQL = "YEAR(o.order_date) = ? AND MONTH(o.order_date) = ?";
        $prevTimeParams = [$prevYear, $prevMonth];
    } else {
        // Yearly view
        $timeFilterSQL = "YEAR(o.order_date) = ?";
        $timeParams = [$filterYear];
        
        // Previous period = previous year
        $prevYear = strval(intval($filterYear) - 1);
        $prevTimeFilterSQL = "YEAR(o.order_date) = ?";
        $prevTimeParams = [$prevYear];
    }

    // Order counts (Aligned with time filters)
    $stmtTotal = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE " . $timeFilterSQL);
    $stmtTotal->execute($timeParams);
    $stats['total_orders'] = $stmtTotal->fetchColumn();

    $stmtPending = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE o.status = 'Pending' AND " . $timeFilterSQL);
    $stmtPending->execute($timeParams);
    $stats['pending_orders'] = $stmtPending->fetchColumn();

    $stmtProc = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE o.status = 'Processing' AND " . $timeFilterSQL);
    $stmtProc->execute($timeParams);
    $stats['processing_orders'] = $stmtProc->fetchColumn();

    $stmtComp = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE o.status = 'Completed' AND " . $timeFilterSQL);
    $stmtComp->execute($timeParams);
    $stats['completed_orders'] = $stmtComp->fetchColumn();

    $stmtCanc = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE o.status = 'Cancelled' AND " . $timeFilterSQL);
    $stmtCanc->execute($timeParams);
    $stats['cancelled_orders'] = $stmtCanc->fetchColumn();
    
    // Strict completed sales calculation
    // Yearly Sales (for the selected year)
    $stmtYear = $pdo->prepare("SELECT COALESCE(SUM(o.item_amount_due), 0) FROM `order` o WHERE o.status = 'Completed' AND YEAR(o.order_date) = ?");
    $stmtYear->execute([$filterYear]);
    $stats['revenue_year'] = $stmtYear->fetchColumn();

    // Returned Items / Refunded Orders (Filtered)
    $stmtRet = $pdo->prepare("
        SELECT COUNT(*) as count, COALESCE(SUM(o.item_amount_due), 0) as total 
        FROM `order` o 
        WHERE (
            o.status = 'Refunded'
            OR o.orderID IN (
                SELECT DISTINCT u.orderID 
                FROM `update` u 
                WHERE u.orderID IS NOT NULL 
                  AND (u.update_description LIKE '%Refunded%' OR u.update_description LIKE '%Refund => Approve%')
            )
        )
        AND " . $timeFilterSQL
    );
    $stmtRet->execute($timeParams);
    $retData = $stmtRet->fetch();
    $stats['returned_count'] = $retData['count'];
    $stats['returned_total'] = $retData['total'];

    // Filtered Sales (Month or Year depending on filter)
    $stmtFiltered = $pdo->prepare("SELECT COALESCE(SUM(o.item_amount_due), 0) FROM `order` o WHERE o.status = 'Completed' AND " . $timeFilterSQL);
    $stmtFiltered->execute($timeParams);
    $stats['revenue_filtered'] = $stmtFiltered->fetchColumn();

    // Previous Total Orders
    $stmtPrevTotal = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE " . $prevTimeFilterSQL);
    $stmtPrevTotal->execute($prevTimeParams);
    $prevTotalOrders = $stmtPrevTotal->fetchColumn();

    // Previous Pending Orders
    $stmtPrevPending = $pdo->prepare("SELECT COUNT(*) FROM `order` o WHERE o.status = 'Pending' AND " . $prevTimeFilterSQL);
    $stmtPrevPending->execute($prevTimeParams);
    $prevPendingOrders = $stmtPrevPending->fetchColumn();

    // Previous Revenue
    $stmtPrevFiltered = $pdo->prepare("SELECT COALESCE(SUM(o.item_amount_due), 0) FROM `order` o WHERE o.status = 'Completed' AND " . $prevTimeFilterSQL);
    $stmtPrevFiltered->execute($prevTimeParams);
    $prevRevenueFiltered = $stmtPrevFiltered->fetchColumn();

    // Previous Returned Count
    $stmtPrevRet = $pdo->prepare("
        SELECT COUNT(*) as count 
        FROM `order` o 
        WHERE (
            o.status = 'Refunded'
            OR o.orderID IN (
                SELECT DISTINCT u.orderID 
                FROM `update` u 
                WHERE u.orderID IS NOT NULL 
                  AND (u.update_description LIKE '%Refunded%' OR u.update_description LIKE '%Refund => Approve%')
            )
        )
        AND " . $prevTimeFilterSQL
    );
    $stmtPrevRet->execute($prevTimeParams);
    $prevReturnedCount = $stmtPrevRet->fetch();
    $prevReturnedCountValue = $prevReturnedCount ? $prevReturnedCount['count'] : 0;

    // Trend Percentage Calculator Helper
    if (!function_exists('calculateTrendPercentage')) {
        function calculateTrendPercentage($current, $previous) {
            $curr = floatval($current);
            $prev = floatval($previous);
            if ($prev == 0) {
                return $curr > 0 ? 100.0 : 0.0;
            }
            return round((($curr - $prev) / $prev) * 100, 1);
        }
    }

    $stats['total_orders_trend'] = calculateTrendPercentage($stats['total_orders'], $prevTotalOrders);
    $stats['pending_orders_trend'] = calculateTrendPercentage($stats['pending_orders'], $prevPendingOrders);
    $stats['revenue_trend'] = calculateTrendPercentage($stats['revenue_filtered'], $prevRevenueFiltered);
    $stats['returned_trend'] = calculateTrendPercentage($stats['returned_count'], $prevReturnedCountValue);
    
    // Total revenue (All time, Completed only)
    $stats['revenue_total'] = $pdo->query("SELECT COALESCE(SUM(item_amount_due), 0) FROM `order` WHERE status = 'Completed'")->fetchColumn();
    
    // Total products & customers
    $stats['total_products'] = $pdo->query("SELECT COUNT(*) FROM product WHERE is_hidden = FALSE")->fetchColumn();
    $stats['total_customers'] = $pdo->query("SELECT COUNT(*) FROM customer")->fetchColumn();
    
    // Monthly sales array (for charts, strictly Completed orders for the selected year)
    $monthlySales = [];
    $stmt = $pdo->prepare("SELECT DATE_FORMAT(o.order_date, '%Y-%m') as month, COALESCE(SUM(o.item_amount_due), 0) as revenue
        FROM `order` o
        WHERE o.status = 'Completed' AND YEAR(o.order_date) = ?
        GROUP BY DATE_FORMAT(o.order_date, '%Y-%m')
        ORDER BY month ASC");
    $stmt->execute([$filterYear]);
    $stats['monthly_sales'] = $stmt->fetchAll();

    // Daily sales (if month is selected, for granular chart)
    if (!empty($filterMonth)) {
        $stmtDaily = $pdo->prepare("SELECT DAY(o.order_date) as day, COALESCE(SUM(o.item_amount_due), 0) as revenue
            FROM `order` o
            WHERE o.status = 'Completed' AND YEAR(o.order_date) = ? AND MONTH(o.order_date) = ?
            GROUP BY DAY(o.order_date)
            ORDER BY day ASC");
        $stmtDaily->execute([$filterYear, $filterMonth]);
        $stats['daily_sales'] = $stmtDaily->fetchAll();
    }
    
    // Revenue by category (Strictly Completed)
    $stmtCat = $pdo->prepare("SELECT c.product_type, COALESCE(SUM(il.quantity * il.price_at_purchase), 0) as revenue
        FROM `order` o 
        JOIN item_list il ON o.checkoutID = il.checkoutID
        JOIN product p ON il.productID = p.productID
        JOIN category c ON p.categoryID = c.categoryID
        WHERE o.status = 'Completed' AND " . $timeFilterSQL . "
        GROUP BY c.product_type ORDER BY revenue DESC");
    $stmtCat->execute($timeParams);
    $stats['category_revenue'] = $stmtCat->fetchAll();
    
    // Independent Product Inventory Analytics (Not filtered by time)
    $stats['active_products_count'] = $pdo->query("SELECT COUNT(*) FROM product WHERE is_hidden = 0 AND is_deleted = 0")->fetchColumn();
    $stats['hidden_products_count'] = $pdo->query("SELECT COUNT(*) FROM product WHERE is_hidden = 1 AND is_deleted = 0")->fetchColumn();
    $stats['deleted_products_count'] = $pdo->query("SELECT COUNT(*) FROM product WHERE is_deleted = 1")->fetchColumn();
    
    // Potential Revenue by Category (price * stock for all non-deleted products)
    $stmtPot = $pdo->query("SELECT c.product_type, COALESCE(SUM(p.price * p.stock), 0) as potential_revenue
        FROM product p
        JOIN category c ON p.categoryID = c.categoryID
        WHERE p.is_deleted = 0
        GROUP BY c.product_type ORDER BY potential_revenue DESC");
    $stats['potential_category_revenue'] = $stmtPot->fetchAll();

    // Recent orders
    $stmt = $pdo->query("SELECT o.orderID, o.reference_number, o.status, o.item_amount_due, o.order_date, o.paymentID, o.checkoutID, cu.name as customer_name
        FROM `order` o JOIN customer cu ON o.customerID = cu.customerID
        ORDER BY o.created_date DESC LIMIT 10");
    $stats['recent_orders'] = $stmt->fetchAll();
    
    foreach ($stats['recent_orders'] as &$order) {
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
    
    // Agent points (voucher allocations)
    $stats['agent_points'] = $pdo->query("SELECT COUNT(*) * 100 FROM voucher_allocation WHERE status = 'Active'")->fetchColumn() ?: 60000;
    
    json_success($stats);
    
} catch (PDOException $e) {
    json_error('Failed to fetch dashboard stats', 500);
}
