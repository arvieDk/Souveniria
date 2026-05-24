<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

try {
    $input = json_decode(file_get_contents('php://input'), true);
    $logID = $input['logID'] ?? null;
    
    if ($logID) {
        $pdo->prepare('UPDATE changelogs SET is_read = TRUE WHERE logID = ?')
            ->execute([$logID]);
    } else {
        $pdo->query('UPDATE changelogs SET is_read = TRUE');
    }
    
    json_success(null, 'Marked as read');
} catch (PDOException $e) { 
    json_error('Failed: ' . $e->getMessage(), 500); 
}
