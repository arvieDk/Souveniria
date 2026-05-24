<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
try {
    $settings = [];
    $settings['store'] = $pdo->query('SELECT * FROM store_settings LIMIT 1')->fetch() ?: [];
    $settings['payment'] = $pdo->query('SELECT * FROM payment_settings ORDER BY paymentSettingID')->fetchAll();
    if (isset($_SESSION['role']) && $_SESSION['role'] === 'admin') {
        $settings['notifications'] = $pdo->query('SELECT * FROM notification_settings LIMIT 1')->fetch() ?: [];
        $settings['admins'] = $pdo->query('SELECT adminID, email, name, contact_number, created_date FROM admin ORDER BY adminID')->fetchAll();
    }
    json_success($settings);
} catch (PDOException $e) { json_error('Failed', 500); }
