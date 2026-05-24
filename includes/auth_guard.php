<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Allow setting a test timeout duration dynamically (e.g., set_test_timeout=5 for 5 seconds)
if (isset($_GET['set_test_timeout'])) {
    $_SESSION['session_timeout_duration'] = intval($_GET['set_test_timeout']);
}

// Inactivity Session Timeout Implementation
$timeout_duration = $_SESSION['session_timeout_duration'] ?? 900; // 15 minutes default

if (isset($_SESSION['last_activity']) && !empty($_SESSION['role'])) {
    $elapsed_time = time() - $_SESSION['last_activity'];
    if ($elapsed_time > $timeout_duration) {
        // Session has expired due to inactivity
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000,
                $params['path'], $params['domain'],
                $params['secure'], $params['httponly']
            );
        }
        session_destroy();
        session_start(); // restart a clean session
        $_SESSION['session_expired'] = true;
    }
}

// Track activity timestamp for non-polling requests
$request_uri = $_SERVER['REQUEST_URI'] ?? '';
if (strpos($request_uri, 'notifications/customer.php') === false && 
    strpos($request_uri, 'cart/badge.php') === false) {
    $_SESSION['last_activity'] = time();
}

function require_admin() {
    if (empty($_SESSION['role']) || $_SESSION['role'] !== 'admin') {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        exit;
    }
}

function require_customer() {
    if (empty($_SESSION['role']) || $_SESSION['role'] !== 'customer') {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Login required']);
        exit;
    }
}

function require_login() {
    if (empty($_SESSION['role'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Login required']);
        exit;
    }
}

function get_session_user() {
    return $_SESSION ?? [];
}

function generate_csrf_token() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function validate_csrf($token) {
    if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Invalid CSRF token']);
        exit;
    }
}
