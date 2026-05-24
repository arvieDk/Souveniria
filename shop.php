<?php
require_once __DIR__ . '/includes/auth_guard.php';
$isLoggedIn = !empty($_SESSION['role']) && $_SESSION['role'] === 'customer';
$userName = $_SESSION['name'] ?? '';
$csrf = $_SESSION['csrf_token'] ?? bin2hex(random_bytes(32));
$_SESSION['csrf_token'] = $csrf;

$protocol = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http');
$host = $_SERVER['HTTP_HOST'];
// Root-level base URL detection
$base_url = $protocol . '://' . $host . rtrim(str_replace(basename($_SERVER['SCRIPT_NAME']), '', $_SERVER['SCRIPT_NAME']), '/\\');

require_once __DIR__ . '/includes/db.php';

// Fetch active banners for homepage (Step 2: Banners)
$hero_banners = [];
$mid_banner = null;
$footer_banner = null;

try {
    $stmt = $pdo->prepare("SELECT * FROM banner WHERE is_active = TRUE ORDER BY display_order ASC");
    $stmt->execute();
    $all_banners = $stmt->fetchAll();
    
    foreach ($all_banners as $b) {
        if ($b['display_location'] === 'home_hero') $hero_banners[] = $b;
        if ($b['display_location'] === 'home_mid') $mid_banner = $b;
        if ($b['display_location'] === 'home_footer') $footer_banner = $b;
    }
} catch (Exception $e) {}
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="csrf-token" content="<?= $csrf ?>">
<title>Souveniria – Every Souvenir Carries a Story</title>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Cormorant+Garamond:ital,wght@1,300;1,400&family=Great+Vibes&family=Playfair+Display:wght@400;700&family=UnifrakturMaguntia&family=Montserrat:wght@300;400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="<?= $base_url ?>/assets/css/customer_styles.css?v=<?= time() ?>">
</head>
<body>

<!-- TOAST -->
<div id="toast" style="display:none;position:fixed;top:24px;left:50%;transform:translateX(-50%);background:var(--dark-olive);color:var(--cream);padding:12px 28px;font-size:13px;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.2);letter-spacing:.3px;transition:opacity .3s;"></div>

<!-- OVERLAY (modal backdrop) -->
<div id="modal-overlay" onclick="closeAllModals()" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:500;"></div>

<!-- TOP BAR -->
<div class="top-bar">
  <div class="top-bar-inner">
    <span>Support local artisans of Bicol &mdash; <a href="#" onclick="navigate('advocacy');return false;">About our mission</a></span>
    <div class="top-bar-right">
      <?php if ($isLoggedIn): ?>
        <a href="#" onclick="navigate('account');return false;"><?= htmlspecialchars($userName) ?></a>
      <?php else: ?>
        <a href="#" onclick="navigate('login');return false;">Sign In</a>
      <?php endif; ?>
      <a href="#" onclick="navigate('advocacy');return false;">Advocacy</a>
      <a href="#" onclick="navigate('store-locator');return false;">Store Locator</a>
      <a href="#" onclick="navigate('contact');return false;">Contact Us</a>
      <div class="social-icons">
        <svg viewBox="0 0 24 24" class="social-icon"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
        <svg viewBox="0 0 24 24" class="social-icon"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
      </div>
    </div>
  </div>
</div>

<!-- HEADER -->
<header>
  <div class="header-inner">
    <div class="header-top">
      <div style="cursor:pointer;color:var(--text-mid);" onclick="toggleSearchBar()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
      </div>
      <a href="#" class="logo" onclick="navigate('home');return false;">Souveniria<span>Every Souvenir Carries a Story</span></a>
      <div class="header-icons">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" onclick="navigate('<?= $isLoggedIn ? 'account' : 'login' ?>')" title="Account" style="cursor:pointer;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <div class="cart-badge" id="cart-badge-parent" onclick="navigate('cart')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
        </div>
        <div class="cart-badge" id="notif-badge-parent" onclick="navigate('notifications')" title="Notifications" style="cursor:pointer;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        </div>
      </div>
    </div>
    <div id="search-bar" style="display:none;padding:8px 0;border-top:1px solid var(--border);">
      <div style="display:flex;gap:0;max-width:600px;margin:0 auto;">
        <input id="search-input" placeholder="Search Souveniria products..." style="flex:1;border:1px solid var(--border);background:var(--white);padding:9px 14px;font-size:13px;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;outline:none;color:var(--text-dark);" onkeydown="if(event.key==='Enter'){doSearch();}">
        <button onclick="doSearch()" style="background:var(--dark-olive);border:none;color:var(--cream);padding:9px 18px;cursor:pointer;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;font-size:12px;">Search</button>
      </div>
    </div>
    <nav>
      <ul class="nav-main">
        <li><a href="#" onclick="navigate('home');return false;">Home</a></li>
        <li><a href="#" onclick="navigate('whats-new');return false;">What's New</a></li>
        <li><a href="#" onclick="navigate('customize');return false;">Customize</a></li>
        <li><a href="#" onclick="navigate('cat-clothes');return false;">Clothes</a></li>
        <li><a href="#" onclick="navigate('cat-bags');return false;">Bags</a></li>
        <li><a href="#" onclick="navigate('cat-hats');return false;">Hats</a></li>
        <li><a href="#" onclick="navigate('cat-mugs');return false;">Mugs &amp; Flask</a></li>
        <li><a href="#" onclick="navigate('cat-keychains');return false;">Keychains</a></li>
      </ul>
      <ul class="nav-sub">
        <li><a href="#" class="sale" onclick="navigate('sale');return false;">Sale</a></li>
        <li><a href="#" onclick="navigate('hot');return false;">Hot Products</a></li>
        <li><a href="#" onclick="navigate('wishlist');return false;">Wish List</a></li>
      </ul>
    </nav>
  </div>
