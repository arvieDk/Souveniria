<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

$id = trim($_GET['id'] ?? '');
if (empty($id)) json_error('Product ID required');

try {
    $stmt = $pdo->prepare('SELECT p.*, c.product_type as category_name, c.sorting_type
        FROM product p JOIN category c ON p.categoryID = c.categoryID
        WHERE p.productID = ?');
    $stmt->execute([$id]);
    $product = $stmt->fetch();
    
    if (!$product) json_error('Product not found', 404);
    
    // Check role to prevent admin views from skewing analytics
    $session = get_session_user();
    $isAdmin = (isset($session['role']) && $session['role'] === 'admin');
    
    // Increment view_count only for customers/guests
    if (!$isAdmin) {
        $pdo->prepare('UPDATE product SET view_count = view_count + 1 WHERE productID = ?')->execute([$id]);
    }

    if ($product['is_deleted'] || ($product['is_hidden'] && !$isAdmin)) {
        json_error('Product not found', 404);
    }
    
    // Check if in wishlist
    $product['is_wishlisted'] = false;
    if (!empty($session['user_id']) && $session['role'] === 'customer') {
        $wStmt = $pdo->prepare('SELECT 1 FROM wishlist WHERE customerID = ? AND productID = ?');
        $wStmt->execute([$session['user_id'], $id]);
        $product['is_wishlisted'] = (bool)$wStmt->fetch();
    }
    
    // Get images
    $stmt = $pdo->prepare('SELECT * FROM product_images WHERE productID = ? ORDER BY display_order ASC');
    $stmt->execute([$id]);
    $product['images'] = $stmt->fetchAll();
    
    // Get variants
    $stmt = $pdo->prepare('SELECT * FROM product_variant WHERE productID = ? ORDER BY variant_type, variant_label');
    $stmt->execute([$id]);
    $product['variants'] = $stmt->fetchAll();
    
    // Get reviews
    $stmt = $pdo->prepare('SELECT pr.*, c.name as customer_name
        FROM product_review pr
        JOIN `order` o ON pr.orderID = o.orderID
        JOIN customer c ON o.customerID = c.customerID
        WHERE o.orderID IN (
            SELECT DISTINCT ord.orderID FROM item_list il
            JOIN `order` ord ON il.checkoutID = ord.checkoutID
            WHERE il.productID = ?
        )
        OR o.orderID IN (
            SELECT DISTINCT ord2.orderID FROM direct d
            JOIN `order` ord2 ON d.checkoutID = ord2.checkoutID
            WHERE d.productID = ?
        )
        ORDER BY pr.date DESC LIMIT 10');
    $stmt->execute([$id, $id]);
    $product['reviews'] = $stmt->fetchAll();
    
    // Check if customer can rate this product and retrieve my_review if available
    $product['can_rate_orderID'] = null;
    $product['my_review'] = null;
    if (!empty($session['user_id']) && $session['role'] === 'customer') {
        $stmtOrd = $pdo->prepare('
            SELECT o.orderID FROM `order` o
            WHERE o.customerID = ? AND o.status = "Completed"
            AND (
                o.checkoutID IN (SELECT checkoutID FROM item_list WHERE productID = ?)
                OR o.checkoutID IN (SELECT checkoutID FROM direct WHERE productID = ?)
            )
            ORDER BY o.created_date DESC
        ');
        $stmtOrd->execute([$session['user_id'], $id, $id]);
        $ordersToCheck = $stmtOrd->fetchAll(PDO::FETCH_COLUMN);
        
        if (!empty($ordersToCheck)) {
            foreach ($ordersToCheck as $ordID) {
                $stmtRevCheck = $pdo->prepare('SELECT rating, description, date FROM product_review WHERE orderID = ?');
                $stmtRevCheck->execute([$ordID]);
                $revCheck = $stmtRevCheck->fetch();
                if ($revCheck) {
                    if (!$product['my_review']) {
                        $product['my_review'] = [
                            'rating' => intval($revCheck['rating']),
                            'description' => $revCheck['description'],
                            'date' => $revCheck['date']
                        ];
                    }
                } else {
                    $product['can_rate_orderID'] = $ordID;
                }
            }
        }
    }
    
    // Get average rating
    $product['avg_rating'] = 0;
    $product['review_count'] = 0;
    if (!empty($product['reviews'])) {
        $ratings = array_column($product['reviews'], 'rating');
        $product['avg_rating'] = round(array_sum($ratings) / count($ratings), 1);
        $product['review_count'] = count($ratings);
    }
    
    // Get recommended products (same category)
    $stmt = $pdo->prepare('SELECT p.productID, p.name, p.price, p.stock,
        (SELECT pi.image_path FROM product_images pi WHERE pi.productID = p.productID ORDER BY pi.display_order ASC LIMIT 1) as primary_image
        FROM product p WHERE p.categoryID = ? AND p.productID != ? AND p.is_hidden = FALSE
        ORDER BY RAND() LIMIT 5');
    $stmt->execute([$product['categoryID'], $id]);
    $product['recommended'] = $stmt->fetchAll();
    
    // Sanitize
    $product['name'] = htmlspecialchars($product['name'], ENT_QUOTES, 'UTF-8');
    $product['description'] = htmlspecialchars($product['description'] ?? '', ENT_QUOTES, 'UTF-8');
    
    json_success($product);
    
} catch (PDOException $e) {
    json_error('Failed to fetch product details', 500);
}
