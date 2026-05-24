<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_once __DIR__ . '/../../includes/upload_helper.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$banner_url = trim($_POST['banner_url'] ?? '');
$display_location = $_POST['display_location'] ?? 'home_hero';
$start_date = $_POST['start_date'] ?? null;
$end_date = $_POST['end_date'] ?? null;
$display_order = intval($_POST['display_order'] ?? 0);

if (!isset($_FILES['banner_image'])) json_error('Banner image required');

$path = null;
try {
    $bannerID = generateID('banner', 'bannerID', 'BAN');
    
    // Initial insert with empty image path to avoid strict NOT NULL constraint issues
    $pdo->prepare('INSERT INTO banner (bannerID, banner_url, display_location, display_order, is_active, created_date, image_path) VALUES (?, ?, ?, ?, 1, NOW(), "")')
        ->execute([$bannerID, $banner_url, $display_location, $display_order]);
    
    $path = uploadBannerImage($_FILES['banner_image'], $bannerID);
    if (!$path) { 
        $pdo->prepare('DELETE FROM banner WHERE bannerID = ?')->execute([$bannerID]); 
        json_error('Invalid image'); 
    }
    
    $pdo->prepare('UPDATE banner SET image_path = ? WHERE bannerID = ?')->execute([$path, $bannerID]);
    
    // Admin log
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $_SESSION['user_id'], "Created banner: $bannerID"]);
    
    json_success(['bannerID' => $bannerID], 'Banner created');
} catch (Exception $e) {
    if (isset($bannerID)) {
        $pdo->prepare('DELETE FROM banner WHERE bannerID = ?')->execute([$bannerID]);
    }
    if ($path) {
        $fullPath = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/' . $path;
        if (file_exists($fullPath)) {
            unlink($fullPath);
        } else {
            $fallbackPath = __DIR__ . '/../../' . $path;
            if (file_exists($fallbackPath)) {
                unlink($fallbackPath);
            }
        }
    }
    json_error('Failed: ' . $e->getMessage(), 500);
}