</header>

<!-- ====== PAGE SHELLS ====== -->

<!-- HOME -->
<div class="page active" id="page-home">
  <?php 
  $hero_bg = $base_url . '/assets/images/bicol_hero_banner.png';
  $hero_desc = 'Authentic handcrafted keepsakes from the heart of Albay';
  if(!empty($hero_banners)) {
      $hero_bg = $base_url . '/' . $hero_banners[0]['image_path'];
      $hero_desc = htmlspecialchars($hero_banners[0]['description']);
  }
  ?>
  <!-- Banner/Hero (Bicol Tourism Integration) -->
  <div class="hero" id="hero-banner" style="background: linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url('<?= $hero_bg ?>') center/cover no-repeat, #8b7d4e; min-height: 400px; display: flex; align-items: center; justify-content: center; cursor:pointer;" onclick="navigate('products')">
    <div class="hero-content" style="text-align: center; color: white;">
      <p style="font-size: 18px; margin-bottom: 120px; font-family: 'Cormorant Garamond', serif; font-style: italic;"><?= $hero_desc ?></p>
      <button class="hero-btn" onclick="navigate('products');event.stopPropagation();" style="background: #fdf5e6; color: #5a4f2f; border: none; padding: 14px 40px; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; cursor: pointer; transition: 0.3s transform;">Explore Collection</button>
    </div>
  </div>
  
  <div class="section-header"><h2>What&rsquo;s New</h2><p>Fresh arrivals from Bicolano artisans</p></div>
  <div class="product-grid" id="whats-new-grid"></div>
  <div class="view-more-wrap"><button class="btn-outline" onclick="navigate('products')">Browse All</button></div>
  
  <hr class="section-divider">
  
  <div class="section-header"><h2>Hot Products</h2><p>Our most viewed and purchased artisanal pieces</p></div>
  <div class="product-grid" id="hot-grid"></div>
  <div class="view-more-wrap"><button class="btn-outline" onclick="navigate('products')">View Best Sellers</button></div>
  
  <hr class="section-divider">
  
  <div class="section-header"><h2>Handcrafted Memorabilia</h2><p>Memories of the Bicol Region</p></div>
  <div class="product-grid" id="all-grid"></div>
  <div class="view-more-wrap"><button class="btn-outline" onclick="navigate('products')">Shop Entire Catalog</button></div>
  <div style="text-align:center;padding:32px 0 16px;">
    <div class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
    <div class="review-count">4.9 / 5 &mdash; Over 2,000 happy customers from across the Philippines</div>
    <div style="font-size:11px;color:var(--text-light);margin-top:6px;font-family:'Georgia','Times New Roman',serif;font-style:italic;">from Bicol to your doorstep</div>
  </div>
  <?php include 'partials/footer.php'; ?>
</div>

<!-- PRODUCTS LIST -->
<div class="page" id="page-products">
<main>
  <div class="page-header">
    <h1 id="products-page-title">All Products</h1>
    <p id="products-count-text" style="color:var(--text-light);font-size:12px;margin-top:4px;"></p>
  </div>
  <div class="filters-bar">
    <span class="filter-label" id="products-filter-label">All products</span>
    <select class="filter-select" id="products-sort" onchange="loadProducts()">
      <option value="newest">Sort by: Newest</option>
      <option value="price_asc">Price: Low to High</option>
      <option value="price_desc">Price: High to Low</option>
      <option value="name_asc">Name: A-Z</option>
      <option value="name_desc">Name: Z-A</option>
    </select>
  </div>
  <div class="product-grid-4" id="products-grid"><!-- JS renders --></div>
  <div class="pagination" id="products-pagination"></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- PRODUCT DETAIL -->
<div class="page" id="page-product-detail">
<main>
  <p id="product-breadcrumb" style="font-size:11.5px;color:var(--text-light);padding:12px 0;">
    <a href="#" onclick="navigate('home');return false;" style="color:var(--olive);text-decoration:none;">Home</a> /
    <a href="#" onclick="navigate('products');return false;" style="color:var(--olive);text-decoration:none;">Products</a> / <a href="#" id="bc-category" style="color:var(--olive);text-decoration:none;"></a> / <span id="bc-name"></span>
  </p>
  <div class="product-detail">
    <div class="product-images">
      <div class="product-thumbs" id="product-thumbs"><!-- JS renders --></div>
      <div class="product-main-img" id="product-main-img"></div>
    </div>
    <div class="product-detail-info" id="product-detail-info"><!-- JS renders --></div>
  </div>
  <div class="section-header" style="margin-top:32px;"><h2>You May Also Like</h2></div>
  <div class="product-grid" id="recommended-grid"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>



<!-- CART -->
<div class="page" id="page-cart">
<main>
  <div class="page-header"><h1>Cart</h1></div>
  <div id="cart-content"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- CHECKOUT -->
<div class="page" id="page-checkout" style="padding-top:0;">
  <div id="checkout-content" style="padding-top:40px;"><!-- JS renders --></div>
  <div style="height:60px;"></div>
</div>

<!-- LOGIN -->
<div class="page" id="page-login">
<main>
  <div style="max-width:400px;margin:40px auto;">
    <div class="section-header"><h2>Welcome Back</h2><p>Sign in to your account</p></div>
    <div id="login-alert" style="display:none; margin-bottom:16px;"></div>
    <form id="login-form" onsubmit="handleLogin(event)">
      <div class="form-group"><label>Email</label><input type="email" id="login-email" required></div>
      <div class="form-group">
        <label>Password</label>
        <div style="position:relative;">
          <input type="password" id="login-password" required style="padding-right:40px;">
          <svg class="eye-blink" onclick="const input=document.getElementById('login-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:18px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <div class="form-check"><input type="checkbox" id="remember-me"><label for="remember-me">Remember me</label></div>
        <a href="#" class="form-link" onclick="navigate('forgot-password');return false;">Forgot password?</a>
      </div>
      <button type="submit" class="btn-primary" style="width:100%;padding:12px;">Sign In</button>
    </form>
    <div style="text-align:center;margin-top:16px;"><span style="font-size:12px;color:var(--text-light);">Don't have an account?</span> <a href="#" class="form-link" onclick="navigate('register');return false;">Register</a></div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- REGISTER -->
