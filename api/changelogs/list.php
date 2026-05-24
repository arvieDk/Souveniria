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
$readStatus = $_GET['read_status'] ?? ''; // 'all', 'read', 'unread'
$sort = $_GET['sort'] ?? 'date_desc'; // 'date_desc', 'date_asc', 'read_asc', 'read_desc'

try {
    $where = [];
    $params = [];
    
    // Search
    if (!empty($search)) {
        $where[] = '(a.name LIKE ? OR cl.description LIKE ?)';
        $params[] = "%$search%";
        $params[] = "%$search%";
    }
    
    // Read status filter
    if ($readStatus === 'read') {
        $where[] = 'cl.is_read = TRUE';
    } elseif ($readStatus === 'unread') {
        $where[] = 'cl.is_read = FALSE';
    }
    
    $whereSQL = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';
    
    // Unread count (across all entries)
    $unreadStmt = $pdo->query('SELECT COUNT(*) FROM changelogs WHERE is_read = FALSE');
    $unreadCount = intval($unreadStmt->fetchColumn());
    
    // Total count with filters
    $total = $pdo->prepare("SELECT COUNT(*) FROM changelogs cl LEFT JOIN admin a ON cl.adminID = a.adminID LEFT JOIN `update` u ON u.logID = cl.logID $whereSQL");
    $total->execute($params);
    $totalCount = $total->fetchColumn();
    
    // Sorting order
    $orderSQL = 'ORDER BY cl.created_date DESC';
    if ($sort === 'date_asc') {
        $orderSQL = 'ORDER BY cl.created_date ASC';
    } elseif ($sort === 'read_asc') {
        $orderSQL = 'ORDER BY cl.is_read ASC, cl.created_date DESC'; // unread first (0 is FALSE)
    } elseif ($sort === 'read_desc') {
        $orderSQL = 'ORDER BY cl.is_read DESC, cl.created_date DESC'; // read first (1 is TRUE)
    }
    
    $stmt = $pdo->prepare("SELECT cl.*, a.name as admin_name, u.update_type, u.update_description
        FROM changelogs cl 
        LEFT JOIN admin a ON cl.adminID = a.adminID
        LEFT JOIN `update` u ON u.logID = cl.logID
        $whereSQL $orderSQL LIMIT $limit OFFSET $offset");
    $stmt->execute($params);
    
    json_success([
        'logs' => $stmt->fetchAll(), 
        'total' => $totalCount, 
        'unread_count' => $unreadCount,
        'page' => $page, 
        'total_pages' => ceil($totalCount / $limit)
    ]);
} catch (PDOException $e) { 
    json_error('Failed: ' . $e->getMessage(), 500); 
}
