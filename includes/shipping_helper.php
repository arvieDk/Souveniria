<?php
/**
 * SOUVENIRIA — FLAT RATE SHIPPING UTILITY
 * Strictly uses base_fee from database.
 * FREE SHIPPING DISABLED as requested.
 */

/**
 * Returns the base fee for a given method.
 */
function calculateShippingFee($mode, $totalWeightGrams, $province, $subtotal, $freeThreshold = null, $baseFee = null) {
    // Return base fee as is. Ignore all thresholds and heuristics.
    return round(floatval($baseFee ?? 0), 2);
}

/**
 * Stub functions for backward compatibility.
 */
function getShippingZone($province) { return 'STANDARD'; }
function calculateItemWeight($categoryID, $price) { return 0; }
