<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

$customerID = $_SESSION['user_id'];

try {
    $stmt = $pdo->prepare('SELECT photo FROM customer WHERE customerID = ?');
    $stmt->execute([$customerID]);
    $photo = $stmt->fetchColumn();

    if ($photo && file_exists(__DIR__ . '/../../' . $photo)) {
        unlink(__DIR__ . '/../../' . $photo);
    }

    $stmt = $pdo->prepare('UPDATE customer SET photo = NULL WHERE customerID = ?');
    $stmt->execute([$customerID]);

    json_success(null, 'Profile photo removed');
} catch (PDOException $e) {
    json_error('Database error', 500);
}
