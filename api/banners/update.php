<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_once __DIR__ . '/../../includes/upload_helper.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$bannerID = trim($_POST['bannerID'] ?? '');
if (empty($bannerID)) json_error('Banner ID required');

$banner_url = trim($_POST['banner_url'] ?? '');
$display_location = $_POST['display_location'] ?? 'home_hero';
$display_order = intval($_POST['display_order'] ?? 0);

try {
    // Check if banner exists
    $stmt = $pdo->prepare('SELECT image_path FROM banner WHERE bannerID = ?');
    $stmt->execute([$bannerID]);
    $banner = $stmt->fetch();
    if (!$banner) json_error('Banner not found');

    // Update banner metadata
    $pdo->prepare('UPDATE banner SET banner_url = ?, display_location = ?, display_order = ? WHERE bannerID = ?')
        ->execute([$banner_url, $display_location, $display_order, $bannerID]);

    // Handle new image upload if provided
    if (isset($_FILES['banner_image']) && $_FILES['banner_image']['error'] === UPLOAD_ERR_OK) {
        // Upload new image
        $newPath = uploadBannerImage($_FILES['banner_image'], $bannerID);
        if (!$newPath) {
            json_error('Invalid image format or size');
        }

        // Delete old image from disk to avoid orphans
        if (!empty($banner['image_path'])) {
            $oldFullPath = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/' . $banner['image_path'];
            if (file_exists($oldFullPath)) {
                unlink($oldFullPath);
            } else {
                $fallbackPath = __DIR__ . '/../../' . $banner['image_path'];
                if (file_exists($fallbackPath)) {
                    unlink($fallbackPath);
                }
            }
        }

        // Update database with new image path
        $pdo->prepare('UPDATE banner SET image_path = ? WHERE bannerID = ?')
            ->execute([$newPath, $bannerID]);
    }

    // Admin log
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $_SESSION['user_id'], "Updated banner: $bannerID"]);

    json_success(null, 'Banner updated successfully');
} catch (PDOException $e) {
    json_error('Failed to update banner: ' . $e->getMessage(), 500);
}
