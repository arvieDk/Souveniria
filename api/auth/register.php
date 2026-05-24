<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);
$name = trim($input['name'] ?? '');
$email = trim($input['email'] ?? '');
$password = $input['password'] ?? '';
$confirm_password = $input['confirm_password'] ?? '';
$contact = trim($input['contact_number'] ?? '');
$region = trim($input['region'] ?? '');
$province = trim($input['province'] ?? '');
$city = trim($input['city_municipality'] ?? '');
$barangay = trim($input['barangay'] ?? '');

// Validation
if (empty($name) || empty($email) || empty($password)) {
    json_error('Name, email, and password are required');
}
if (empty($contact)) {
    json_error('Phone Number is required');
}
if (!preg_match('/^09\d{9}$/', $contact)) {
    json_error('Phone Number must be 11 digits starting with 09');
}
if (empty($region) || empty($province) || empty($city)) {
    json_error('Complete address (Region, Province, and City) is required');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_error('Invalid email format');
}
if (strlen($password) < 8) {
    json_error('Password must be at least 8 characters');
}
if ($password !== $confirm_password) {
    json_error('Passwords do not match');
}

try {
    // Check if email exists
    $stmt = $pdo->prepare('SELECT customerID FROM customer WHERE email = ?');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        json_error('Email already registered');
    }
    
    // Also check admin table
    $stmt = $pdo->prepare('SELECT adminID FROM admin WHERE email = ?');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        json_error('Email already in use');
    }
    
    $pdo->beginTransaction();
    
    // Create address
    $addressID = generateID('address', 'addressID', 'ADDR');
    $stmt = $pdo->prepare('INSERT INTO address (addressID, region, province, city_municipality, barangay) VALUES (?, ?, ?, ?, ?)');
    $stmt->execute([$addressID, $region, $province, $city, $barangay]);
    
    // Create customer
    $customerID = generateID('customer', 'customerID', 'CUST');
    $hashedPassword = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);
    $stmt = $pdo->prepare('INSERT INTO customer (customerID, email, password, name, contact_number, addressID, customer_type) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $stmt->execute([$customerID, $email, $hashedPassword, $name, $contact, $addressID, 'New Customer']);
    
    $pdo->commit();
    
    // Auto-login after registration
    session_regenerate_id(true);
    $_SESSION['user_id'] = $customerID;
    $_SESSION['role'] = 'customer';
    $_SESSION['name'] = $name;
    $_SESSION['email'] = $email;
    $_SESSION['customer_type'] = 'New Customer';
    
    json_success([
        'role' => 'customer',
        'name' => $name,
        'email' => $email,
        'redirect' => '/souveniria/'
    ], 'Registration successful');
    
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error('Registration failed: ' . $e->getMessage(), 500);
}
