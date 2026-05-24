<?php
/**
 * SOUVENIRIA — GCASH PROOF OF PAYMENT UPLOAD API
 * Accepts a multipart upload form and saves the image.
 * Updates onlinepayment with reference number + proof image.
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/auth_guard.php';
require_customer();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Method not allowed', 405);

$paymentID       = trim($_POST['paymentID'] ?? '');
$gcashRef        = trim($_POST['gcash_reference_number'] ?? '');

if (empty($paymentID))  json_error('Payment ID required');
if (empty($gcashRef))   json_error('GCash reference number required');

// Validate file
if (empty($_FILES['proof_image']) || $_FILES['proof_image']['error'] !== UPLOAD_ERR_OK) {
    json_error('Proof of payment screenshot required');
}

$allowed = ['image/jpeg','image/png','image/jpg','image/gif','image/webp'];
$ftype   = mime_content_type($_FILES['proof_image']['tmp_name']);
if (!in_array($ftype, $allowed)) json_error('Only image files are accepted (JPG, PNG, GIF, WEBP)');

// Max 5MB
if ($_FILES['proof_image']['size'] > 5 * 1024 * 1024) json_error('Image must be under 5MB');

$ext       = pathinfo($_FILES['proof_image']['name'], PATHINFO_EXTENSION);
$filename  = 'gcash_' . $paymentID . '_' . time() . '.' . strtolower($ext);
$uploadDir = __DIR__ . '/../../uploads/gcash/';
if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
$dest = $uploadDir . $filename;

if (!move_uploaded_file($_FILES['proof_image']['tmp_name'], $dest)) {
    json_error('Failed to save image. Please try again.');
}

try {
    $stmt = $pdo->prepare(
        'UPDATE onlinepayment SET gcash_reference_number = ?, proof_image = ?, wallet_status = ?, is_successful = 1
         WHERE paymentID = ?'
    );
    $stmt->execute([$gcashRef, 'uploads/gcash/' . $filename, 'For Verification', $paymentID]);

    json_success(['filename' => $filename], 'GCash proof uploaded successfully.');
} catch (PDOException $e) {
    json_error('Database error: could not save proof', 500);
}
