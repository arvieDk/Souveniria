<?php
/**
 * SOUVENIRIA — MARK ALL NOTIFICATIONS AS READ API
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_customer();

try {
    $stmt = $pdo->prepare('UPDATE notification SET is_read = 1 WHERE customerID = ? AND is_read = 0');
    $stmt->execute([$_SESSION['user_id']]);
    
    json_success(['message' => 'All notifications marked as read']);
} catch (PDOException $e) {
    json_error('Failed to update notifications', 500);
}