<div class="page" id="page-register">
<main>
  <div style="max-width:480px;margin:40px auto;">
    <div class="section-header"><h2>Create Account</h2><p>Join the Souveniria family</p></div>
    <form id="register-form" onsubmit="handleRegister(event)">
      <div class="form-group"><label>Full Name <span style="color:var(--accent);">*</span></label><input type="text" id="reg-name" required></div>
      <div class="form-group"><label>Email <span style="color:var(--accent);">*</span></label><input type="email" id="reg-email" required></div>
      <div class="form-row">
        <div class="form-group">
          <label>Password <span style="color:var(--accent);">*</span></label>
          <div style="position:relative;">
            <input type="password" id="reg-password" required minlength="8" style="padding-right:40px;">
            <svg class="eye-blink" onclick="const input=document.getElementById('reg-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:18px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
        </div>
        <div class="form-group">
          <label>Confirm Password <span style="color:var(--accent);">*</span></label>
          <div style="position:relative;">
            <input type="password" id="reg-confirm" required style="padding-right:40px;">
            <svg class="eye-blink" onclick="const input=document.getElementById('reg-confirm'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:18px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
        </div>
      </div>
      <div class="form-group"><label>Contact Number <span style="color:var(--accent);">*</span></label><input type="text" id="reg-contact" placeholder="09171234567" required></div>
      <div class="form-group"><label>Region <span style="color:var(--accent);">*</span></label><select id="reg-region" class="reg-select" required></select></div>
      <div class="form-row">
        <div class="form-group"><label>Province <span style="color:var(--accent);">*</span></label><select id="reg-province" class="reg-select" required></select></div>
        <div class="form-group"><label>City / Municipality <span style="color:var(--accent);">*</span></label><select id="reg-city" class="reg-select" required></select></div>
      </div>
      <div class="form-group"><label>Barangay</label><select id="reg-barangay" class="reg-select"></select></div>
      <div class="form-check"><input type="checkbox" id="reg-terms" required><label for="reg-terms">I agree to the <a href="#" class="form-link" onclick="navigate('terms');return false;">Terms of Service</a> and <a href="#" class="form-link" onclick="navigate('privacy');return false;">Privacy Policy</a></label></div>
      <button type="submit" class="btn-primary" style="width:100%;padding:12px;">Create Account</button>
    </form>
    <div style="text-align:center;margin-top:16px;"><span style="font-size:12px;color:var(--text-light);">Already have an account?</span> <a href="#" class="form-link" onclick="navigate('login');return false;">Sign In</a></div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- ACCOUNT -->
<div class="page" id="page-account">
<main>
  <div class="page-header"><h1>My Account</h1></div>
  <div id="account-content"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- NOTIFICATIONS -->
<div class="page" id="page-notifications">
<main>
  <div class="page-header"><h1>Notifications</h1></div>
  <div id="notifications-content"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- WISHLIST -->
<div class="page" id="page-wishlist">
<main>
  <div class="page-header"><h1>Wish List</h1></div>
  <div id="wishlist-content"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- SALE -->
<div class="page" id="page-sale">
<main>
  <div class="page-header"><h1>Sale</h1><p style="color:var(--accent);font-size:12px;margin-top:4px;">Special discounts on selected items</p></div>
  <div class="product-grid-4" id="sale-grid"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- HOT PRODUCTS page -->
<div class="page" id="page-hot">
<main>
  <div class="page-header"><h1>Hot Products</h1><p>Our most viewed and purchased artisanal pieces</p></div>
  <div class="product-grid-4" id="hot-page-grid"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- WHAT'S NEW page -->
<div class="page" id="page-whats-new">
<main>
  <div class="page-header"><h1>What's New</h1><p style="color:var(--text-light);font-size:12px;margin-top:4px;">Latest arrivals from local artisans</p></div>
  <div class="product-grid-4" id="whatsnew-page-grid"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- CUSTOMIZE -->
<div class="page" id="page-customize">
<main>
  <div class="page-header"><h1>Customize</h1><p style="color:var(--text-light);font-size:12px;margin-top:4px;">Products you can make uniquely yours</p></div>
  <div class="product-grid-4" id="customize-grid"><!-- JS renders --></div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- CATEGORY PAGES -->
<div class="page" id="page-cat-clothes"><main><div class="page-header"><h1>Clothes</h1></div><div class="product-grid-4" id="cat-clothes-grid"></div></main><?php include 'partials/footer.php'; ?></div>
<div class="page" id="page-cat-bags"><main><div class="page-header"><h1>Bags</h1></div><div class="product-grid-4" id="cat-bags-grid"></div></main><?php include 'partials/footer.php'; ?></div>
<div class="page" id="page-cat-hats"><main><div class="page-header"><h1>Hats</h1></div><div class="product-grid-4" id="cat-hats-grid"></div></main><?php include 'partials/footer.php'; ?></div>
<div class="page" id="page-cat-mugs"><main><div class="page-header"><h1>Mugs &amp; Flasks</h1></div><div class="product-grid-4" id="cat-mugs-grid"></div></main><?php include 'partials/footer.php'; ?></div>
<div class="page" id="page-cat-keychains"><main><div class="page-header"><h1>Keychains</h1></div><div class="product-grid-4" id="cat-keychains-grid"></div></main><?php include 'partials/footer.php'; ?></div>

