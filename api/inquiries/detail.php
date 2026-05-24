<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

$inquiryID = $_GET['id'] ?? '';
if (empty($inquiryID)) json_error('Inquiry ID required');

try {
    $stmt = $pdo->prepare('SELECT * FROM inquiry WHERE inquiryID = ? AND customerID = ?');
    $stmt->execute([$inquiryID, $_SESSION['user_id']]);
    $inquiry = $stmt->fetch();
    
    if (!$inquiry) json_error('Inquiry not found', 404);
    
    $stmt2 = $pdo->prepare('SELECT ir.*, a.name as admin_name 
        FROM inquiry_responses ir 
        LEFT JOIN admin a ON ir.adminID = a.adminID 
        WHERE ir.inquiryID = ? 
        ORDER BY ir.date ASC');
    $stmt2->execute([$inquiryID]);
    $inquiry['responses'] = $stmt2->fetchAll();
    
    json_success($inquiry);
} catch (PDOException $e) { json_error('Failed to fetch inquiry details', 500); }
