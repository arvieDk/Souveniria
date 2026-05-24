<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

$customerID = $_SESSION['user_id'];

try {
    $stmt = $pdo->prepare('
        SELECT c.customerID, c.name, c.email, c.contact_number, c.customer_type, c.photo, c.created_date as created_at, 
               a.region, a.province, a.city_municipality, a.barangay 
        FROM customer c 
        LEFT JOIN address a ON c.addressID = a.addressID 
        WHERE c.customerID = ?
    ');
    $stmt->execute([$customerID]);
    $customer = $stmt->fetch();
    if (!$customer) json_error('Customer not found', 404);

    json_success($customer);
} catch (PDOException $e) {
    json_error('Failed to fetch profile', 500);
}
