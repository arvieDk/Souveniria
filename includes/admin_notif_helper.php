<?php
/**
 * SOUVENIRIA — ADMIN NOTIFICATION HELPER
 */
function sendAdminNotification($type, $sourceID, $title, $description) {
    global $pdo;
    try {
        $notifID = generateID('admin_notifications', 'notifID', 'ADNTF');
        $stmt = $pdo->prepare("INSERT INTO admin_notifications (notifID, type, sourceID, title, description) VALUES (?, ?, ?, ?, ?)");
        return $stmt->execute([$notifID, $type, $sourceID, $title, $description]);
    } catch (PDOException $e) {
        error_log("Admin Notif Error: " . $e->getMessage());
        echo "PDO ERROR: " . $e->getMessage();
        return false;
    }
}
