<?php
$host = '127.0.0.1';
$db   = 'souveniria';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$port = '5222';

$dsn = "mysql:host=$host;port=$port;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];
try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}

/**
 * Generates a unique sequential ID with a prefix
 * Example: PROD-0001
 */
function generateID($table, $column, $prefix, $padding = 4) {
    global $pdo;
    try {
        // Search for the highest numeric ID that follows the prefix-XXXX pattern
        $stmt = $pdo->prepare("SELECT $column FROM `$table` WHERE $column REGEXP ? ORDER BY $column DESC LIMIT 1");
        $regex = '^' . $prefix . '-[0-9]+$';
        $stmt->execute([$regex]);
        $lastID = $stmt->fetchColumn();

        if (!$lastID) {
            $nextNum = 1;
        } else {
            // Extract the numeric part after the last hyphen
            $parts = explode('-', $lastID);
            $lastNum = intval(end($parts));
            $nextNum = $lastNum + 1;
        }

        return $prefix . '-' . str_pad($nextNum, $padding, '0', STR_PAD_LEFT);
    } catch (Exception $e) {
        // Fallback to random if query fails (safety)
        return $prefix . '-' . strtoupper(substr(md5(uniqid(mt_rand(), true)), 0, 8));
    }
}
