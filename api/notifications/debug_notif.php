<?php
require_once __DIR__ . '/../../includes/db.php';
$sourceID = 'ORD-0010'; // Based on screenshot

echo "Checking Order Table for $sourceID:\n";
$stmt = $pdo->prepare("SELECT * FROM `order` WHERE orderID = ?");
$stmt->execute([$sourceID]);
$order = $stmt->fetch();
print_r($order);

if ($order) {
    $cid = $order['checkoutID'];
    echo "\nCheckout ID: $cid\n";
    
    echo "\nChecking item_list for $cid:\n";
    $stmt = $pdo->prepare("SELECT productID FROM item_list WHERE checkoutID = ?");
    $stmt->execute([$cid]);
    print_r($stmt->fetchAll());
    
    echo "\nChecking direct for $cid:\n";
    $stmt = $pdo->prepare("SELECT productID FROM direct WHERE checkoutID = ?");
    $stmt->execute([$cid]);
    print_r($stmt->fetchAll());
}
