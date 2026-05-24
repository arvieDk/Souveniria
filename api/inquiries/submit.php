<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);

$inquiry_type = $input['inquiry_type'] ?? $input['type'] ?? '';
$inquiry_type = trim($inquiry_type);
if (empty($inquiry_type)) {
    $inquiry_type = 'General Inquiry';
}

$message = trim($input['message'] ?? '');
if (empty($message)) json_error('Message is required');

try {
    $inquiryID = generateID('inquiry', 'inquiryID', 'INQ');
    $pdo->prepare('INSERT INTO inquiry (inquiryID, customerID, inquiry_type, message) VALUES (?, ?, ?, ?)')
        ->execute([$inquiryID, $_SESSION['user_id'], $inquiry_type, $message]);
    
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, "ADM-0001", "New inquiry from customer #{$_SESSION['user_id']}: $inquiry_type"]);

    // Admin Notification
    require_once __DIR__ . '/../../includes/admin_notif_helper.php';
    sendAdminNotification('Inquiry', $inquiryID, 'New Customer Inquiry', "A new inquiry ($inquiry_type) has been received from customer #{$_SESSION['user_id']}.");

    json_success(null, 'Inquiry submitted');
} catch (PDOException $e) { json_error('Failed', 500); }