<!-- FORGOT PASSWORD -->
<div class="page" id="page-forgot-password">
<main>
  <div style="max-width:400px;margin:40px auto;">
    <div class="section-header"><h2>Reset Your Password</h2><p id="forgot-step-text">Verify your email address to continue</p></div>
    
    <!-- Step 1: Email Validation -->
    <div id="forgot-step-1" class="forgot-step">
      <div class="form-group"><label>Email Address</label><input type="email" id="forgot-email" placeholder="Enter your registered email" required></div>
      <button type="button" class="btn-primary" onclick="validateResetEmail()" style="width:100%;padding:14px;font-weight:700;letter-spacing:1px;margin-top:10px;">Verify Email</button>
    </div>

    <!-- Step 2: Password Reset (Hidden) -->
    <div id="forgot-step-2" class="forgot-step" style="display:none;">
      <div style="background:rgba(90,79,47,0.05); padding:12px; border-radius:8px; margin-bottom:20px; font-size:12px; color:var(--dark-olive); border:1px solid rgba(90,79,47,0.1);">
        Email Verified: <strong id="display-reset-email"></strong>
      </div>
      <div class="form-group">
        <label>New Password</label>
        <div style="position:relative;">
          <input type="password" id="forgot-password" placeholder="Min. 6 characters" required style="padding-right:40px;">
          <svg class="eye-blink" onclick="togglePasswordSVG('forgot-password', this)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:18px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
        </div>
      </div>
      <div class="form-group">
        <label>Confirm New Password</label>
        <div style="position:relative;">
          <input type="password" id="forgot-confirm" placeholder="Repeat new password" required style="padding-right:40px;">
          <svg class="eye-blink" onclick="togglePasswordSVG('forgot-confirm', this)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:18px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
        </div>
      </div>
      <button type="button" class="btn-primary" onclick="confirmPasswordUpdate()" style="width:100%;padding:14px;font-weight:700;letter-spacing:1px;margin-top:10px;">Update Password</button>
    </div>

    <div id="forgot-result" style="margin-top:16px;display:none;"></div>
    <div style="text-align:center;margin-top:20px;"><a href="#" class="form-link" onclick="navigate('login');return false;">Back to Sign In</a></div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- ABOUT -->
<div class="page" id="page-about">
<main>
  <div class="page-header"><h1>About Us</h1></div>
  <div style="max-width:700px;">
    <p style="font-size:13px;color:var(--text-mid);line-height:1.8;margin-bottom:16px;">Souveniria was born from a simple dream: to bring the rich cultural heritage of Bicol to every Filipino home and beyond. Founded in 2024 in Legazpi City, Albay, we partner directly with local artisans, weavers, and craftsmen to create authentic souvenirs that tell stories of our beloved region.</p>
    <p style="font-size:13px;color:var(--text-mid);line-height:1.8;margin-bottom:16px;">Every product in our store is handcrafted with care, using traditional techniques passed down through generations. From our signature laga (abaca) woven bags to hand-painted ceramics featuring Mayon Volcano, each piece carries the warmth and spirit of Bicol.</p>
    <p style="font-size:13px;color:var(--text-mid);line-height:1.8;">Our mission is to preserve Bicolano craftsmanship while providing sustainable livelihoods for our artisan communities. When you purchase from Souveniria, you're not just buying a souvenir — you're supporting a tradition, a family, and a dream.</p>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- ADVOCACY -->
<div class="page" id="page-advocacy">
<main>
  <div class="page-header"><h1>Advocacy</h1></div>
  <div style="max-width:700px;">
    <h3 style="font-family:'Georgia',serif;font-size:18px;color:var(--dark-olive);margin-bottom:12px;">Preserving Bicolano Heritage</h3>
    <p style="font-size:13px;color:var(--text-mid);line-height:1.8;margin-bottom:16px;">We believe in the power of artisan craftsmanship to transform communities. Our advocacy centers on three pillars:</p>
    <div style="margin-bottom:16px;padding:12px 16px;border-left:3px solid var(--olive);background:var(--white);"><strong style="color:var(--dark-olive);">Sustainable Livelihoods</strong><p style="font-size:12px;color:var(--text-mid);margin-top:4px;">Fair wages and consistent orders for 50+ artisan families across the Bicol region.</p></div>
    <div style="margin-bottom:16px;padding:12px 16px;border-left:3px solid var(--olive);background:var(--white);"><strong style="color:var(--dark-olive);">Cultural Preservation</strong><p style="font-size:12px;color:var(--text-mid);margin-top:4px;">Training programs to pass traditional weaving, pottery, and carving techniques to the next generation.</p></div>
    <div style="margin-bottom:16px;padding:12px 16px;border-left:3px solid var(--olive);background:var(--white);"><strong style="color:var(--dark-olive);">Eco-Conscious Production</strong><p style="font-size:12px;color:var(--text-mid);margin-top:4px;">Using natural, locally-sourced materials and sustainable packaging to minimize environmental impact.</p></div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- STORE LOCATOR -->
<div class="page" id="page-store-locator">
<main>
  <div class="page-header"><h1>Store Locator</h1></div>
  <div class="store-list">
    <div class="store-card"><div class="store-name">Souveniria Main Store</div><div class="store-detail">Ground Floor, Ayala Malls Legazpi, Legazpi City, Albay</div><div class="store-phone">☎ (052) 123-4567</div></div>
    <div class="store-card"><div class="store-name">Souveniria Naga</div><div class="store-detail">SM City Naga, CBD 2, Naga City, Camarines Sur</div><div class="store-phone">☎ (054) 234-5678</div></div>
    <div class="store-card"><div class="store-name">Souveniria Daraga</div><div class="store-detail">Cagsawa Souvenir Hub, Daraga, Albay</div><div class="store-phone">☎ (052) 345-6789</div></div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- CONTACT -->
