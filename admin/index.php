<?php
session_start();
$isAdmin = !empty($_SESSION['role']) && $_SESSION['role'] === 'admin';
$adminName = $_SESSION['name'] ?? '';
$csrf = $_SESSION['csrf_token'] ?? bin2hex(random_bytes(32));
$_SESSION['csrf_token'] = $csrf;

$protocol = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http');
$host = $_SERVER['HTTP_HOST'];
// Admin is in /admin/ subdirectory, project root is one level up
$base_url = $protocol . '://' . $host . rtrim(dirname(dirname($currentPath = $_SERVER['SCRIPT_NAME'])), '/\\');
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="csrf-token" content="<?= $csrf ?>">
<title>Souveniria Admin Panel</title>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Cormorant+Garamond:ital,wght@1,300;1,400&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"></script>
<link rel="stylesheet" href="<?= $base_url ?>/assets/css/admin_css.css?v=<?= time() ?>">
</head>
<body>

<!-- TOAST -->
<div class="toast" id="toast"></div>

<!-- MODAL OVERLAY -->
<div class="modal-overlay" id="modal-overlay" onclick="closeModal()"></div>

<!-- CONFIRM MODAL -->
<div class="site-modal" id="modal-confirm">
  <div class="modal-header"><h3 id="modal-title">Confirm Action</h3><button onclick="closeModal(true)">&#10005;</button></div>
  <div class="modal-body">
    <div class="modal-msg" id="modal-msg">Are you sure?</div>
    <div class="modal-btns">
      <button class="btn-primary" style="flex:1;" id="modal-yes-btn">Yes, Proceed</button>
      <button class="btn-outline" style="flex:1;" onclick="closeModal(true)">Cancel</button>
    </div>
  </div>
</div>

<?php if (!$isAdmin): ?>
<!-- ADMIN LOGIN FORM -->
<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--cream);">
  <div style="width:100%;max-width:400px;padding:40px;">
    <div style="text-align:center;margin-bottom:32px;">
      <div class="logo" style="display:inline-block;font-size:36px;">Souveniria<span>Admin Panel</span></div>
    </div>
    <form id="admin-login-form" onsubmit="handleAdminLogin(event)">
      <div class="form-group"><label>Email</label><input type="email" id="admin-email" required placeholder="admin@souveniria.ph" value="admin@souveniria.ph"></div>
      <div class="form-group">
        <label>Password</label>
        <div style="position:relative;">
          <input type="password" id="admin-password" required placeholder="Enter admin password" style="padding-right:40px;">
          <svg class="eye-blink" onclick="const input=document.getElementById('admin-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:18px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
        </div>
      </div>
      <button type="submit" class="btn-primary" style="width:100%;padding:12px;">Sign In to Admin</button>
    </form>
    <div id="admin-login-error" style="color:var(--accent);font-size:12px;margin-top:12px;text-align:center;"></div>
  </div>
