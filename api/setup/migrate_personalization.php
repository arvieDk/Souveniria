<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../../includes/db.php';

/**
 * Robust Migration Script for Souveniria Personalization
 * Ensures all necessary columns exist for the streamlined Font/Color system.
 */

function addColumnIfMissing($pdo, $table, $column, $definition) {
    try {
        $stmt = $pdo->query("DESCRIBE `$table` ");
        $exists = false;
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            if (strtolower($row['Field']) === strtolower($column)) {
                $exists = true;
                break;
            }
        }
        if (!$exists) {
            $pdo->exec("ALTER TABLE `$table` ADD COLUMN `$column` $definition");
            return "Added $column to $table";
        }
        return "$column already exists in $table";
    } catch (Exception $e) {
        return "Error updating $table: " . $e->getMessage();
    }
}

try {
    $results = [];

    // 1. Table: customize (The master table for personalization metadata)
    $results[] = addColumnIfMissing($pdo, 'customize', 'text_color', "VARCHAR(50) DEFAULT NULL");
    
    // 2. Table: direct (For 'Buy Now' transactions)
    $results[] = addColumnIfMissing($pdo, 'direct', 'variantID', "INT DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'direct', 'customizeID', "INT DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'direct', 'custom_text', "TEXT DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'direct', 'custom_font', "VARCHAR(100) DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'direct', 'custom_color', "VARCHAR(50) DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'direct', 'price_at_purchase', "DECIMAL(10,2) DEFAULT NULL");

    // 3. Table: item_list (For Cart-based checkouts)
    $results[] = addColumnIfMissing($pdo, 'item_list', 'variantID', "INT DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'item_list', 'customizeID', "INT DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'item_list', 'custom_text', "TEXT DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'item_list', 'custom_font', "VARCHAR(100) DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'item_list', 'custom_color', "VARCHAR(50) DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'item_list', 'price_at_purchase', "DECIMAL(10,2) DEFAULT NULL");

    // 4. Table: cart_items (Ensuring cart persistence)
    $results[] = addColumnIfMissing($pdo, 'cart_items', 'custom_font', "VARCHAR(100) DEFAULT NULL");
    $results[] = addColumnIfMissing($pdo, 'cart_items', 'custom_color', "VARCHAR(50) DEFAULT NULL");

    echo json_encode([
        'success' => true, 
        'message' => 'Database integrity check complete',
        'details' => $results
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Migration failed: ' . $e->getMessage()]);
}
