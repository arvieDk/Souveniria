<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);
$id = $input['id'] ?? '';

try {
    if (empty($id)) {
        // Mark all as read
        $pdo->query("UPDATE admin_notifications SET is_read = 1 WHERE is_read = 0");
    } else {
        // Mark specific as read
        $stmt = $pdo->prepare("UPDATE admin_notifications SET is_read = 1 WHERE notifID = ?");
        $stmt->execute([$id]);
    }
    json_success(null, 'Notification(s) marked as read');
} catch (PDOException $e) {
    json_error('Failed to update notification', 500);
}
