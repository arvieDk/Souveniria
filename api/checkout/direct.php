<?php
/**
 * SOUVENIRIA — DIRECT CHECKOUT TRANS-FLOW (9-STEP)
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_once __DIR__ . '/../../includes/shipping_helper.php';

require_customer();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

// Support both JSON and FormData
$is_form_data = !empty($_POST);
if ($is_form_data) {
    $productID = trim($_POST['productID'] ?? '');
    $quantity = max(1, intval($_POST['quantity'] ?? 1));
    $payment_method = $_POST['payment_method'] ?? 'COD';
    $order_mode = $_POST['order_mode'] ?? 'Delivery';
    $voucher_code = trim($_POST['voucher_code'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $full_name = trim($_POST['full_name'] ?? '');
    $contact_number = trim($_POST['contact_number'] ?? '');
    $shipping = json_decode($_POST['shipping'] ?? '[]', true);
    $customer_addr = json_decode($_POST['customer_addr'] ?? '[]', true);
    $pickup_id = trim($_POST['pickup_point_id'] ?? '');
    $pickup_point = $_POST['pickup_point'] ?? '';
    $is_customer_same = ($_POST['is_customer_same'] ?? '1') === '1';
    $variantID = isset($_POST['variantID']) ? trim($_POST['variantID']) : null;
    $custom_text = trim($_POST['custom_text'] ?? '');
    $custom_font = trim($_POST['custom_font'] ?? '');
    $custom_color = trim($_POST['custom_color'] ?? '');
    $customizeID = isset($_POST['customizeID']) ? trim($_POST['customizeID']) : null;
    $payment_reference = trim($_POST['payment_reference'] ?? '');
    $shipping_method_id = trim($_POST['shipping_method_id'] ?? '');
    $shipping_fee = floatval($_POST['shipping_fee'] ?? 0);
} else {
    $input = json_decode(file_get_contents('php://input'), true);
    $productID = trim($input['productID'] ?? '');
    $quantity = max(1, intval($input['quantity'] ?? 1));
    $payment_method = $input['payment_method'] ?? 'COD';
    $order_mode = $input['order_mode'] ?? 'Delivery';
    $voucher_code = trim($input['voucher_code'] ?? '');
    $email = trim($input['email'] ?? '');
    $full_name = trim($input['full_name'] ?? '');
    $contact_number = trim($input['contact_number'] ?? '');
    $shipping = $input['shipping'] ?? [];
    $customer_addr = $input['customer_addr'] ?? [];
    $pickup_id = trim($input['pickup_point_id'] ?? '');
    $pickup_point = $input['pickup_point'] ?? '';
    $is_customer_same = $input['is_customer_same'] ?? true;
    $variantID = isset($input['variantID']) ? trim($input['variantID']) : null;
    $payment_reference = trim($input['payment_reference'] ?? '');
    $shipping_method_id = trim($input['shipping_method_id'] ?? '');
    $shipping_fee = floatval($input['shipping_fee'] ?? 0);
    $custom_text = trim($input['custom_text'] ?? '');
    $custom_font = trim($input['custom_font'] ?? '');
    $custom_color = trim($input['custom_color'] ?? '');
    $customizeID = isset($input['customizeID']) ? trim($input['customizeID']) : null;
}
$customerID = $_SESSION['user_id'];

if (empty($productID)) json_error('Product ID required');
if (empty($email)) json_error('Email address required');
if (empty($full_name)) $full_name = "Customer";

try {
    $pdo->beginTransaction();

    // 1. Get Product with FOR UPDATE lock (Step 4a)
    $stmt = $pdo->prepare('SELECT p.*, c.categoryID FROM product p JOIN category c ON p.categoryID = c.categoryID WHERE p.productID = ? AND p.is_hidden = FALSE AND p.is_deleted = FALSE FOR UPDATE');
    $stmt->execute([$productID]);
    $product = $stmt->fetch();
    if (!$product) throw new Exception('Product not found or currently unavailable');
    
    if (!empty($variantID)) {
        $vStmt = $pdo->prepare('SELECT stock FROM product_variant WHERE variantID = ? FOR UPDATE');
        $vStmt->execute([$variantID]);
        $variant = $vStmt->fetch();
        if (!$variant || $variant['stock'] < $quantity) {
            throw new Exception('Insufficient stock for the selected variant');
        }
    } else {
        if ($product['stock'] < $quantity) throw new Exception('Insufficient overall product stock');
    }

    // Calculate Correct Price (Sale Price vs Regular Price)
    $unitPrice = floatval($product['price']);
    if (!empty($product['discount_percentage']) && $product['discount_percentage'] > 0) {
        $unitPrice = $unitPrice * (1 - (intval($product['discount_percentage']) / 100));
    }

    $subtotal = $unitPrice * $quantity;
    
    // Calculate Weight
    $itemWeight = calculateItemWeight($product['categoryID'], $product['price']);
    $totalWeight = $itemWeight * $quantity;

    // 2. Customer Address (Step 4b)
    $customerAddressID = null;
    if ($order_mode === 'Pickup') {
        $customerAddressID = generateID('customer_address', 'customerAddressID', 'CADDR');
        $stmt = $pdo->prepare('INSERT INTO customer_address 
            (customerAddressID, first_name, last_name, email, phone, company, country_region, home_address, region, province, city_municipality, barangay, postal_code) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        
        $b_fname = !empty($customer_addr['first_name']) ? $customer_addr['first_name'] : $full_name;
        $b_lname = !empty($customer_addr['last_name']) ? $customer_addr['last_name'] : '';
    
        $stmt->execute([
            $customerAddressID,
            $b_fname,
            $b_lname,
            $customer_addr['email'] ?? $email,
            $customer_addr['phone'] ?? $contact_number,
            $customer_addr['company'] ?? null,
            'Philippines',
            $customer_addr['home_address'] ?? '',
            $customer_addr['region'] ?? '',
            $customer_addr['province'] ?? '',
            $customer_addr['city_municipality'] ?? '',
            $customer_addr['barangay'] ?? '',
            $customer_addr['postal_code'] ?? ''
        ]);
    }

    // 3. Shipping Address (Step 4c)
    $shippingAddressID = null;
    if ($order_mode === 'Delivery') {
        $shippingAddressID = generateID('shipping_address', 'shippingAddressID', 'SADDR');
        $stmt = $pdo->prepare('INSERT INTO shipping_address 
            (shippingAddressID, first_name, last_name, email, phone, company, country_region, home_address, region, province, city_municipality, barangay, postal_code) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        
        $s_fname = !empty($shipping['first_name']) ? $shipping['first_name'] : $full_name;
        $s_lname = !empty($shipping['last_name']) ? $shipping['last_name'] : '';

        $stmt->execute([
            $shippingAddressID,
            $s_fname,
            $s_lname,
            $shipping['email'] ?? $email,
            $shipping['phone'] ?? $contact_number,
            $shipping['company'] ?? null,
            'Philippines',
            $shipping['home_address'] ?? '',
            $shipping['region'] ?? '',
            $shipping['province'] ?? '',
            $shipping['city_municipality'] ?? '',
            $shipping['barangay'] ?? '',
            $shipping['postal_code'] ?? ''
        ]);
    }

    // 4. Voucher Logic (Step 4d)
    $discount = 0;
    $voucherID = null;
    $allocID = null;
    if (!empty($voucher_code)) {
        $stmt = $pdo->prepare('SELECT v.*, va.codeID FROM voucher v 
                                JOIN voucher_allocation va ON v.voucherID = va.voucherID 
                                JOIN product_review pr ON va.reviewID = pr.reviewID
                                JOIN `order` o ON pr.orderID = o.orderID
                                WHERE v.code = ? AND o.customerID = ? AND va.status = "Active" AND v.expiration_date >= CURDATE() LIMIT 1');
        $stmt->execute([$voucher_code, $customerID]);
        $vData = $stmt->fetch();
        if ($vData) {
            $voucherID = $vData['voucherID'];
            $allocID = $vData['codeID'];
            // Flexible Voucher Calculation
            if (strpos($vData['voucher_type'], 'Percentage') !== false) {
                $discount = $subtotal * ($vData['discount_value'] / 100);
            } else {
                $discount = $vData['discount_value'];
            }
        }
    }
    $totalDue = max(0, $subtotal - $discount);

    // 4.5 Handle Shipping Mode Fee (Step 4b/c)
    $final_shipping_fee = 0;
    $courier = 'Pickup';
    if ($order_mode === 'Delivery') {
        $prov = $shipping['province'] ?? '';
        
        // 2. Get Selected Method Info From shipping_methods table
        if (!empty($shipping_method_id)) {
            $sm = $pdo->prepare("SELECT name, base_fee, free_threshold FROM shipping_methods WHERE methodID = ?");
            $sm->execute([$shipping_method_id]);
            $methodData = $sm->fetch();
            if ($methodData) {
                $courier = $methodData['name'];
                $final_shipping_fee = calculateShippingFee($courier, 0, $prov, $subtotal, $methodData['free_threshold'], $methodData['base_fee']);
            } else {
                $courier = 'Standard Shipping';
                $final_shipping_fee = 50.00;
            }
        } else {
            $courier = 'Standard Shipping';
            $final_shipping_fee = 50.00;
        }
    }

    // 5. Create Payment Record (Step 4e)
    $totalDue = max(0, ($subtotal + $final_shipping_fee) - $discount);
    $paymentID = generateID('payment', 'paymentID', 'PAY');
    
    $paymentCategory = 'COD';
    if ($payment_method === 'GCash' || $payment_method === 'OnlinePayment') {
        $paymentCategory = 'OnlinePayment';
    } else if ($payment_method === 'COP') {
        $paymentCategory = 'COP';
    }
    
    $stmt = $pdo->prepare('INSERT INTO payment (paymentID, payment_category, total_amount_due, voucherID) VALUES (?, ?, ?, ?)');
    $stmt->execute([$paymentID, $paymentCategory, $totalDue, $voucherID]);

    // 6. Payment Details (Step 4f)
    if ($paymentCategory === 'OnlinePayment') {
        $proof_path = null;
        if (!empty($_FILES['payment_proof'])) {
            $f = $_FILES['payment_proof'];
            $ext = pathinfo($f['name'], PATHINFO_EXTENSION);
            $newName = 'PAY-DIR-' . time() . '-' . rand(1000, 9999) . '.' . $ext;
            $uploadDir = __DIR__ . '/../../assets/images/payments/';
            if (!is_dir($uploadDir)) mkdir($uploadDir, 0777, true);
            if (move_uploaded_file($f['tmp_name'], $uploadDir . $newName)) {
                $proof_path = 'assets/images/payments/' . $newName;
            }
        }
        
        $onlinePaymentID = generateID('onlinepayment', 'onlinePaymentID', 'OPAY');
        $pdo->prepare('INSERT INTO onlinePayment (onlinePaymentID, paymentID, payment_date, wallet_status, is_successfull, proof_of_payment, payment_reference) VALUES (?, ?, CURDATE(), "Pending", FALSE, ?, ?)')
            ->execute([$onlinePaymentID, $paymentID, $proof_path, $payment_reference]);
    } else if ($paymentCategory === 'COD') {
        $codID = generateID('cashondelivery', 'codID', 'COD');
        $pdo->prepare('INSERT INTO cashOnDelivery (codID, paymentID) VALUES (?, ?)')
            ->execute([$codID, $paymentID]);
    }

    // 7. Create Checkout (Step 5a)
    $checkoutID = generateID('checkout', 'checkoutID', 'CHK');
    $pdo->prepare('INSERT INTO checkout (checkoutID, subtotal, checkout_type, paymentID) VALUES (?, ?, "direct", ?)')->execute([$checkoutID, $subtotal, $paymentID]);

    // 8. Link Items (Step 5b) - ALWAYS CREATE NEW CUSTOMIZATION
    $customizeID = null;
    if ($product['is_customizable'] && (!empty($custom_text) || !empty($custom_font) || !empty($custom_color))) {
        $customizeID = generateID('customize', 'customizeID', 'CUSTM');
        $stmt = $pdo->prepare('INSERT INTO customize (customizeID, productID, description, text_font, text_color) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([$customizeID, $productID, $custom_text, $custom_font, $custom_color]);
    }

    $directID = generateID('direct', 'directID', 'DIR');
    $pdo->prepare('INSERT INTO direct (directID, checkoutID, productID, variantID, quantity, customizeID, custom_text, custom_font, custom_color, price_at_purchase) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([
            $directID,
            $checkoutID, 
            $productID, 
            $variantID, 
            $quantity, 
            $customizeID, 
            $custom_text, 
            $custom_font, 
            $custom_color, 
            $unitPrice
        ]);
    
    // Decrement Stock (Step 5e)
    if (!empty($variantID)) {
        $pdo->prepare('UPDATE product_variant SET stock = stock - ? WHERE variantID = ? AND stock >= ?')
            ->execute([$quantity, $variantID, $quantity]);
    }
    $pdo->prepare('UPDATE product SET stock = stock - ? WHERE productID = ? AND stock >= ?')
        ->execute([$quantity, $productID, $quantity]);

    // 9. Order Record (Step 5c)
    $orderID = generateID('order', 'orderID', 'ORD');
    $pdo->prepare('INSERT INTO `order` (orderID, customerID, item_amount_due, order_date, status, order_mode, paymentID, checkoutID, reference_number) 
                   VALUES (?, ?, ?, CURDATE(), "Pending", ?, ?, ?, "TEMP")')
        ->execute([$orderID, $customerID, $totalDue, $order_mode, $paymentID, $checkoutID]);
    
    $refNumber = 'SOU-' . date('Ymd') . '-' . $orderID;
    $pdo->prepare('UPDATE `order` SET reference_number = ? WHERE orderID = ?')->execute([$refNumber, $orderID]);

    // 10. Delivery Link (Step 5d)
    if ($order_mode === 'Pickup') {
        $final_point = trim($pickup_point);
        if (empty($final_point)) $final_point = 'Ayala Malls Legazpi'; 

        $stmt = $pdo->prepare('INSERT INTO in_pickup (orderID, pickup_point, customerAddressID) VALUES (?, ?, ?)');
        $stmt->execute([$orderID, $final_point, $customerAddressID]);
    } else {
        $shipmentID = generateID('shipment_details', 'shipmentID', 'SDET');
        $pdo->prepare('INSERT INTO shipment_details (shipmentID, courier_name, amount_due) VALUES (?, ?, ?)')
            ->execute([$shipmentID, $courier, $final_shipping_fee]);

        $pdo->prepare('INSERT INTO in_ship (orderID, shippingAddressID, shipmentID) 
                       VALUES (?, ?, ?)')
            ->execute([$orderID, $shippingAddressID, $shipmentID]);
    }

    // 11. Redeem Voucher (Step 5f)
    if ($allocID) {
        $pdo->prepare('UPDATE voucher_allocation SET status = "Redeemed" WHERE codeID = ?')->execute([$allocID]);
    }

    // 12. Customer Notification (Step 5g)
    $notificationID = generateID('notification', 'notificationID', 'NOTIF');
    $notificationDesc = "Your order $refNumber has been placed! Item: {$product['name']} (x$quantity). Total Amount: ₱" . number_format($totalDue, 2);
    $pdo->prepare('INSERT INTO notification (notificationID, customerID, title, type, orderID, snapshot_status, description, is_read, date) VALUES (?, ?, "Order Confirmation", "Order", ?, "Pending", ?, 0, NOW())')
        ->execute([$notificationID, $customerID, $orderID, $notificationDesc]);

    // 13. Admin Changelog & Update (Step 5h)
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, is_read, description) VALUES (?, "ADM-0001", FALSE, ?)')
        ->execute([$logID, "New Direct Order: $refNumber by Customer $full_name"]);
    
    $updateID = generateID('update', 'updateID', 'UPD');
    $pdo->prepare('INSERT INTO `update` (updateID, adminID, logID, update_type, update_description) VALUES (?, "ADM-0001", ?, "Add", ?)')
        ->execute([$updateID, $logID, "Direct Order $refNumber recorded for product {$product['name']}."]);

    // 14b. Standardized Admin Notification (Step 5i)
    require_once __DIR__ . '/../../includes/admin_notif_helper.php';
    sendAdminNotification('Order', $orderID, 'New Order Received', "Direct Order $refNumber has been placed by $full_name. Item: {$product['name']}. Total: ₱" . number_format($totalDue, 2));

    $pdo->commit();
    json_success([
        'order_reference' => $refNumber,
        'order_id' => $orderID,
        'total_amount' => $totalDue,
        'payment_method' => $payment_method,
        'delivery_mode' => $order_mode
    ], 'Direct order confirmed and synchronized.');

} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error($e->getMessage(), 500);
}
