<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);
try {
    require_once __DIR__ . '/../../includes/db.php';
    $stmt = $pdo->query("DESCRIBE admin_notifications");
    header('Content-Type: text/plain');
    print_r($stmt->fetchAll(PDO::FETCH_ASSOC));
} catch (Exception $e) {
    echo "ERROR: " . $e->getMessage();
}
