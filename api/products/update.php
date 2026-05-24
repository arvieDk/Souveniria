<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_once __DIR__ . '/../../includes/upload_helper.php';

require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$productID = $_POST['productID'] ?? '';
if (empty($productID)) json_error('Product ID required');

$name = trim($_POST['name'] ?? '');
$categoryID = $_POST['categoryID'] ?? '';
$price = trim($_POST['price'] ?? '0');
$discount_percentage = intval($_POST['discount_percentage'] ?? 0);
$stock = intval($_POST['stock'] ?? 0);
$description = trim($_POST['description'] ?? '');
$manufactured_date = $_POST['manufactured_date'] ?? null;
$is_customizable = isset($_POST['is_customizable']) && $_POST['is_customizable'] === 'true';

if (empty($name)) json_error('Product name is required');

try {
    $pdo->beginTransaction();
    
    // Update product
    $sql = 'UPDATE product SET name = ?, categoryID = ?, price = ?, discount_percentage = ?, stock = ?, description = ?, is_customizable = ?';
    $params = [$name, $categoryID, $price, $discount_percentage, $stock, $description, $is_customizable ? 1 : 0];
    
    if ($manufactured_date) {
        $sql .= ', manufactured_date = ?';
        $params[] = $manufactured_date;
    }
    
    $sql .= ' WHERE productID = ?';
    $params[] = $productID;
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    
    // 1. Handle specific image deletions
    $deleteImages = json_decode($_POST['delete_images'] ?? '[]', true);
    if (!empty($deleteImages)) {
        foreach ($deleteImages as $imgID) {
            $stmt = $pdo->prepare('SELECT image_path FROM product_images WHERE imageID = ? AND productID = ?');
            $stmt->execute([$imgID, $productID]);
            $img = $stmt->fetch();
            if ($img) {
                $fullPath = $_SERVER['DOCUMENT_ROOT'] . '/souveniria/' . $img['image_path'];
                if (file_exists($fullPath)) unlink($fullPath);
                $pdo->prepare('DELETE FROM product_images WHERE imageID = ?')->execute([$imgID]);
            }
        }
    }

    // 2. Handle new images if uploaded
    if (isset($_FILES['images']) && !empty($_FILES['images']['name'][0])) {
        $imageCount = count($_FILES['images']['name']);
        
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM product_images WHERE productID = ?');
        $stmt->execute([$productID]);
        $currentCount = $stmt->fetchColumn();
        
        if (($currentCount + $imageCount) > 4) {
            throw new Exception('Product cannot have more than 4 images');
        }
        
        for ($i = 0; $i < $imageCount; $i++) {
            $file = [
                'name' => $_FILES['images']['name'][$i],
                'type' => $_FILES['images']['type'][$i],
                'tmp_name' => $_FILES['images']['tmp_name'][$i],
                'error' => $_FILES['images']['error'][$i],
                'size' => $_FILES['images']['size'][$i],
            ];
            $nextOrder = $currentCount + $i;
            $path = uploadProductImage($file, $productID, $nextOrder);
            if (!$path) throw new Exception('Invalid image');
            
            $imageID = generateID('product_images', 'imageID', 'IMG');
            $pdo->prepare('INSERT INTO product_images (imageID, productID, image_path, display_order) VALUES (?, ?, ?, ?)')->execute([$imageID, $productID, $path, $nextOrder]);
        }
    }
    
    // 3. Update variants (Avoid deleting used ones)
    if (isset($_POST['variants'])) {
        $newVariants = json_decode($_POST['variants'], true);
        if (is_array($newVariants)) {
            $keptVariantIDs = [];
            foreach ($newVariants as $v) {
                $vID = $v['variantID'] ?? '';
                $type = $v['variant_type'];
                $label = $v['variant_label'];
                $extra = trim($v['extra_price'] ?? '0');
                $vStock = intval($v['stock'] ?? 0);
                $fonts = $v['custom_fonts'] ?? '';
                $colors = $v['custom_colors'] ?? '';

                if (!empty($vID)) {
                    // Fetch old stock to check for restock
                    $stmtCheck = $pdo->prepare('SELECT stock FROM product_variant WHERE variantID = ?');
                    $stmtCheck->execute([$vID]);
                    $oldStock = (int)$stmtCheck->fetchColumn();

                    // Update existing
                    $pdo->prepare('UPDATE product_variant SET variant_type = ?, variant_label = ?, stock = ?, custom_fonts = ?, custom_colors = ? WHERE variantID = ? AND productID = ?')
                        ->execute([$type, $label, $vStock, $fonts, $colors, $vID, $productID]);
                    $keptVariantIDs[] = $vID;

                    // If restocked, notify wishlisters
                    if ($oldStock === 0 && $vStock > 0) {
                        $wStmt = $pdo->prepare('SELECT customerID FROM wishlist WHERE productID = ?');
                        $wStmt->execute([$productID]);
                        $customers = $wStmt->fetchAll(PDO::FETCH_COLUMN);

                        foreach ($customers as $cid) {
                            $totalPrice = floatval($price);
                            if ($discount_percentage > 0) {
                                $discountedPrice = $totalPrice - ($totalPrice * ($discount_percentage / 100));
                                $priceFmt = "₱" . number_format($discountedPrice, 2) . " (Sale: {$discount_percentage}% OFF!)";
                            } else {
                                $priceFmt = "₱" . number_format($totalPrice, 2);
                            }
                            $notifBody = "Great news! The product is now back in stock!\n\n• Variant: {$type} - {$label}\n• Price: {$priceFmt}\n• Available Stock: {$vStock}";
                            
                            $notifID = generateID('notification', 'notificationID', 'NOTIF');
                            $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, snapshot_request, description, is_read, date) VALUES (?, ?, "Item Restocked!", "System", ?, ?, 0, NOW())')
                                ->execute([$notifID, $cid, $productID, $notifBody]);
                        }
                    }
                } else {
                    // Insert new
                    $newID = generateID('product_variant', 'variantID', 'VAR');
                    $pdo->prepare('INSERT INTO product_variant (variantID, productID, variant_type, variant_label, stock, custom_fonts, custom_colors) VALUES (?, ?, ?, ?, ?, ?, ?)')
                        ->execute([$newID, $productID, $type, $label, $vStock, $fonts, $colors]);
                    $keptVariantIDs[] = $newID;
                }
            }

            // Sync overall product stock from variants
            $stmt = $pdo->prepare('SELECT SUM(stock) FROM product_variant WHERE productID = ?');
            $stmt->execute([$productID]);
            $totalVariantStock = (int)$stmt->fetchColumn();
            $pdo->prepare('UPDATE product SET stock = ? WHERE productID = ?')->execute([$totalVariantStock, $productID]);

            // Delete variants NOT in the new list, but ONLY if they aren't in item_list
            $stmt = $pdo->prepare('SELECT variantID FROM product_variant WHERE productID = ?');
            $stmt->execute([$productID]);
            $currentVariantIDs = $stmt->fetchAll(PDO::FETCH_COLUMN);

            foreach ($currentVariantIDs as $oldID) {
                if (!in_array($oldID, $keptVariantIDs)) {
                    // Check if used in orders
                    $check = $pdo->prepare('SELECT 1 FROM item_list WHERE variantID = ? LIMIT 1');
                    $check->execute([$oldID]);
                    if (!$check->fetch()) {
                        $pdo->prepare('DELETE FROM product_variant WHERE variantID = ?')->execute([$oldID]);
                    } else {
                        // If used, we just leave it there so orders don't break. 
                        // It won't show in the admin edit list anymore (it's "soft-removed" from the active product configuration)
                    }
                }
            }
        }
    }
    
    // Log
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $logStmt = $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)');
    $logStmt->execute([$logID, $adminID, "Updated product: $name (ID: $productID)"]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, ?, ?, ?, ?)')
        ->execute([$updateID, $adminID, $logID, 'Update', "Updated product: $name"]);
    
    $pdo->commit();
    json_success(null, 'Product updated successfully');
    
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