</div>
<script>
async function handleAdminLogin(e) {
  e.preventDefault();
  const email = document.getElementById('admin-email').value;
  const password = document.getElementById('admin-password').value;
  try {
    const res = await fetch('<?= $base_url ?>/api/auth/login.php', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email, password, role_hint:'admin'})
    });
    const data = await res.json();
    if (data.success) {
      location.reload();
    } else {
      document.getElementById('admin-login-error').textContent = data.message;
    }
  } catch (err) {
    document.getElementById('admin-login-error').textContent = 'Connection error';
  }
}
</script>
<?php else: ?>
<!-- ── APP WORKSPACE GRID ── -->
<div class="app-layout">
  
  <!-- LEFT SIDEBAR NAVIGATION -->
  <aside class="sidebar">
    <div class="sidebar-brand">
      <a href="#" class="logo" onclick="go('dashboard');return false;">
        Souveniria
        <span>Every Souvenir Carries a Story</span>
      </a>
    </div>
    
    <nav class="sidebar-nav">
      <ul class="nav-main">
        <li>
          <a href="#" onclick="go('dashboard');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>
            Dashboard
          </a>
        </li>
        <li>
          <a href="#" onclick="go('orders');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            Orders
          </a>
        </li>
        <li>
          <a href="#" onclick="go('products');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            Products
          </a>
        </li>
        <li>
          <a href="#" onclick="go('customers');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Customers
          </a>
        </li>
        <li>
          <a href="#" onclick="go('vouchers');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
            Vouchers
          </a>
        </li>
        <li>
          <a href="#" onclick="go('inquiries');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            Inquiries
          </a>
        </li>
        <li>
          <a href="#" onclick="go('banners');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            Banners
          </a>
        </li>
        <li>
          <a href="#" onclick="go('changelogs');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            Changelogs <span id="changelog-badge-counter" style="display:none; background:var(--accent); color:#fff; font-size:10px; font-weight:700; padding:2px 6px; border-radius:10px; margin-left:4px; vertical-align:middle; line-height:1;">0</span>
          </a>
        </li>
        <li>
          <a href="#" onclick="go('reports');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="2" y2="18"/></svg>
            Reports
          </a>
        </li>
        <li>
          <a href="#" onclick="go('reviews');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            Reviews
          </a>
        </li>
        <li>
          <a href="#" onclick="go('settings');return false;">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            Settings
          </a>
        </li>
      </ul>
    </nav>
    
    <div class="sidebar-footer">
      <a href="#" onclick="openAdminModal('modal-support');return false;" class="footer-action">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        Support
      </a>
      <a href="#" onclick="adminLogout();return false;" class="footer-action danger">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        Logout
      </a>
    </div>
  </aside>
  
  <!-- RIGHT CONTENT WORKSPACE -->
  <div class="main-content">
    
    <!-- HEADER ROW -->
    <header class="main-header">
      <div class="main-header-left">
        <span class="admin-badge">ADMIN</span>
      </div>
      
      <div class="main-header-right">
        <!-- Sleek Search Input -->
        <div class="global-search-container">
          <input type="text" placeholder="Search orders, products..." class="global-search-input" onkeydown="handleGlobalSearch(event)">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </div>
        
        <!-- Notification Panel Bell -->
        <div class="notif-wrap" id="notifWrap">
          <div class="notif-bell" onclick="toggleNotifPanel()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:20px;height:20px;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <div class="notif-dot" id="notif-dot" style="display:none;"></div>
          </div>
          <div class="notif-panel" id="notifPanel">
            <div class="notif-panel-hdr">
              <h3>Notifications <span id="notif-count-badge" style="font-size:11px; background:var(--accent); color:white; padding:1px 6px; border-radius:10px; margin-left:5px; vertical-align:middle; display:none;">0</span></h3>
              <button onclick="toggleNotifPanel()" style="background:none;border:none;cursor:pointer;color:var(--text-light);font-size:14px;">&#10005;</button>
            </div>
            <div id="notif-items-container" style="max-height:300px;overflow-y:auto;">
              <div class="nothing-follows">Loading...</div>
            </div>
          </div>
        </div>

        <!-- Unified Profile Avatar -->
        <div class="notif-wrap" id="profileWrap">
          <div class="profile-avatar-trigger" onclick="toggleProfileMenu()" title="Admin Profile">
            <div class="avatar-circle" id="header-profile-trigger-avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px;color:#a8934a;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </div>
          </div>
          <div class="notif-panel" id="profilePanel" style="width:220px;">
            <div class="notif-panel-hdr" onclick="go('profile');toggleProfileMenu();" style="flex-direction:column;align-items:flex-start;gap:4px;padding:14px 16px;cursor:pointer;transition:background 0.2s;" onmouseover="this.style.background='var(--warm)'" onmouseout="this.style.background='none'">
              <div style="display:flex;align-items:center;gap:10px;width:100%;">
                <div id="header-profile-avatar-container" style="width:36px;height:36px;background:var(--sand);border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:18px;height:18px;color:var(--olive);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </div>
                <div>
                  <div style="font-size:12.5px;font-weight:600;color:var(--text-dark);"><?= htmlspecialchars($adminName) ?></div>
                  <div style="font-size:10px;color:var(--text-light);">Administrator</div>
                </div>
              </div>
            </div>
            <div class="notif-item" onclick="go('profile');toggleProfileMenu();" style="gap:10px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px;color:var(--olive);flex-shrink:0;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <span style="font-size:12.5px;color:var(--text-dark);">My Profile</span>
            </div>
            <div class="notif-item" onclick="go('settings');toggleProfileMenu();" style="gap:10px;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px;color:var(--olive);flex-shrink:0;"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
              <span style="font-size:12.5px;color:var(--text-dark);">Settings</span>
            </div>
            <div class="notif-item" onclick="adminLogout()" style="gap:10px;border-top:1px solid var(--border);">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px;color:var(--accent);flex-shrink:0;"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              <span style="font-size:12.5px;color:var(--accent);">Logout</span>
            </div>
          </div>
        </div>
      </div>
    </header>
    
    <!-- PAGE BODIES -->
    <div class="content-body">
      <div class="page active" id="p-dashboard"><div id="dashboard-content"></div></div>
      <div class="page" id="p-notifications">
        <div class="page-header">
          <h1>Notifications</h1>
        </div>
        
        <div class="notif-controls-wrap">
          <div class="notif-tabs">
            <button class="notif-tab active" onclick="setNotifStatus('', this)">All</button>
            <button class="notif-tab" onclick="setNotifStatus('unread', this)">Unread</button>
            <button class="notif-tab" onclick="setNotifStatus('read', this)">Read</button>
          </div>
          
          <div class="notif-search-box">
            <input type="text" id="notif-search" placeholder="Search by title or description..." oninput="debounceNotifSearch()">
            <select id="admin-notif-type" class="filter-select-minimal" onchange="loadAdminNotificationsFull()">
              <option value="">All Categories</option>
              <option value="Order">Orders</option>
              <option value="Request">Requests</option>
              <option value="Inquiry">Inquiries</option>
              <option value="Review">Reviews</option>
            </select>
          </div>

          <div style="display:flex; align-items:center; gap:12px; border-left:1px solid var(--border); padding-left:20px;">
            <label class="switch-wrap" title="Enable Bulk Actions">
              <input type="checkbox" id="bulk-action-toggle" onchange="toggleBulkActionBtn()">
              <span class="switch-slider"></span>
            </label>
            <button id="mark-all-read-btn" class="btn-primary" onclick="markNotifRead('')" disabled style="opacity:0.5; cursor:not-allowed;">Mark All as Read</button>
          </div>
        </div>

        <input type="hidden" id="admin-notif-status" value="">

        <div id="notifications-content"></div>
      </div>
      
      <div class="page" id="p-orders"><div class="page-header"><h1>Order Management</h1></div><div id="orders-content"></div></div>
      
      <div class="page" id="p-products">
        <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;">
          <h1>Product Management</h1>
          <button class="btn-primary" onclick="showAddProductForm()">+ Add Product</button>
        </div>
        
        <!-- Product Filters -->
        <div style="display:flex; gap:12px; margin-bottom:20px; flex-wrap:wrap; background:var(--white); padding:16px; border:1px solid var(--border);">
          <div style="flex:1; min-width:200px;">
            <input type="text" id="admin-product-search" class="order-search" placeholder="Search product name..." oninput="loadAdminProducts()">
          </div>
          <select id="admin-product-category" class="filter-select" onchange="loadAdminProducts()">
            <option value="">All Categories</option>
            <option value="CAT-0001">Clothes</option>
            <option value="CAT-0002">Bags</option>
            <option value="CAT-0003">Hats</option>
            <option value="CAT-0004">Mugs</option>
            <option value="CAT-0005">Keychains</option>
          </select>
          <select id="admin-product-stock" class="filter-select" onchange="loadAdminProducts()">
            <option value="">All Stock Status</option>
            <option value="instock">In Stock (>10)</option>
            <option value="lowstock">Low Stock (1-10)</option>
            <option value="outofstock">Out of Stock (0)</option>
          </select>
          <select id="admin-product-visibility" class="filter-select" onchange="loadAdminProducts()">
            <option value="">All Visibility</option>
            <option value="visible">Visible Only</option>
            <option value="hidden">Hidden Only</option>
            <option value="deleted">Deleted Only</option>
          </select>
          <button class="btn-outline" onclick="resetProductFilters()">Reset</button>
        </div>

        <div id="admin-products-content"></div>
      </div>
      
      <div class="page" id="p-customers"><div class="page-header"><h1>Customer Management</h1></div><div id="customers-content"></div></div>
      <div class="page" id="p-vouchers"><div class="page-header" style="display:flex;justify-content:space-between;align-items:center;"><h1>Voucher Management</h1><button class="btn-primary" onclick="showAddVoucherForm()">+ Add Voucher</button></div><div id="vouchers-content"></div></div>
      <div class="page" id="p-inquiries"><div class="page-header"><h1>Customer Inquiries</h1></div><div id="inquiries-content"></div></div>
      <div class="page" id="p-banners"><div class="page-header" style="display:flex;justify-content:space-between;align-items:center;"><h1>Banner Management</h1><button class="btn-primary" onclick="showAddBannerForm()">+ Add Banner</button></div><div id="banners-content"></div></div>
      <div class="page" id="p-changelogs"><div class="page-header"><h1>Changelogs</h1></div><div id="changelogs-content"></div></div>
      <div class="page" id="p-reports"><div class="page-header"><h1>Reports &amp; Analytics</h1></div><div id="reports-content"></div></div>
      <div class="page" id="p-settings"><div class="page-header"><h1>Settings</h1></div><div id="settings-content"></div></div>
      <div class="page" id="p-profile"><div class="page-header"><h1>Admin Profile</h1></div><div id="profile-content"></div></div>
      <div class="page" id="p-reviews"><div class="page-header"><h1>Product Reviews</h1></div><div id="reviews-content"></div></div>
    </div><!-- Close .content-body -->
    
  </div><!-- Close .main-content -->
