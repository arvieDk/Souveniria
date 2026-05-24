<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$input = json_decode(file_get_contents('php://input'), true);
$customerID = $_SESSION['user_id'];

$name    = trim($input['name'] ?? '');
$contact = trim($input['contact_number'] ?? '');
$region   = trim($input['region'] ?? '');
$province = trim($input['province'] ?? '');
$city    = trim($input['city_municipality'] ?? '');
$barangay = trim($input['barangay'] ?? '');

if (empty($name)) json_error('Name is required');
if (empty($region) || empty($province) || empty($city) || empty($barangay)) {
    json_error('Complete address (Region, Province, City, and Barangay) is required');
}

try {
    $pdo->beginTransaction();

    // Update customer table
    $pdo->prepare('UPDATE customer SET name=?, contact_number=? WHERE customerID=?')
        ->execute([$name, $contact, $customerID]);

    // Check if address exists
    $stmt = $pdo->prepare('SELECT addressID FROM customer WHERE customerID = ?');
    $stmt->execute([$customerID]);
    $addressID = $stmt->fetchColumn();

    if ($addressID) {
        $pdo->prepare('UPDATE address SET region=?, province=?, city_municipality=?, barangay=? WHERE addressID=?')
            ->execute([$region, $province, $city, $barangay, $addressID]);
    } else {
        $newAddressID = generateID('address', 'addressID', 'ADDR');
        $pdo->prepare('INSERT INTO address (addressID, region, province, city_municipality, barangay) VALUES (?, ?, ?, ?, ?)')
            ->execute([$newAddressID, $region, $province, $city, $barangay]);
        $pdo->prepare('UPDATE customer SET addressID=? WHERE customerID=?')
            ->execute([$newAddressID, $customerID]);
    }

    $pdo->commit();

    // Update session name
    $_SESSION['name'] = $name;

    json_success(['name' => $name], 'Profile updated successfully');
} catch (PDOException $e) {
    json_error('Failed to update profile', 500);
}