<div class="page" id="page-contact">
<main>
  <div class="page-header"><h1>Contact Us</h1></div>
  <div style="max-width:600px; text-align:center; padding:60px 20px; background:var(--white); border:1px solid var(--border); border-radius:12px; margin:0 auto 40px; box-shadow:0 10px 30px rgba(90,79,47,0.05);">
    <div style="width:72px; height:72px; background:var(--sand); color:var(--olive); border-radius:50%; display:flex; align-items:center; justify-content:center; margin:0 auto 24px;">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
    </div>
    <h2 style="font-family:'Georgia',serif; font-size:24px; color:var(--dark-olive); margin-bottom:12px;">We're Here to Help</h2>
    <p style="font-size:14px; color:var(--text-mid); line-height:1.6; margin-bottom:32px;">Have questions about our artisanal products or need help with an order? Use our new interactive messenger to chat with our support team directly. We typically reply within a few hours.</p>
    <button class="btn-primary" onclick="toggleMessenger()" style="padding:16px 36px; font-size:13px; font-weight:700; border-radius:30px; letter-spacing:1.5px; text-transform:uppercase; transition:transform 0.2s ease;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">Open Messenger</button>
  </div>
  
  <div style="max-width:600px; margin:0 auto 40px; display:grid; grid-template-columns:1fr 1fr; gap:20px;">
      <a href="#" onclick="return false;" style="display:flex; flex-direction:column; align-items:center; text-align:center; padding:32px 24px; background:var(--white); border:1px solid var(--border); border-radius:12px; text-decoration:none; transition:all 0.3s ease; box-shadow:0 4px 15px rgba(0,0,0,0.02);" onmouseover="this.style.transform='translateY(-4px)'; this.style.borderColor='var(--olive)'; this.style.boxShadow='0 12px 25px rgba(90,79,47,0.08)';" onmouseout="this.style.transform='translateY(0)'; this.style.borderColor='var(--border)'; this.style.boxShadow='0 4px 15px rgba(0,0,0,0.02)';">
          <div style="width:56px; height:56px; background:#e8f0fe; color:#1877F2; border-radius:50%; display:flex; align-items:center; justify-content:center; margin-bottom:16px; transition:transform 0.3s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>
          </div>
          <h3 style="font-family:'Georgia',serif; font-size:16px; color:var(--dark-olive); margin-bottom:8px;">Message on Facebook</h3>
          <p style="font-size:12px; color:var(--text-mid); line-height:1.6;">Prefer social media? Send us a DM on our official Facebook page for quick inquiries.</p>
      </a>
      
      <a href="#" onclick="return false;" style="display:flex; flex-direction:column; align-items:center; text-align:center; padding:32px 24px; background:var(--white); border:1px solid var(--border); border-radius:12px; text-decoration:none; transition:all 0.3s ease; box-shadow:0 4px 15px rgba(0,0,0,0.02);" onmouseover="this.style.transform='translateY(-4px)'; this.style.borderColor='var(--olive)'; this.style.boxShadow='0 12px 25px rgba(90,79,47,0.08)';" onmouseout="this.style.transform='translateY(0)'; this.style.borderColor='var(--border)'; this.style.boxShadow='0 4px 15px rgba(0,0,0,0.02)';">
          <div style="width:56px; height:56px; background:#fce4ec; color:#E1306C; border-radius:50%; display:flex; align-items:center; justify-content:center; margin-bottom:16px; transition:transform 0.3s;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
          </div>
          <h3 style="font-family:'Georgia',serif; font-size:16px; color:var(--dark-olive); margin-bottom:8px;">DM on Instagram</h3>
          <p style="font-size:12px; color:var(--text-mid); line-height:1.6;">Follow us and send a direct message. We love seeing your artisan product photos too!</p>
      </a>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- FAQ -->
<div class="page" id="page-faq">
<main>
  <div class="page-header"><h1>Frequently Asked Questions</h1></div>
  <div style="max-width:700px;">
    <div class="faq-item"><button class="faq-q" onclick="toggleFaq(this)">How long does shipping take? <span class="faq-icon">&#8744;</span></button><div class="faq-a">Delivery within Metro Manila takes 3-5 business days. Provincial orders take 5-7 business days. All orders include a tracking number sent via notification.</div></div>
    <div class="faq-item"><button class="faq-q" onclick="toggleFaq(this)">Are all products handmade? <span class="faq-icon">&#8744;</span></button><div class="faq-a">Yes! Every product sold on Souveniria is handcrafted by local artisans from the Bicol region. Each piece may have slight variations, making it truly one-of-a-kind.</div></div>
    <div class="faq-item"><button class="faq-q" onclick="toggleFaq(this)">Can I return or exchange items? <span class="faq-icon">&#8744;</span></button><div class="faq-a">We accept returns and exchanges within 7 days of delivery for items in original condition. Customized items are non-refundable. Contact our support team to initiate a return.</div></div>
    <div class="faq-item"><button class="faq-q" onclick="toggleFaq(this)">How does customization work? <span class="faq-icon">&#8744;</span></button><div class="faq-a">Products marked as "Customizable" can be personalized with your name, message, choice of font, color, and design motif. The customization panel appears on the product detail page. Note: customized items take an additional 2-3 business days to prepare.</div></div>
    <div class="faq-item"><button class="faq-q" onclick="toggleFaq(this)">What payment methods do you accept? <span class="faq-icon">&#8744;</span></button><div class="faq-a">We currently accept Cash on Delivery (COD) and GCash. Additional payment methods will be added soon.</div></div>
    <div class="faq-item"><button class="faq-q" onclick="toggleFaq(this)">Do you ship nationwide? <span class="faq-icon">&#8744;</span></button><div class="faq-a">Yes, we ship to all provinces in the Philippines via our trusted courier partners. Shipping fees vary by location. You can also opt for free in-store pickup at our Legazpi, Naga, or Daraga locations.</div></div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- TERMS -->
