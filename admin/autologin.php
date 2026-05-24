<?php
require_once '../config/connection.php';
session_start();
$_SESSION['admin_id'] = 1;
$_SESSION['admin_name'] = 'Jamie S. Bondad';
$_SESSION['admin_email'] = 'admin@souveniria.com';
header('Location: index.php');
exit;
?>
