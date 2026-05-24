<?php
/**
 * SOUVENIRIA — ADMIN NOTIFICATIONS API (Step 6)
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';

require_admin();

try {
    $status = $_GET['status'] ?? '';
    $type = $_GET['type'] ?? '';
    $search = $_GET['search'] ?? '';
    
    $query = "SELECT * FROM admin_notifications WHERE 1=1";
    $params = [];
    
    if ($status === 'unread') {
        $query .= " AND is_read = 0";
    } elseif ($status === 'read') {
        $query .= " AND is_read = 1";
    }
    
    if (!empty($type)) {
        $query .= " AND type = ?";
        $params[] = $type;
    }

    if (!empty($search)) {
        $query .= " AND (title LIKE ? OR description LIKE ? OR sourceID LIKE ?)";
        $params[] = "%$search%";
        $params[] = "%$search%";
        $params[] = "%$search%";
    }
    
    $query .= " ORDER BY created_at DESC LIMIT 100";
    
    $stmt = $pdo->prepare($query);
    $stmt->execute($params);
    $notifs = $stmt->fetchAll();

    foreach ($notifs as &$n) {
        $n['images'] = [];
        $n['associated_order_id'] = null;
        try {
            if ($n['type'] === 'Order' || $n['type'] === 'Request' || $n['type'] === 'Review') {
                $productIDs = [];
                if ($n['type'] === 'Order') {
                    $n['associated_order_id'] = $n['sourceID'];
                    $stmt = $pdo->prepare("SELECT checkoutID FROM `order` WHERE orderID = ?");
                    $stmt->execute([$n['sourceID']]);
                    $cid = $stmt->fetchColumn();
                    if ($cid) {
                        $stmt = $pdo->prepare("SELECT productID FROM item_list WHERE checkoutID = ? UNION SELECT productID FROM direct WHERE checkoutID = ?");
                        $stmt->execute([$cid, $cid]);
                        $productIDs = $stmt->fetchAll(PDO::FETCH_COLUMN);
                    }
                } elseif ($n['type'] === 'Request') {
                    $stmt = $pdo->prepare("SELECT orderID FROM order_request WHERE requestID = ?");
                    $stmt->execute([$n['sourceID']]);
                    $n['associated_order_id'] = $stmt->fetchColumn();
                    
                    if ($n['associated_order_id']) {
                        $stmt = $pdo->prepare("SELECT checkoutID FROM `order` WHERE orderID = ?");
                        $stmt->execute([$n['associated_order_id']]);
                        $cid = $stmt->fetchColumn();
                        if ($cid) {
                            $stmt = $pdo->prepare("SELECT productID FROM item_list WHERE checkoutID = ? UNION SELECT productID FROM direct WHERE checkoutID = ?");
                            $stmt->execute([$cid, $cid]);
                            $productIDs = $stmt->fetchAll(PDO::FETCH_COLUMN);
                        }
                    }
                } elseif ($n['type'] === 'Review') {
                    $stmt = $pdo->prepare("SELECT orderID FROM product_review WHERE reviewID = ?");
                    $stmt->execute([$n['sourceID']]);
                    $n['associated_order_id'] = $stmt->fetchColumn();
                    
                    if ($n['associated_order_id']) {
                        $stmt = $pdo->prepare("SELECT checkoutID FROM `order` WHERE orderID = ?");
                        $stmt->execute([$n['associated_order_id']]);
                        $cid = $stmt->fetchColumn();
                        if ($cid) {
                            $stmt = $pdo->prepare("SELECT productID FROM item_list WHERE checkoutID = ? UNION SELECT productID FROM direct WHERE checkoutID = ?");
                            $stmt->execute([$cid, $cid]);
                            $productIDs = $stmt->fetchAll(PDO::FETCH_COLUMN);
                        }
                    }
                }

                if (!empty($productIDs)) {
                    // Fetch images from product_images table
                    $placeholders = str_repeat('?,', count($productIDs) - 1) . '?';
                    $stmt = $pdo->prepare("SELECT image_path FROM product_images WHERE productID IN ($placeholders) GROUP BY productID ORDER BY display_order ASC");
                    $stmt->execute($productIDs);
                    while ($row = $stmt->fetch()) {
                        if (!empty($row['image_path'])) {
                            // Prefix with ../ because admin is in a subfolder
                            $n['images'][] = '../' . $row['image_path'];
                        }
                    }
                }
            }
        } catch (Exception $imgEx) {
            // Silently ignore image fetch errors
        }
    }
    
    // Always get total unread count for the badge
    $unreadStmt = $pdo->query("SELECT COUNT(*) FROM admin_notifications WHERE is_read = 0");
    $unread_count = $unreadStmt->fetchColumn();
    
    json_success([
        'notifications' => $notifs,
        'unread_count' => (int)$unread_count
    ]);
} catch (PDOException $e) {
    json_error('Failed to fetch admin notifications: ' . $e->getMessage(), 500);
}