<div class="page" id="page-terms">
<main>
  <div class="page-header"><h1>Terms of Service</h1></div>
  <div style="max-width:700px;font-size:12.5px;color:var(--text-mid);line-height:1.8;">
    <p><strong>Last updated: January 2026</strong></p>
    <p>By using Souveniria, you agree to these terms. Products are sold "as-is" and descriptions are as accurate as possible. Handcrafted items may have slight variations. Prices are listed in Philippine Pesos (₱). We reserve the right to modify prices without notice. Orders are confirmed via notification and email. Cancellations are accepted within 2 hours of placing an order, provided it hasn't been shipped. Returns are accepted within 7 days for non-customized items. Customized items are final sale. Your personal data is handled per our Privacy Policy.</p>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- PRIVACY -->
<div class="page" id="page-privacy">
<main>
  <div class="page-header"><h1>Privacy Policy</h1></div>
  <div style="max-width:700px;font-size:12.5px;color:var(--text-mid);line-height:1.8;">
    <p><strong>Last updated: January 2026</strong></p>
    <p>We collect only the information necessary to process your orders and improve your experience: name, email, shipping address, and contact number. We do not sell your data to third parties. Passwords are stored using one-way hashing (bcrypt). Payment information is processed securely and never stored on our servers. You may request data deletion at any time by contacting support@souveniria.ph.</p>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- SHIPPING POLICY -->
<div class="page" id="page-shipping">
<main>
  <div class="page-header"><h1>Shipping Policy</h1></div>
  <div style="max-width:700px;font-size:12.5px;color:var(--text-mid);line-height:1.8;">
    <p>Free shipping on orders over ₱1,500. Standard shipping within Luzon: ₱100. Visayas: ₱150. Mindanao: ₱180. Express shipping available for an additional fee. All orders are processed within 1-2 business days. Tracking information is sent via notification.</p>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- REFUND POLICY -->
<div class="page" id="page-refund">
<main>
  <div class="page-header"><h1>Refund Policy</h1></div>
  <div style="max-width:700px;font-size:12.5px;color:var(--text-mid);line-height:1.8;">
    <p>Refunds are processed within 5-7 business days after we receive the returned item. Items must be in original condition. Customized items cannot be returned or refunded. Shipping costs for returns are the buyer's responsibility unless the item arrived damaged.</p>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- ORDER CONFIRMATION -->
<div class="page" id="page-order-confirmation">
<main>
  <div style="text-align:center;padding:60px 24px;">
    <div style="font-size:48px;margin-bottom:16px;">&#10004;</div>
    <h1 style="font-family:'Georgia',serif;font-size:26px;color:var(--dark-olive);margin-bottom:8px;">Order Placed Successfully!</h1>
    <p id="confirm-ref" style="font-size:14px;color:var(--text-mid);margin-bottom:20px;"></p>
    <p id="confirm-total" style="font-size:16px;color:var(--olive);font-weight:600;margin-bottom:24px;"></p>
    <div style="display:flex;gap:12px;justify-content:center;">
      <button class="btn-primary" onclick="navigate('account')">View My Orders</button>
      <button class="btn-outline" onclick="navigate('products')">Continue Shopping</button>
    </div>
  </div>
</main>
<?php include 'partials/footer.php'; ?>
</div>

<!-- MODALS (order tracking, vouchers, etc.) -->
<div class="site-modal" id="modal-order-tracking">
  <div class="modal-header"><h3>Order Tracking</h3><button onclick="closeAllModals()">&times;</button></div>
  <div class="modal-body" id="modal-tracking-body"><!-- JS renders --></div>
</div>

<div class="site-modal" id="modal-order-detail-full" style="max-width:750px; width:95%;">
  <div class="modal-header"><h3>Order Details</h3><button onclick="closeAllModals()">&times;</button></div>
  <div class="modal-body" id="modal-detail-full-body" style="padding:24px; max-height: 80vh; overflow-y: auto;"><!-- JS renders --></div>
</div>

<div class="site-modal" id="modal-notification-detail" style="max-width:500px;">
  <div class="modal-header"><h3 id="notif-detail-title">Notification</h3><button onclick="closeAllModals()">&times;</button></div>
  <div class="modal-body" id="notif-detail-body" style="padding:24px;"></div>
</div>

<div class="site-modal" id="modal-vouchers">
  <div class="modal-header"><h3>My Vouchers</h3><button onclick="closeAllModals()">&times;</button></div>
  <div class="modal-body" id="modal-vouchers-body"><!-- JS renders --></div>
</div>

<!-- Edit Profile Overlay -->
<div class="ep-overlay" id="ep-overlay" onclick="if(event.target===this)closeEditProfile()">
  <div class="ep-modal">
    <button class="ep-close" onclick="closeEditProfile()">×</button>
    <h3>Edit My Details</h3>
    <div class="co-fg"><label>Full Name</label><input class="co-input" id="ep-name" value="" required></div>
    <div class="co-fg"><label>Contact Number</label><input class="co-input" id="ep-contact" value="" placeholder="09171234567"></div>
    <div class="co-fg"><label>Region</label><select class="co-input" id="ep-region"></select></div>
    <div class="ep-row">
      <div class="co-fg"><label>Province</label><select class="co-input" id="ep-province"></select></div>
      <div class="co-fg"><label>City / Municipality</label><select class="co-input" id="ep-city"></select></div>
    </div>
    <div class="co-fg"><label>Barangay</label><select class="co-input" id="ep-barangay"></select></div>
    <div style="display:flex;gap:10px;margin-top:20px;">
      <button class="btn-outline" style="flex:1;" onclick="closeEditProfile()">Cancel</button>
      <button class="btn-primary" style="flex:1;" onclick="saveProfile()">Save Changes</button>
    </div>
  </div>
