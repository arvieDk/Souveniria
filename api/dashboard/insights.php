<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

try {
    $type = $_GET['type'] ?? 'hot';
    $data = [];

    switch ($type) {
        case 'hot':
            // Hot Products: purchased >= 10 OR viewed >= 50
            $sql = "SELECT p.productID, p.name, p.view_count, p.price, p.stock, 
                    (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image,
                    (SELECT IFNULL(SUM(il.quantity), 0) FROM item_list il JOIN `order` o ON il.checkoutID = o.checkoutID WHERE il.productID = p.productID AND o.status = 'Completed') as purchase_count
                    FROM product p
                    WHERE p.is_deleted = 0 AND (p.view_count >= 50 OR (SELECT IFNULL(SUM(il2.quantity), 0) FROM item_list il2 JOIN `order` o2 ON il2.checkoutID = o2.checkoutID WHERE il2.productID = p.productID AND o2.status = 'Completed') >= 10)
                    ORDER BY (p.view_count + (SELECT IFNULL(SUM(il3.quantity), 0) FROM item_list il3 JOIN `order` o3 ON il3.checkoutID = o3.checkoutID WHERE il3.productID = p.productID AND o3.status = 'Completed')) DESC 
                    LIMIT 10";
            $data = $pdo->query($sql)->fetchAll();
            $data = array_map(function($item) {
                $item['count'] = $item['purchase_count'] . " sold / " . $item['view_count'] . " views";
                return $item;
            }, $data);
            break;
            
        case 'popular':
            // Popular Items: viewed >= 100
            $sql = "SELECT p.productID, p.name, p.view_count as count, p.price, p.stock, 
                    (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
                    FROM product p WHERE p.view_count >= 100 AND p.is_deleted = 0 ORDER BY p.view_count DESC LIMIT 10";
            $data = $pdo->query($sql)->fetchAll();
            break;

        case 'sale':
            // Fetch products where discount_percentage is greater than 0
            $sql = "SELECT p.productID, p.name, p.price, p.stock, p.discount_percentage,
                    (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image,
                    p.discount_percentage as count 
                    FROM product p 
                    WHERE p.discount_percentage > 0 AND p.is_deleted = 0 
                    ORDER BY p.discount_percentage DESC LIMIT 20";
            $data = $pdo->query($sql)->fetchAll();
            break;

        case 'lowstock':
            // Low Stock check: variant-specific stock if variants exist, otherwise main product stock
            $sql = "SELECT productID, name, stock, price, stock as count, base_name, primary_image
                    FROM (
                        SELECT 
                            p.productID, 
                            CONCAT(p.name, ' (', pv.variant_label, ')') as name, 
                            pv.stock as stock, 
                            p.price as price,
                            p.name as base_name,
                            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
                        FROM product_variant pv
                        JOIN product p ON pv.productID = p.productID
                        WHERE p.is_deleted = 0 AND p.is_hidden = 0 AND pv.stock <= 10
 
                        UNION ALL
 
                        SELECT 
                            p.productID, 
                            p.name, 
                            p.stock as stock, 
                            p.price,
                            p.name as base_name,
                            (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
                        FROM product p
                        WHERE p.is_deleted = 0 AND p.is_hidden = 0 AND p.stock <= 10
                          AND NOT EXISTS (SELECT 1 FROM product_variant pv WHERE pv.productID = p.productID)
                    ) AS combined_low_stock
                    ORDER BY stock ASC
                    LIMIT 20";
            $data = $pdo->query($sql)->fetchAll();
            break;

        case 'active':
            // Visible and Not Deleted
            $sql = "SELECT p.productID, p.name, p.stock as count, p.price, p.stock,
                    (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
                    FROM product p WHERE p.is_hidden = 0 AND p.is_deleted = 0 ORDER BY p.created_date DESC LIMIT 20";
            $data = $pdo->query($sql)->fetchAll();
            $data = array_map(function($item) { $item['count'] = $item['stock'] . ' in stock'; return $item; }, $data);
            break;

        case 'hidden':
            // Hidden and Not Deleted
            $sql = "SELECT p.productID, p.name, p.stock as count, p.price, p.stock,
                    (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
                    FROM product p WHERE p.is_hidden = 1 AND p.is_deleted = 0 ORDER BY p.created_date DESC LIMIT 20";
            $data = $pdo->query($sql)->fetchAll();
            $data = array_map(function($item) { $item['count'] = $item['stock'] . ' in stock'; return $item; }, $data);
            break;

        case 'deleted':
            // Deleted
            $sql = "SELECT p.productID, p.name, p.stock as count, p.price, p.stock,
                    (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
                    FROM product p WHERE p.is_deleted = 1 ORDER BY p.created_date DESC LIMIT 20";
            $data = $pdo->query($sql)->fetchAll();
            $data = array_map(function($item) { $item['count'] = 'Archived'; return $item; }, $data);
            break;
    }

    json_success($data);
} catch (Exception $e) {
    json_error('Failed to fetch insights: ' . $e->getMessage(), 500);
}
