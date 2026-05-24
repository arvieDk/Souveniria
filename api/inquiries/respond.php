<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);

$inquiryID = trim($input['inquiryID'] ?? '');
$response_type = $input['response_type'] ?? 'Resolution';
$message = trim($input['message'] ?? '');

if (empty($inquiryID) || empty($message)) json_error('Inquiry ID and message required');

try {
    $parentID = trim($input['parentID'] ?? '');
    
    $responseID = generateID('inquiry_responses', 'responseID', 'IRESP');
    $pdo->prepare("INSERT INTO inquiry_responses (responseID, adminID, inquiryID, parentID, sender_type, response_type, message) VALUES (?, ?, ?, ?, 'Admin', ?, ?)")
        ->execute([$responseID, $_SESSION['user_id'], $inquiryID, $parentID ?: null, $response_type, $message]);

    // Inquiry responses are now handled exclusively by the messenger widget.
    // General notifications are no longer generated for inquiry feedback.
    json_success(null, 'Response sent');
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
