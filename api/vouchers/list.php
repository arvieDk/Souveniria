<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();
try {
    $details = isset($_GET['details']);
    
    // Use a clearer query structure with alias
    $query = "SELECT v.*, 
              (SELECT COUNT(*) FROM voucher_allocation va WHERE va.voucherID = v.voucherID) as allocation_count 
              FROM voucher v 
              ORDER BY v.created_date DESC";
              
    $stmt = $pdo->query($query);
    if (!$stmt) json_error('Failed to execute voucher query');
    
    $vouchers = $stmt->fetchAll(PDO::FETCH_ASSOC);

    if ($details && !empty($vouchers)) {
        foreach ($vouchers as &$v) {
          $v['allocations'] = [];
          $stmtAlloc = $pdo->prepare("SELECT va.created_date, c.name as customer_name 
                                    FROM voucher_allocation va 
                                    JOIN product_review pr ON va.reviewID = pr.reviewID
                                    JOIN `order` o ON pr.orderID = o.orderID
                                    JOIN customer c ON o.customerID = c.customerID
                                    WHERE va.voucherID = ?
                                    LIMIT 20");
          $stmtAlloc->execute([$v['voucherID']]);
          $v['allocations'] = $stmtAlloc->fetchAll(PDO::FETCH_ASSOC);
        }
    }

    json_success($vouchers);
} catch (PDOException $e) { 
    json_error('Database Error: ' . $e->getMessage(), 500); 
} catch (Exception $e) {
    json_error('System Error: ' . $e->getMessage(), 500);
}
