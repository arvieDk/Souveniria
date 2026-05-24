<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);
$action = $input['action'] ?? '';
$email = trim($input['email'] ?? '');

if (empty($email)) json_error('Email is required');

try {
    if ($action === 'validate') {
        // Check customer
        $stmt = $pdo->prepare('SELECT name FROM customer WHERE email = ?');
        $stmt->execute([$email]);
        if ($stmt->fetch()) json_success(['email' => $email], 'Email verified');

        // Check admin
        $stmt = $pdo->prepare('SELECT name FROM admin WHERE email = ?');
        $stmt->execute([$email]);
        if ($stmt->fetch()) json_success(['email' => $email], 'Email verified');

        json_error('No account found with that email address');
    } 
    
    if ($action === 'reset') {
        $newPassword = $input['new_password'] ?? '';
        $confirmPassword = $input['confirm_password'] ?? '';

        if (empty($newPassword)) json_error('New password is required');
        if ($newPassword !== $confirmPassword) json_error('Passwords do not match');
        if (strlen($newPassword) < 6) json_error('Password must be at least 6 characters');

        // 1. Update customer
        $stmt = $pdo->prepare('SELECT customerID FROM customer WHERE email = ?');
        $stmt->execute([$email]);
        $customer = $stmt->fetch();
        if ($customer) {
            $hashed = password_hash($newPassword, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare('UPDATE customer SET password = ? WHERE customerID = ?');
            $stmt->execute([$hashed, $customer['customerID']]);
            json_success(null, 'Password updated successfully');
        }

        // 2. Update admin
        $stmt = $pdo->prepare('SELECT adminID FROM admin WHERE email = ?');
        $stmt->execute([$email]);
        $admin = $stmt->fetch();
        if ($admin) {
            $hashed = password_hash($newPassword, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare('UPDATE admin SET password = ? WHERE adminID = ?');
            $stmt->execute([$hashed, $admin['adminID']]);
            json_success(null, 'Password updated successfully');
        }

        json_error('Account validation expired or email changed');
    }

    json_error('Invalid action');
    
} catch (PDOException $e) {
    json_error('Server error', 500);
}
