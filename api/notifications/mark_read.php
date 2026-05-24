<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

try {
    if ($_SESSION['role'] === 'customer') {
        $input = json_decode(file_get_contents('php://input'), true);
        $notifID = $input['notificationID'] ?? $_POST['notificationID'] ?? null;
        
        if ($notifID) {
            $pdo->prepare('UPDATE notification SET is_read = TRUE WHERE notificationID = ? AND customerID = ?')
                ->execute([$notifID, $_SESSION['user_id']]);
        } else {
            $pdo->prepare('UPDATE notification SET is_read = TRUE WHERE customerID = ?')
                ->execute([$_SESSION['user_id']]);
        }
    } else {
        $pdo->query('UPDATE changelogs SET is_read = TRUE');
    }
    json_success(null, 'Marked as read');
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
