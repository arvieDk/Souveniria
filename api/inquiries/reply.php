<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);

$inquiryID = trim($input['inquiryID'] ?? '');
$message = trim($input['message'] ?? '');

if (empty($inquiryID) || empty($message)) json_error('Inquiry ID and message required');

try {
    // Security check: ensure the inquiry belongs to this customer
    $check = $pdo->prepare('SELECT customerID FROM inquiry WHERE inquiryID = ?');
    $check->execute([$inquiryID]);
    $inq = $check->fetch();
    
    if (!$inq || $inq['customerID'] !== $_SESSION['user_id']) {
        json_error('Unauthorized', 403);
    }

    $parentID = trim($input['parentID'] ?? '');

    $responseID = generateID('inquiry_responses', 'responseID', 'IRESP');
    $pdo->prepare("INSERT INTO inquiry_responses (responseID, customerID, inquiryID, parentID, sender_type, message) VALUES (?, ?, ?, ?, 'Customer', ?)")
        ->execute([$responseID, $_SESSION['user_id'], $inquiryID, $parentID ?: null, $message]);

    json_success(null, 'Reply sent');
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
