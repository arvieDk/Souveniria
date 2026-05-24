<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

$customerID = $_SESSION['user_id'];

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

if (!isset($_FILES['photo']) || $_FILES['photo']['error'] !== UPLOAD_ERR_OK) {
    json_error('No photo uploaded or upload error');
}

$file = $_FILES['photo'];
$allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
if (!in_array($file['type'], $allowedTypes)) {
    json_error('Only JPG, PNG and WEBP images are allowed');
}

// Max 2MB
if ($file['size'] > 2 * 1024 * 1024) {
    json_error('Image size must be less than 2MB');
}

$ext = pathinfo($file['name'], PATHINFO_EXTENSION);
$filename = $customerID . '_' . time() . '.' . $ext;
$targetDir = __DIR__ . '/../../uploads/profile_pics/';
$targetPath = $targetDir . $filename;

if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
    json_error('Failed to save uploaded file');
}

$dbPath = 'uploads/profile_pics/' . $filename;

try {
    // Delete old photo if exists
    $stmt = $pdo->prepare('SELECT photo FROM customer WHERE customerID = ?');
    $stmt->execute([$customerID]);
    $oldPhoto = $stmt->fetchColumn();
    if ($oldPhoto && file_exists(__DIR__ . '/../../' . $oldPhoto)) {
        unlink(__DIR__ . '/../../' . $oldPhoto);
    }

    $stmt = $pdo->prepare('UPDATE customer SET photo = ? WHERE customerID = ?');
    $stmt->execute([$dbPath, $customerID]);

    json_success(['photo_url' => $dbPath], 'Profile photo updated successfully');
} catch (PDOException $e) {
    json_error('Database error: ' . $e->getMessage(), 500);
}
