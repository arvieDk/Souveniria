<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);
$bannerID = trim($input['bannerID'] ?? '');
if (empty($bannerID)) json_error('Banner ID required');

try {
    $stmt = $pdo->prepare('SELECT image_path FROM banner WHERE bannerID = ?');
    $stmt->execute([$bannerID]);
    $banner = $stmt->fetch();
    if ($banner && !empty($banner['image_path'])) {
        $fullPath = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/' . $banner['image_path'];
        if (file_exists($fullPath)) {
            unlink($fullPath);
        } else {
            $fallbackPath = __DIR__ . '/../../' . $banner['image_path'];
            if (file_exists($fallbackPath)) {
                unlink($fallbackPath);
            }
        }
    }
    $pdo->prepare('DELETE FROM banner WHERE bannerID = ?')->execute([$bannerID]);
    json_success(null, 'Banner deleted');
} catch (PDOException $e) { json_error('Failed', 500); }
