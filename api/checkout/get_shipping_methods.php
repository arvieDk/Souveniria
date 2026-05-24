<?php
/**
 * SOUVENIRIA — SHIPPING METHODS API
 * Returns available shipping methods with fees.
 */
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../../includes/response.php';

json_success([
    'methods' => [
        [
            'id'          => 'JRS',
            'name'        => 'JRS Express',
            'fee'         => 120,
            'description' => 'Available: Legazpi · Estimated 2–5 business days'
        ],
        [
            'id'          => 'GRAB',
            'name'        => 'Grab Express',
            'fee'         => 150,
            'description' => 'Same-day delivery · Within Legazpi City only'
        ],
        [
            'id'          => 'PICKUP',
            'name'        => 'Store Pickup',
            'fee'         => 0,
            'description' => 'Pick up at Ayala Malls Legazpi · FREE'
        ]
    ]
]);
