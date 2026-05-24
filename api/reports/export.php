<?php
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

$type = $_GET['type'] ?? 'sales';
$from = $_GET['from'] ?? date('Y-01-01');
$to = $_GET['to'] ?? date('Y-m-d');

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="souveniria_' . $type . '_' . date('Ymd') . '.csv"');

$output = fopen('php://output', 'w');

try {
    switch ($type) {
        case 'sales':
            fputcsv($output, ['Reference', 'Customer', 'Product', 'Total', 'Payment', 'Status', 'Date']);
            $stmt = $pdo->prepare("SELECT o.reference_number, c.name, o.item_amount_due, p.payment_category, o.status, o.order_date
                FROM `order` o JOIN customer c ON o.customerID = c.customerID LEFT JOIN payment p ON o.paymentID = p.paymentID
                WHERE o.order_date BETWEEN ? AND ? ORDER BY o.order_date DESC");
            $stmt->execute([$from, $to]);
            while ($row = $stmt->fetch()) {
                fputcsv($output, [$row['reference_number'], $row['name'], '', number_format($row['item_amount_due'],2), $row['payment_category'], $row['status'], $row['order_date']]);
            }
            break;
        case 'revenue':
            fputcsv($output, ['Month', 'Revenue', 'Orders']);
            $stmt = $pdo->prepare("SELECT DATE_FORMAT(o.order_date,'%Y-%m') as month, SUM(p.total_amount_due) as rev, COUNT(*) as cnt
                FROM `order` o LEFT JOIN payment p ON o.paymentID = p.paymentID WHERE o.order_date BETWEEN ? AND ?
                GROUP BY month ORDER BY month");
            $stmt->execute([$from, $to]);
            while ($row = $stmt->fetch()) fputcsv($output, [$row['month'], number_format($row['rev'],2), $row['cnt']]);
            break;
        case 'bestsellers':
            fputcsv($output, ['Product', 'Category', 'Units Sold', 'Revenue']);
            $stmt = $pdo->query("SELECT pr.name, cat.product_type, COUNT(*) as units, SUM(pr.price) as rev
                FROM item_list il JOIN product pr ON il.productID = pr.productID JOIN category cat ON pr.categoryID = cat.categoryID
                GROUP BY pr.productID ORDER BY units DESC");
            while ($row = $stmt->fetch()) fputcsv($output, [$row['name'], $row['product_type'], $row['units'], number_format($row['rev'],2)]);
            break;
        case 'customers':
            fputcsv($output, ['Name', 'Email', 'Type', 'Total Orders', 'Total Spent', 'Registered']);
            $stmt = $pdo->query("SELECT c.name, c.email, c.customer_type, COUNT(o.orderID) as orders, COALESCE(SUM(o.item_amount_due),0) as spent, c.created_date
                FROM customer c LEFT JOIN `order` o ON c.customerID = o.customerID GROUP BY c.customerID ORDER BY spent DESC");
            while ($row = $stmt->fetch()) fputcsv($output, [$row['name'], $row['email'], $row['customer_type'], $row['orders'], number_format($row['spent'],2), $row['created_date']]);
            break;
    }
} catch (PDOException $e) {
    fputcsv($output, ['Error: ' . $e->getMessage()]);
}
fclose($output);
exit;
