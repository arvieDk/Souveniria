<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

$inquiryID = $_GET['id'] ?? '';
if (empty($inquiryID)) json_error('Inquiry ID required');

try {
    $stmt = $pdo->prepare('SELECT i.*, c.name as customer_name, c.email FROM inquiry i JOIN customer c ON i.customerID = c.customerID WHERE i.inquiryID = ?');
    $stmt->execute([$inquiryID]);
    $inquiry = $stmt->fetch();
    
    if (!$inquiry) json_error('Inquiry not found', 404);
    
    $stmt2 = $pdo->prepare('SELECT ir.*, a.name as admin_name,
        COALESCE(
            (SELECT message FROM inquiry_responses ir2 WHERE ir2.responseID = ir.parentID),
            (SELECT message FROM inquiry i2 WHERE i2.inquiryID = ir.parentID)
        ) as quoted_message
        FROM inquiry_responses ir 
        LEFT JOIN admin a ON ir.adminID = a.adminID 
        WHERE ir.inquiryID = ? 
        ORDER BY ir.date ASC');
    $stmt2->execute([$inquiryID]);
    $inquiry['responses'] = $stmt2->fetchAll();
    
    json_success($inquiry);
} catch (PDOException $e) { json_error('Failed to fetch inquiry details', 500); }
