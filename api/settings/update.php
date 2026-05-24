<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_admin();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);
$input = json_decode(file_get_contents('php://input'), true);
$section = $input['section'] ?? '';

try {
    switch ($section) {
        case 'store':
            $stmt = $pdo->query('SELECT settingID FROM store_settings LIMIT 1');
            $row = $stmt->fetch();
            if ($row) {
                $settingID = $row['settingID'];
                $pdo->prepare('UPDATE store_settings SET store_name=?, store_tagline=?, store_description=?, contact_email=?, contact_phone=? WHERE settingID=?')
                    ->execute([$input['store_name'], $input['store_tagline'], $input['store_description'], $input['contact_email'], $input['contact_phone'], $settingID]);
            } else {
                $settingID = generateID('store_settings', 'settingID', 'SET');
                if (empty($settingID)) $settingID = 'SET-0001';
                $pdo->prepare('INSERT INTO store_settings (settingID, store_name, store_tagline, store_description, contact_email, contact_phone) VALUES (?, ?, ?, ?, ?, ?)')
                    ->execute([$settingID, $input['store_name'], $input['store_tagline'], $input['store_description'], $input['contact_email'], $input['contact_phone']]);
            }
            break;
        case 'payment':
            foreach ($input['methods'] as $m) {
                $pdo->prepare('UPDATE payment_settings SET is_enabled=? WHERE paymentSettingID=?')->execute([$m['is_enabled'] ? 1 : 0, $m['paymentSettingID']]);
            }
            break;
        case 'notifications':
            $pdo->prepare('UPDATE notification_settings SET notify_new_order=?, notify_customer_inquiry=?, notify_low_stock=?, notify_review_received=?, low_stock_threshold=? WHERE notificationSettingID=1')
                ->execute([$input['notify_new_order']?1:0, $input['notify_customer_inquiry']?1:0, $input['notify_low_stock']?1:0, $input['notify_review_received']?1:0, intval($input['low_stock_threshold'])]);
            break;
        case 'add_admin':
            $email = trim($input['email'] ?? '');
            $name = trim($input['name'] ?? '');
            $password = $input['password'] ?? '';
            $contact = trim($input['contact_number'] ?? '');
            
            // Address details
            $region = trim($input['region'] ?? '');
            $province = trim($input['province'] ?? '');
            $city = trim($input['city_municipality'] ?? '');
            $barangay = trim($input['barangay'] ?? '');

            if (empty($email) || empty($name) || empty($password) || empty($region) || empty($province) || empty($city)) {
                json_error('All fields are required, including address details');
            }
            
            // Validate email uniqueness
            $stmt = $pdo->prepare('SELECT adminID FROM admin WHERE email = ?');
            $stmt->execute([$email]);
            if ($stmt->fetch()) {
                json_error('Email address is already in use by another admin');
            }

            $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);
            
            // Generate IDs
            $addressNewID = generateID('address', 'addressID', 'ADDR');
            $adminNewID = generateID('admin', 'adminID', 'ADM');

            // Save both securely in a transaction
            $pdo->beginTransaction();
            try {
                // 1. Insert address
                $pdo->prepare('INSERT INTO address (addressID, region, province, city_municipality, barangay) VALUES (?, ?, ?, ?, ?)')
                    ->execute([$addressNewID, $region, $province, $city, $barangay]);

                // 2. Insert admin
                $pdo->prepare('INSERT INTO admin (adminID, email, password, name, contact_number, addressID) VALUES (?,?,?,?,?,?)')
                    ->execute([$adminNewID, $email, $hash, $name, $contact, $addressNewID]);

                $pdo->commit();
            } catch (PDOException $ex) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $ex; // Caught by outer catch block
            }
            break;
        default:
            json_error('Unknown section');
    }
    $adminID = $_SESSION['user_id'];
    $logID = generateID('changelogs', 'logID', 'LOG');
    $pdo->prepare('INSERT INTO changelogs (logID, adminID, description) VALUES (?, ?, ?)')
        ->execute([$logID, $adminID, "Settings updated: $section"]);
    json_success(null, 'Settings updated');
} catch (PDOException $e) { json_error('Failed: ' . $e->getMessage(), 500); }
