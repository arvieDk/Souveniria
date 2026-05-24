<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);
$action = $input['action'] ?? '';
$category = $input['category'] ?? '';
$value = trim($input['value'] ?? '');

if (empty($action) || empty($category) || empty($value)) {
    json_error('Missing required fields');
}

if ($category === 'sizes' || $category === 'designs') {
    json_error('Invalid category');
}

try {
    if ($action === 'add') {
        $stmt = $pdo->prepare("INSERT IGNORE INTO customization_presets (category, value) VALUES (?, ?)");
        $stmt->execute([$category, $value]);
        json_success(null, 'Preset added');
    } elseif ($action === 'delete') {
        $stmt = $pdo->prepare("DELETE FROM customization_presets WHERE category = ? AND value = ?");
        $stmt->execute([$category, $value]);
        json_success(null, 'Preset deleted');
    } else {
        json_error('Invalid action');
    }
} catch (PDOException $e) {
    json_error($e->getMessage(), 500);
}
