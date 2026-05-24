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

$isMultipart = !empty($_POST) || isset($_FILES['photo']);

if ($isMultipart) {
    $name = trim($_POST['name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $contactNumber = trim($_POST['contact_number'] ?? '');
    $password = trim($_POST['password'] ?? '');

    $region = trim($_POST['region'] ?? '');
    $province = trim($_POST['province'] ?? '');
    $city = trim($_POST['city_municipality'] ?? '');
    $barangay = trim($_POST['barangay'] ?? '');
} else {
    $input = json_decode(file_get_contents('php://input'), true);
    $name = trim($input['name'] ?? '');
    $email = trim($input['email'] ?? '');
    $contactNumber = trim($input['contact_number'] ?? '');
    $password = trim($input['password'] ?? '');

    $region = trim($input['region'] ?? '');
    $province = trim($input['province'] ?? '');
    $city = trim($input['city_municipality'] ?? '');
    $barangay = trim($input['barangay'] ?? '');
}

if (empty($name) || empty($email)) {
    json_error('Name and email are required');
}

$photoData = null;
$hasNewPhoto = false;
if (isset($_FILES['photo']) && $_FILES['photo']['error'] === UPLOAD_ERR_OK) {
    $photoData = file_get_contents($_FILES['photo']['tmp_name']);
    $hasNewPhoto = true;
}

try {
    // Check email uniqueness
    $stmt = $pdo->prepare('SELECT adminID FROM `admin` WHERE email = ? AND adminID != ?');
    $stmt->execute([$email, $adminID]);
    if ($stmt->fetch()) {
        json_error('Email address is already in use by another admin');
    }

    // Get current admin's addressID
    $stmtAddr = $pdo->prepare('SELECT addressID FROM `admin` WHERE adminID = ?');
    $stmtAddr->execute([$adminID]);
    $currentAdmin = $stmtAddr->fetch();
    $addressID = $currentAdmin['addressID'] ?? null;

    $pdo->beginTransaction();

    // Handle Address table
    if (!empty($region) || !empty($province) || !empty($city)) {
        if (empty($addressID)) {
            // Create a new address row
            $addressID = generateID('address', 'addressID', 'ADDR');
            $stmtInsAddr = $pdo->prepare('INSERT INTO `address` (addressID, region, province, city_municipality, barangay) VALUES (?, ?, ?, ?, ?)');
            $stmtInsAddr->execute([$addressID, $region, $province, $city, $barangay]);

            // Update admin record to point to this addressID
            $stmtUpdAdminAddr = $pdo->prepare('UPDATE `admin` SET addressID = ? WHERE adminID = ?');
            $stmtUpdAdminAddr->execute([$addressID, $adminID]);
        } else {
            // Update the existing address row
            $stmtUpdAddr = $pdo->prepare('UPDATE `address` SET region = ?, province = ?, city_municipality = ?, barangay = ? WHERE addressID = ?');
            $stmtUpdAddr->execute([$region, $province, $city, $barangay, $addressID]);
        }
    }

    // Handle Admin details, optional password update, and optional photo update
    if (!empty($password)) {
        $hashed = password_hash($password, PASSWORD_DEFAULT);
        if ($hasNewPhoto) {
            $stmtUpdate = $pdo->prepare('UPDATE `admin` SET name = ?, email = ?, contact_number = ?, password = ?, photo = ? WHERE adminID = ?');
            $stmtUpdate->execute([$name, $email, $contactNumber, $hashed, $photoData, $adminID]);
        } else {
            $stmtUpdate = $pdo->prepare('UPDATE `admin` SET name = ?, email = ?, contact_number = ?, password = ? WHERE adminID = ?');
            $stmtUpdate->execute([$name, $email, $contactNumber, $hashed, $adminID]);
        }
    } else {
        if ($hasNewPhoto) {
            $stmtUpdate = $pdo->prepare('UPDATE `admin` SET name = ?, email = ?, contact_number = ?, photo = ? WHERE adminID = ?');
            $stmtUpdate->execute([$name, $email, $contactNumber, $photoData, $adminID]);
        } else {
            $stmtUpdate = $pdo->prepare('UPDATE `admin` SET name = ?, email = ?, contact_number = ? WHERE adminID = ?');
            $stmtUpdate->execute([$name, $email, $contactNumber, $adminID]);
        }
    }

    $pdo->commit();

    // Refresh session name
    $_SESSION['name'] = $name;

    json_success(null, 'Profile updated successfully');
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    json_error('Database error: ' . $e->getMessage(), 500);
}
