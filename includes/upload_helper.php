<?php
function uploadProductImage($file, $productID, $order) {
    $allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    
    // Validate MIME type using finfo (server-side, not just extension)
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mimeType = $finfo->file($file['tmp_name']);
    
    if (!in_array($mimeType, $allowed)) {
        return false;
    }
    if ($file['size'] > 5 * 1024 * 1024) {
        return false;
    }
    
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    if (!in_array($ext, $allowedExt)) {
        $ext = 'jpg';
    }
    
    $filename = $productID . '_' . $order . '.' . $ext;
    $dest = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/uploads/products/' . $filename;
    
    // Create directory if it doesn't exist
    $dir = dirname($dest);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    
    if (move_uploaded_file($file['tmp_name'], $dest)) {
        return 'uploads/products/' . $filename;
    }
    return false;
}

function uploadBannerImage($file, $bannerID) {
    $allowed = ['image/jpeg', 'image/png', 'image/webp'];
    
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mimeType = $finfo->file($file['tmp_name']);
    
    if (!in_array($mimeType, $allowed)) {
        return false;
    }
    if ($file['size'] > 5 * 1024 * 1024) {
        return false;
    }
    
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $filename = 'banner_' . $bannerID . '_' . time() . '.' . $ext;
    $dest = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/uploads/banners/' . $filename;
    
    $dir = dirname($dest);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    
    if (move_uploaded_file($file['tmp_name'], $dest)) {
        return 'uploads/banners/' . $filename;
    }
    return false;
}

function deleteProductImages($productID) {
    $pattern = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/uploads/products/' . $productID . '_*';
    foreach (glob($pattern) as $file) {
        if (is_file($file)) {
            unlink($file);
        }
    }
}
