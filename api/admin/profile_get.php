<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

$adminID = $_SESSION['user_id'] ?? '';

if (empty($adminID)) {
    json_error('Admin session not found', 401);
}

try {
    $stmt = $pdo->prepare('
        SELECT a.adminID, a.email, a.name, a.contact_number, a.created_date, a.addressID, a.photo,
               addr.region, addr.province, addr.city_municipality, addr.barangay
        FROM `admin` a
        LEFT JOIN `address` addr ON a.addressID = addr.addressID
        WHERE a.adminID = ?
    ');
    $stmt->execute([$adminID]);
    $admin = $stmt->fetch();
    if (!$admin) {
        json_error('Admin not found', 404);
    }

    if (!empty($admin['photo'])) {
        $admin['photo_base64'] = 'data:image/jpeg;base64,' . base64_encode($admin['photo']);
    } else {
        $admin['photo_base64'] = null;
    }
    unset($admin['photo']);

    $admin['role'] = 'Administrator';
    json_success($admin);
} catch (PDOException $e) {
    json_error('Database error: ' . $e->getMessage(), 500);
}
