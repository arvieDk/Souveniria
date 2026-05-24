<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}

$input = json_decode(file_get_contents('php://input'), true);
$email = trim($input['email'] ?? '');
$password = $input['password'] ?? '';
$role_hint = $input['role_hint'] ?? 'customer';

if (empty($email) || empty($password)) {
    json_error('Email and password are required');
}

try {
    if ($role_hint === 'admin') {
        $stmt = $pdo->prepare('SELECT adminID as id, email, password, name, contact_number FROM admin WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        
        if (!$user || !password_verify($password, $user['password'])) {
            json_error('Invalid credentials', 401);
        }
        
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['role'] = 'admin';
        $_SESSION['name'] = $user['name'];
        $_SESSION['email'] = $user['email'];
        
        // Log admin login
        $logID = generateID('changelogs', 'logID', 'LOG');
        $logStmt = $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)');
        $logStmt->execute([$logID, $user['id'], 'Admin logged in: ' . $user['name']]);
        
        json_success([
            'role' => 'admin',
            'name' => $user['name'],
            'email' => $user['email'],
            'redirect' => '/souveniria/admin/'
        ], 'Login successful');
        
    } else {
        $stmt = $pdo->prepare('SELECT customerID as id, email, password, name, contact_number, customer_type FROM customer WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        
        if (!$user || !password_verify($password, $user['password'])) {
            json_error('Invalid credentials', 401);
        }
        
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['role'] = 'customer';
        $_SESSION['name'] = $user['name'];
        $_SESSION['email'] = $user['email'];
        $_SESSION['customer_type'] = $user['customer_type'];
        
        json_success([
            'role' => 'customer',
            'name' => $user['name'],
            'email' => $user['email'],
            'redirect' => '/souveniria/'
        ], 'Login successful');
    }
} catch (PDOException $e) {
    json_error('Server error', 500);
}
