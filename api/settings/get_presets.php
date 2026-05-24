<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/db.php';
require_once __DIR__ . '/../../includes/response.php';

try {
    $stmt = $pdo->query("SELECT category, value FROM customization_presets ORDER BY category, presetID");
    $presets = [];
    while ($row = $stmt->fetch()) {
        $cat = $row['category'];
        if ($cat === 'sizes' || $cat === 'designs') continue;
        $presets[$cat][] = $row['value'];
    }
    json_success(['presets' => $presets]);
} catch (PDOException $e) {
    json_error($e->getMessage(), 500);
}
