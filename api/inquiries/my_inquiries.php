<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

try {
    $stmt = $pdo->prepare('SELECT i.*, 
        (SELECT COUNT(*) FROM inquiry_responses ir WHERE ir.inquiryID = i.inquiryID) as response_count,
        GREATEST(i.date, COALESCE((SELECT MAX(date) FROM inquiry_responses ir WHERE ir.inquiryID = i.inquiryID), i.date)) as last_activity
        FROM inquiry i 
        WHERE i.customerID = ? 
        ORDER BY i.date ASC');
    $stmt->execute([$_SESSION['user_id']]);
    $inquiries = $stmt->fetchAll();
    
    foreach ($inquiries as &$inq) {
        $stmt2 = $pdo->prepare('SELECT ir.*, a.name as admin_name,
            COALESCE(
                (SELECT message FROM inquiry_responses ir2 WHERE ir2.responseID = ir.parentID),
                (SELECT message FROM inquiry i2 WHERE i2.inquiryID = ir.parentID)
            ) as quoted_message
            FROM inquiry_responses ir 
            LEFT JOIN admin a ON ir.adminID = a.adminID 
            WHERE ir.inquiryID = ? 
            ORDER BY ir.date ASC');
        $stmt2->execute([$inq['inquiryID']]);
        $inq['responses'] = $stmt2->fetchAll();
    }
    
    json_success($inquiries);
} catch (PDOException $e) { json_error('Failed to fetch inquiries', 500); }
