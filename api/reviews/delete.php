<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_admin();

$data = json_decode(file_get_contents('php://input'), true);
$reviewID = trim($data['reviewID'] ?? '');

if (empty($reviewID)) {
    json_error('Review ID is required');
}

try {
    $stmt = $pdo->prepare('DELETE FROM product_review WHERE reviewID = ?');
    $stmt->execute([$reviewID]);
    
    if ($stmt->rowCount() > 0) {
        json_success(['message' => 'Review deleted successfully']);
    } else {
        json_error('Review not found or already deleted');
    }
} catch (PDOException $e) {
    json_error('Database error: ' . $e->getMessage(), 500);
}
