<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();
try {
    $stmt = $pdo->query('SELECT i.*, c.name as customer_name, c.email,
        (SELECT ir.message FROM inquiry_responses ir WHERE ir.inquiryID = i.inquiryID ORDER BY ir.date DESC LIMIT 1) as last_response,
        (SELECT COUNT(*) FROM inquiry_responses ir2 WHERE ir2.inquiryID = i.inquiryID) as response_count,
        GREATEST(i.date, COALESCE((SELECT MAX(date) FROM inquiry_responses ir3 WHERE ir3.inquiryID = i.inquiryID), i.date)) as last_activity
        FROM inquiry i JOIN customer c ON i.customerID = c.customerID ORDER BY last_activity DESC');
    json_success($stmt->fetchAll());
} catch (PDOException $e) { json_error('Failed', 500); }