</div>

<!-- Photo Actions Overlay -->
<div class="ep-overlay" id="photo-overlay" onclick="if(event.target===this)closePhotoMenu()">
  <div class="ep-modal" style="max-width:300px;text-align:center;">
    <h3 style="margin-bottom:20px;">Profile Photo</h3>
    <button class="btn-primary" style="width:100%;margin-bottom:10px;" onclick="document.getElementById('profile-photo-input').click();closePhotoMenu();">Upload New Photo</button>
    <div id="remove-photo-btn-container"></div>
    <button class="btn-outline" style="width:100%;" onclick="closePhotoMenu()">Cancel</button>
  </div>
</div>

<div class="site-modal" id="modal-payment-verify">
  <div class="modal-header"><h3>Payment Verification</h3><button onclick="closeAllModals()">&times;</button></div>
  <div class="modal-body" style="padding:32px 32px 40px;">
    <!-- Product Images Summary -->
    <div id="mv-product-summary" style="margin-bottom:24px; display:flex; gap:10px; overflow-x:auto; padding-bottom:10px; border-bottom:1px solid #f0f0f0;"></div>

    <div style="text-align:center; padding:32px 24px; background:var(--white); border-radius:18px; border:1px solid #f0f0f0; margin-bottom:32px; box-shadow: 0 10px 40px rgba(0,0,0,0.04);">
      <strong style="display:block; font-size:10px; color:var(--text-mid); text-transform:uppercase; letter-spacing:2px; margin-bottom:20px; font-weight:600;">Scan to Pay via GCash</strong>
      <div style="width:200px; height:200px; margin:0 auto 24px; background:#fff; padding:12px; border-radius:12px; border:1px solid #eee; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.02);">
        <img src="<?= $base_url ?>/assets/images/gcash_qr_placeholder.png" style="max-width:100%; height:auto;" alt="GCash QR Code">
      </div>
      <div style="font-size:14px; color:var(--text-mid); margin-bottom:4px; font-family:'Inter', sans-serif;">Account Name</div>
      <div style="font-size:20px; color:var(--dark-olive); margin-bottom:12px; font-family:'Cormorant Garamond',serif; font-weight:700;">Souveniria</div>
      <div style="font-size:14px; color:var(--text-mid); margin-bottom:4px; font-family:'Inter', sans-serif;">Account Number</div>
      <div style="font-size:18px; color:var(--dark-olive); font-family:'Inter',serif; font-weight:600; letter-spacing:1px;">0917-123-4567</div>
    </div>
    
    <div>
      <p style="font-size:13px; color:var(--text-mid); margin-bottom:28px; line-height:1.7; text-align:center; font-style:italic; padding:0 10px;">Please transfer the exact total amount, then provide your confirmation receipt below for immediate verification.</p>
      
      <div class="form-group" style="margin-bottom:24px;">
        <label style="display:flex; align-items:center; gap:8px; font-size:11px; font-weight:700; color:var(--text-dark); margin-bottom:12px; text-transform:uppercase; letter-spacing:1px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          1. Upload Proof of Payment
        </label>
        <div style="display:flex; align-items:center; gap:16px; padding:20px; border:1px solid #e0e0e0; border-radius:12px; background:var(--white); cursor:pointer; transition:all 0.3s ease;" onmouseover="this.style.borderColor='#5a4f2f'" onmouseout="this.style.borderColor='#e0e0e0'">
          <div style="flex:1;">
            <input type="file" id="mv-payment-proof" accept="image/*" style="font-size:12px; color:var(--text-mid); width:100%;">
            <p style="margin-top:6px; font-size:9px; color:#bbb; text-transform:uppercase; letter-spacing:0.5px;">Supported formats: JPG, PNG, WEBP (Max 5MB)</p>
          </div>
        </div>
      </div>
      
      <div class="form-group">
        <label style="display:flex; align-items:center; gap:8px; font-size:11px; font-weight:700; color:var(--text-dark); margin-bottom:12px; text-transform:uppercase; letter-spacing:1px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>
          2. Reference Number
        </label>
        <input type="text" id="mv-payment-ref" placeholder="0000 000 000000" style="width:100%; border:1px solid #e0e0e0; border-radius:12px; padding:16px; font-size:14px; font-family:'Inter', sans-serif; outline:none; background:var(--white); transition:all 0.3s ease; box-shadow: inset 0 2px 4px rgba(0,0,0,0.01);" onfocus="this.style.borderColor='#5a4f2f'; this.style.boxShadow='0 0 0 3px rgba(90,79,47,0.05)'" onblur="this.style.borderColor='#e0e0e0'; this.style.boxShadow='none'">
      </div>
      
      <button class="btn-primary" onclick="confirmPaymentVerification()" style="width:100%; margin-top:40px; padding:20px; font-weight:700; text-transform:uppercase; letter-spacing:2px; box-shadow:0 15px 35px rgba(90,79,47,0.2); border-radius:12px; font-size:13px; cursor:pointer; transition: transform 0.2s ease;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">Verify & Complete Purchase</button>
    </div>
  </div>
