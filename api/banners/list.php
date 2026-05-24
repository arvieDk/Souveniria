<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
try {
    $where = 'WHERE b.is_active = TRUE';
    if (isset($_GET['all']) && $_GET['all'] === '1') $where = '';
    $stmt = $pdo->query("SELECT b.* FROM banner b $where ORDER BY b.display_order ASC, b.created_date DESC");
    json_success($stmt->fetchAll());
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
