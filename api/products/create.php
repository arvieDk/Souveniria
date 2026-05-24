<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_once __DIR__ . '/../../includes/upload_helper.php';

require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}

$name = trim($_POST['name'] ?? '');
$categoryID = trim($_POST['categoryID'] ?? '');
$price = trim($_POST['price'] ?? '0');
$discount_percentage = intval($_POST['discount_percentage'] ?? 0);
$stock = intval($_POST['stock'] ?? 0);
$description = trim($_POST['description'] ?? '');
$manufactured_date = $_POST['manufactured_date'] ?? date('Y-m-d');
$is_customizable = isset($_POST['is_customizable']) && $_POST['is_customizable'] === 'true';

// Validation
if (empty($name)) json_error('Product name is required');
if (empty($categoryID)) json_error('Category is required');
if ($price <= 0) json_error('Price must be greater than 0');

// Validate image count (3-4)
$imageCount = 0;
if (isset($_FILES['images'])) {
    $imageCount = is_array($_FILES['images']['name']) ? count($_FILES['images']['name']) : 1;
}
if ($imageCount < 3 || $imageCount > 4) {
    json_error('Please upload exactly 3 to 4 product images');
}

try {
    $pdo->beginTransaction();
    
    // Generate Product ID
    $productID = generateID('product', 'productID', 'PROD');
    
    // Clean up any existing orphan files/records for this ID to prevent clashes
    deleteProductImages($productID);
    $pdo->prepare('DELETE FROM product_images WHERE productID = ?')->execute([$productID]);
    $pdo->prepare('DELETE FROM product_variant WHERE productID = ?')->execute([$productID]);
    
    // Insert product
    $stmt = $pdo->prepare('INSERT INTO product (productID, categoryID, name, price, discount_percentage, stock, description, manufactured_date, is_customizable, is_hidden)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE)');
    $stmt->execute([
        $productID, $categoryID, $name, $price, $discount_percentage, $stock, $description, $manufactured_date, $is_customizable ? 1 : 0
    ]);
    
    // Upload images
    for ($i = 0; $i < $imageCount; $i++) {
        $file = [
            'name'     => $_FILES['images']['name'][$i],
            'type'     => $_FILES['images']['type'][$i],
            'tmp_name' => $_FILES['images']['tmp_name'][$i],
            'error'    => $_FILES['images']['error'][$i],
            'size'     => $_FILES['images']['size'][$i],
        ];
        
        if ($file['error'] !== UPLOAD_ERR_OK) {
            throw new Exception('Image upload failed for image ' . ($i + 1));
        }
        
        $path = uploadProductImage($file, $productID, $i);
        if (!$path) {
            throw new Exception('Invalid image format or size for image ' . ($i + 1));
        }
        
        $imageID = generateID('product_images', 'imageID', 'IMG');
        $stmt = $pdo->prepare('INSERT INTO product_images (imageID, productID, image_path, display_order) VALUES (?, ?, ?, ?)');
        $stmt->execute([$imageID, $productID, $path, $i]);
    }
    
    // Insert variants if provided
    if (!empty($_POST['variants'])) {
        $variants = json_decode($_POST['variants'], true);
        if (is_array($variants)) {
            foreach ($variants as $v) {
                $variantID = generateID('product_variant', 'variantID', 'VAR');
                $stmt = $pdo->prepare('INSERT INTO product_variant (variantID, productID, variant_type, variant_label, stock, custom_fonts, custom_colors) VALUES (?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([
                    $variantID,
                    $productID,
                    $v['variant_type'] ?? 'size',
                    $v['variant_label'] ?? '',
                    intval($v['stock'] ?? 0),
                    $v['custom_fonts'] ?? '',
                    $v['custom_colors'] ?? ''
                ]);
            }
            
            // Sync overall product stock from variants
            $stmt = $pdo->prepare('SELECT SUM(stock) FROM product_variant WHERE productID = ?');
            $stmt->execute([$productID]);
            $totalVariantStock = (int)$stmt->fetchColumn();
            $pdo->prepare('UPDATE product SET stock = ? WHERE productID = ?')->execute([$totalVariantStock, $productID]);
        }
    }
    
    // Log to changelogs
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $logStmt = $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)');
    $logStmt->execute([$logID, $adminID, "Added product: $name (ID: $productID)"]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $updateStmt = $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, ?, ?, ?, ?)');
    $updateStmt->execute([$updateID, $adminID, $logID, 'Add', "Added product: $name"]);
    
    $pdo->commit();
    
    json_success(['productID' => $productID], 'Product created successfully');
    
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    // Clean up uploaded images if product creation failed
    if (isset($productID)) {
        deleteProductImages($productID);
    }
    json_error($e->getMessage(), 500);
}