</div>
<!-- PERS EDIT MODAL (Checkout) -->
<div id="modal-pers-edit" style="display:none; position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:2000; align-items:center; justify-content:center; backdrop-filter:blur(3px);">
  <div style="background:var(--cream); width:95%; max-width:550px; max-height:90vh; overflow-y:auto; border-radius:12px; position:relative; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); border:1px solid var(--border); animation: modalPop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
    <div style="display:flex; justify-content:space-between; align-items:center; padding:20px 24px; border-bottom:1px solid var(--border); position:sticky; top:0; background:var(--cream); z-index:10;">
      <div style="display:flex; align-items:center; gap:10px;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--dark-olive)" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        <h3 style="font-family:'Georgia',serif; font-size:18px; color:var(--dark-olive); margin:0;">Edit Customization</h3>
      </div>
      <button onclick="closePersEdit()" style="background:none; border:none; font-size:28px; cursor:pointer; color:var(--text-light); line-height:1; transition:color 0.2s;" onmouseover="this.style.color='var(--accent)'" onmouseout="this.style.color='var(--text-light)'">&times;</button>
    </div>
    <div id="pers-edit-body" style="padding:24px;"></div>
    <div style="padding:20px 24px; border-top:1px solid var(--border); display:flex; gap:12px; background:var(--white); border-bottom-left-radius:12px; border-bottom-right-radius:12px;">
      <button class="btn-primary" id="pers-save-btn" style="flex:2; padding:12px; font-weight:600;">Apply Changes</button>
      <button class="btn-secondary" onclick="closePersEdit()" style="flex:1; padding:12px;">Dismiss</button>
    </div>
  </div>
</div>

<style>
@keyframes modalPop {
  from { opacity: 0; transform: scale(0.95) translateY(10px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
</style>

<!-- STICKY MESSENGER WIDGET -->
<div id="sticky-messenger-container">
  <button id="messenger-trigger" onclick="toggleMessenger()" style="position:relative;">
    <div id="messenger-dot" style="display:none; position:absolute; top:2px; right:2px; width:12px; height:12px; background:#fb8500; border-radius:50%; border:2px solid var(--dark-olive); box-shadow:0 0 0 1px var(--white);"></div>
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
    </svg>
  </button>
  
  <div id="messenger-window" class="hidden">
    <div class="messenger-header">
      <div style="display:flex; align-items:center; gap:10px;">
        <div style="width:30px; height:30px; background:var(--sand); border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--olive);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
        </div>
        <div>
          <div style="font-weight:700; font-size:14px;">Souveniria Support</div>
          <div style="font-size:10px; color:rgba(255,255,255,0.8);">We typically reply within a few hours</div>
        </div>
      </div>
      <button class="messenger-close" onclick="toggleMessenger()" aria-label="Close Messenger" style="display:flex; align-items:center; justify-content:center; width:32px; height:32px; transition:all 0.2s; border-radius:50%;" onmouseover="this.style.background='rgba(255,255,255,0.1)'" onmouseout="this.style.background='none'">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </div>
    
    <div id="messenger-body">
      <div class="messenger-chat-area" id="messenger-chat-history">
        <!-- Messages loaded here -->
        <div style="text-align:center; padding:20px; font-size:12px; color:var(--text-light);">Loading conversations...</div>
      </div>
      <div class="messenger-input-area">
        <form id="messenger-form" onsubmit="submitMessengerForm(event)">
            <div id="reply-indicator" class="hidden" style="background:var(--sand); padding:8px 12px; border-radius:8px; margin-bottom:12px; border-left:4px solid var(--olive);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <div style="font-size:11px; color:var(--dark-olive); font-weight:600;">Replying to: <span id="reply-topic-name"></span></div>
                    <button type="button" onclick="cancelReply()" style="background:none; border:none; color:var(--accent); cursor:pointer; display:flex; align-items:center; justify-content:center; padding:4px; border-radius:50%; transition:background 0.2s; position:relative; z-index:10;" onmouseover="this.style.background='rgba(0,0,0,0.05)'" onmouseout="this.style.background='none'">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                </div>
                <div id="reply-quote-preview" style="font-size:10.5px; color:var(--text-mid); font-style:italic; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; opacity:0.8;"></div>
            </div>
            <input type="hidden" id="reply-to-id" value="">
            <input type="hidden" id="reply-parent-id" value="">
            
            <div id="active-session-indicator" class="hidden" style="margin-bottom:8px; font-size:10px; color:var(--text-mid); background:rgba(0,0,0,0.03); padding:4px 10px; border-radius:20px; width:fit-content; border:1px solid rgba(0,0,0,0.05);">
                <span style="opacity:0.6;">Continuing:</span> <span id="active-session-topic" style="font-weight:700; color:var(--olive);"></span>
            </div>
            
            <div id="msg-type-container">
                <select id="msg-type" class="messenger-select">
                    <option value="">Select Topic...</option>
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Product Question">Product Question</option>
                    <option value="Order Issue">Order Issue</option>
                    <option value="Feedback">Feedback</option>
                    <option value="Other">Other (Please specify)</option>
                </select>
                <input type="text" id="msg-type-custom" class="messenger-select hidden" placeholder="Specify your topic..." style="display:none; margin-top:-5px; margin-bottom:10px;">
            </div>
            <textarea id="msg-text" class="messenger-textarea" placeholder="Type your message..." required></textarea>
            <button type="submit" class="messenger-btn">Send Message</button>
        </form>
      </div>
    </div>
  </div>
</div>

<script>
// Session state injected from PHP
window.SOUVENIRIA = {
  isLoggedIn: <?= $isLoggedIn ? 'true' : 'false' ?>,
  userName: "<?= addslashes($userName) ?>",
  userEmail: "<?= addslashes($_SESSION['email'] ?? '') ?>",
  customerID: "<?= addslashes($_SESSION['user_id'] ?? '') ?>",
  csrfToken: "<?= $csrf ?>",
  baseUrl: "<?= $base_url ?>",
  banners: <?= json_encode($hero_banners) ?>
};
</script>
<script src="<?= $base_url ?>/assets/js/customer_script.js?v=<?= time() ?>"></script>
<!-- Background Courier Cron Trigger -->
<script>
  window.addEventListener('load', function() {
    fetch('<?php echo BASE_URL; ?>/api/orders/courier_cron.php').catch(e => console.error(e));
  });
</script>
</body>
</html>