</div><!-- Close .app-layout -->

<!-- Add/Edit Product Modal -->
<div class="site-modal" id="modal-product" style="max-width:600px;">
  <div class="modal-header"><h3 id="product-modal-title">Add Product</h3><button onclick="closeModal()">&#10005;</button></div>
  <div class="modal-body" id="product-modal-body"></div>
</div>

<!-- Add Voucher Modal -->
<div class="site-modal" id="modal-voucher" style="max-width:500px;">
  <div class="modal-header"><h3>Add Voucher</h3><button onclick="closeModal()">&#10005;</button></div>
  <div class="modal-body" id="voucher-modal-body"></div>
</div>

<!-- Order Detail Modal -->
<div class="site-modal" id="modal-order-detail" style="max-width:900px;">
  <div class="modal-header"><h3>Order Details</h3><button onclick="closeModal()">&#10005;</button></div>
  <div class="modal-body" id="order-detail-body"></div>
</div>

<!-- Inquiry Response Modal -->
<div class="site-modal" id="modal-inquiry" style="max-width:500px;">
  <div class="modal-header"><h3>Respond to Inquiry</h3><button onclick="closeModal()">&#10005;</button></div>
  <div class="modal-body" id="inquiry-modal-body"></div>
</div>

<!-- Support Modal -->
<div class="site-modal" id="modal-support" style="max-width:400px;">
  <div class="modal-header"><h3>Souveniria Support</h3><button onclick="closeModal()">&#10005;</button></div>
  <div class="modal-body" style="padding:24px;text-align:center;">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:48px;height:48px;color:var(--olive);margin-bottom:16px;margin-left:auto;margin-right:auto;display:block;"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
    <h4 style="font-family:'Georgia',serif;font-size:18px;color:var(--dark-olive);margin-bottom:8px;">Need Assistance?</h4>
    <p style="font-size:13px;color:var(--text-mid);line-height:1.6;margin-bottom:16px;">Our administrator support team is here to help you manage the artisan database.</p>
    <div style="background:var(--white);border:1px solid var(--border);padding:14px;border-radius:8px;text-align:left;font-size:12.5px;margin-bottom:20px;">
      <div style="margin-bottom:8px;display:flex;justify-content:space-between;"><strong>Email Support:</strong> <span style="color:var(--dark-olive);font-weight:600;">support@souveniria.ph</span></div>
      <div style="display:flex;justify-content:space-between;"><strong>Admin Hotline:</strong> <span style="color:var(--dark-olive);font-weight:600;">+63 (2) 8888-8888</span></div>
    </div>
    <button class="btn-primary" onclick="closeModal()" style="width:100%;padding:12px;">Close</button>
  </div>
</div>

<script>
window.ADMIN = {
  name: "<?= addslashes($adminName) ?>",
  csrfToken: "<?= $csrf ?>",
  baseUrl: "<?= $base_url ?>"
};
</script>
<script src="<?= $base_url ?>/assets/js/admin_js.js?v=<?= time() ?>"></script>
<?php endif; ?>
<!-- Background Courier Cron Trigger -->
<script>
  window.addEventListener('load', function() {
    fetch('<?php echo BASE_URL; ?>/api/orders/courier_cron.php').catch(e => console.error(e));
  });
</script>
</body>
</html>
