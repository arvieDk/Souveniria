/* =====================================================
   SOUVENIRIA – CUSTOMER SPA ENGINE
   ===================================================== */

const BASE = window.SOUVENIRIA?.baseUrl ?? '';
let currentPage = 'home';
let currentProduct = null;
let productsPage = 1;
let productsCategory = '';
let productsSearch = '';
let bannerIndex = 0;
let isCartEditMode = false;
let _coSubtotal = 0;
let _shippingCost = 0;
let _discountAmount = 0;
let _deliveryMode = 'ship';
let selectedVariant = null;
/* PSGC Data is dynamically fetched later */
/* ── POLLING (Step 6 & 8: Synchronization) ── */
setInterval(() => {
  if (window.SOUVENIRIA?.isLoggedIn) {
    updateNotificationBadge();
    updateCartBadge();
  }
}, 30000); // 30 seconds as per Directive

/* ── API HELPER ── */
async function apiCall(url, opts = {}) {
  try {
    const res = await fetch(BASE + url, opts);
    if (res.status === 401) { navigate('login'); return null; }
    return await res.json();
  } catch (e) { console.error('API Error:', e); return null; }
}

/* ── NAVIGATION ── */
window.onpopstate = function(event) {
  if (event.state && event.state.page) {
    navigate(event.state.page, event.state.data, false);
  } else {
    const hash = window.location.hash.substring(1);
    if(hash) {
      navigate(hash, null, false);
    } else {
      navigate('home', null, false);
    }
  }
};

function navigate(page, data, push = true) {
  let hash = page;
  if (page === 'product-detail' && data) {
    hash = `product-detail/${data}`;
  }
  
  if (push) {
    history.pushState({ page, data }, '', '#' + hash);
  }
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  let targetId = 'page-' + page;
  // Map navigation names to page IDs
  const pageMap = {
    'home': 'page-home', 'products': 'page-products', 'product-detail': 'page-product-detail',
    'cart': 'page-cart', 'checkout': 'page-checkout', 'login': 'page-login', 'register': 'page-register',
    'account': 'page-account', 'notifications': 'page-notifications', 'wishlist': 'page-wishlist',
    'sale': 'page-sale', 'hot': 'page-hot', 'whats-new': 'page-whats-new', 'customize': 'page-customize',
    'cat-clothes': 'page-cat-clothes', 'cat-bags': 'page-cat-bags', 'cat-hats': 'page-cat-hats',
    'cat-mugs': 'page-cat-mugs', 'cat-keychains': 'page-cat-keychains',
    'forgot-password': 'page-forgot-password', 'about': 'page-about', 'advocacy': 'page-advocacy',
    'store-locator': 'page-store-locator', 'contact': 'page-contact', 'faq': 'page-faq',
    'terms': 'page-terms', 'privacy': 'page-privacy', 'shipping': 'page-shipping', 'refund': 'page-refund',
    'order-confirmation': 'page-order-confirmation'
  };
  targetId = pageMap[page] || targetId;
  const el = document.getElementById(targetId);
  if (el) { el.classList.add('active'); currentPage = page; }
  window.scrollTo(0, 0);

  // Update Active Nav Link
  document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));
  // Find links that call navigate with the current page name
  const activeLink = document.querySelector(`nav a[onclick*="navigate('${page}')"]`);
  if (activeLink) activeLink.classList.add('active');

  // Trigger data loads
  switch (page) {
    case 'home': loadHome(); break;
    case 'products': productsPage = 1; productsCategory = ''; loadProducts(); break;
    case 'product-detail': if (data) loadProductDetail(data); break;
    case 'cart': loadCart(); break;
    case 'checkout': loadCheckout(); break;
    case 'account': loadAccount(); break;
    case 'notifications': loadNotifications(); break;
    case 'wishlist': loadWishlist(); break;
    case 'cat-clothes': loadCategoryPage('Clothes', 'cat-clothes-grid'); break;
    case 'cat-bags': loadCategoryPage('Bags', 'cat-bags-grid'); break;
    case 'cat-hats': loadCategoryPage('Hats', 'cat-hats-grid'); break;
    case 'cat-mugs': loadCategoryPage('Mugs', 'cat-mugs-grid'); break;
    case 'cat-keychains': loadCategoryPage('Keychains', 'cat-keychains-grid'); break;
    case 'sale': loadProducts('sale'); break;
    case 'whats-new': loadProducts('new'); break;
    case 'customize': loadCustomisable(); break;
    case 'hot': loadProducts('hot'); break;
    case 'login': handleLoginNavigation(data); break;
    case 'register': initializeAddressCascades('reg-'); break;
    case 'forgot-password': resetForgotForm(); break;
  }
}

function handleLoginNavigation(data) {
  const alert = document.getElementById('login-alert');
  if (!alert) return;
  if (data && data.resetSuccess) {
    alert.innerHTML = `<div style="background:rgba(90,79,47,0.05); border:1px solid var(--olive); color:var(--dark-olive); padding:14px; border-radius:8px; font-size:12.5px; text-align:center; animation:fadeIn 0.5s ease;">
      <strong>Password Updated!</strong><br>Your new password is now active. Please sign in below.
    </div>`;
    alert.style.display = 'block';
  } else {
    alert.style.display = 'none';
    alert.innerHTML = '';
  }
}

function resetForgotForm() {
  const step1 = document.getElementById('forgot-step-1');
  const step2 = document.getElementById('forgot-step-2');
  const result = document.getElementById('forgot-result');
  const stepText = document.getElementById('forgot-step-text');
  
  if (step1) step1.style.display = 'block';
  if (step2) step2.style.display = 'none';
  if (result) {
    result.style.display = 'none';
    result.innerHTML = '';
  }
  if (stepText) stepText.textContent = 'Verify your email address to continue';
  
  // Clear inputs
  const emailInput = document.getElementById('forgot-email');
  const passInput = document.getElementById('forgot-password');
  const confInput = document.getElementById('forgot-confirm');
  if (emailInput) emailInput.value = '';
  if (passInput) passInput.value = '';
  if (confInput) confInput.value = '';
}

/* ── PRODUCT CARD HTML ── */
function productCardHTML(p, tag) {
  const primaryImg = p.primary_image ? `<img src="${BASE}/${p.primary_image}" alt="${p.name}" class="img-primary">` : '';
  const secondaryImg = p.secondary_image ? `<img src="${BASE}/${p.secondary_image}" alt="${p.name}" class="img-hover-2">` : '';
  const placeholder = !p.primary_image ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" style="width:100%;height:100%;"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a4 4 0 0 0-8 0v2"/></svg>` : '';
  
  let finalTag = tag;
  if (!finalTag && p.discount_percentage > 0) finalTag = 'Sale';
  const tagHTML = finalTag ? `<div class="product-tag ${finalTag==='Hot'?'hot-tag':(finalTag==='Sale'?'sale-tag':'')}">${finalTag}</div>` : '';

  const discountedPrice = p.discount_percentage > 0 ? p.price * (1 - p.discount_percentage/100) : p.price;

  return `<div class="product-card" onclick="navigate('product-detail','${p.productID}')" style="cursor:pointer;">
    ${tagHTML}
    <div class="product-img">${primaryImg}${secondaryImg}${placeholder}</div>
    <div class="product-info">
      <h4>${p.name}</h4>
      <div class="price">
        ${p.discount_percentage > 0 ? `
          <span style="text-decoration:line-through; color:#999; font-size:12px; margin-right:5px;">₱${Number(p.price).toLocaleString()}</span>
          <span style="color:var(--accent); font-weight:700;">₱${Number(discountedPrice).toLocaleString()}</span>
        ` : `₱${Number(p.price).toLocaleString()}`}
      </div>
    </div>
  </div>`;
}

/* ── HOME PAGE ── */
async function loadHome() {
  const res = await apiCall('/api/products/list.php?limit=5&sort=newest');
  if (res?.success) {
    document.getElementById('whats-new-grid').innerHTML = res.data.products.map(p => productCardHTML(p, 'New')).join('');
  }
  const res2 = await apiCall('/api/products/list.php?limit=5&filter=hot');
  if (res2?.success) {
    document.getElementById('hot-grid').innerHTML = res2.data.products.map(p => productCardHTML(p, 'Hot')).join('');
  }
  
  // Banner Carousel Implementation
  if (window.SOUVENIRIA.banners?.length > 0) {
    startBannerCarousel();
  }
  const res3 = await apiCall('/api/products/list.php?limit=5');
  if (res3?.success) {
    document.getElementById('all-grid').innerHTML = res3.data.products.map(p => productCardHTML(p)).join('');
  }
  updateCartBadge();
}

/* ── PRODUCTS LISTING ── */
async function loadProducts(type) {
  const sort = document.getElementById('products-sort')?.value || 'newest';
  let url = `/api/products/list.php?page=${productsPage}&sort=${sort}&limit=12`;
  
  if (productsCategory) url += `&category=${productsCategory}`;
  if (productsSearch) url += `&search=${encodeURIComponent(productsSearch)}`;
  
  // Map internal type to API filter
  if (type === 'new') url += '&filter=new';
  else if (type === 'customize') url += '&filter=customize';
  else if (type === 'hot') url += '&filter=hot';
  else if (type === 'sale') url += '&filter=sale';

  let gridId = 'products-grid';
  if (type === 'sale') gridId = 'sale-grid';
  else if (type === 'hot') gridId = 'hot-page-grid';
  else if (type === 'new') gridId = 'whatsnew-page-grid';
  else if (type === 'customize') gridId = 'customize-grid';

  const res = await apiCall(url);
  if (res?.success) {
    const grid = document.getElementById(gridId);
    if (grid) grid.innerHTML = res.data.products.length ? res.data.products.map(p => productCardHTML(p)).join('') : '<div class="nothing-follows">No products found</div>';

    const countEl = document.getElementById('products-count-text');
    if (countEl) countEl.textContent = `${res.data.total} products found`;

    // Pagination
    if (gridId === 'products-grid') renderPagination(res.data.page, res.data.pages);
  }
}

async function loadCategoryPage(category, gridId) {
  const res = await apiCall(`/api/products/list.php?category=${category}&limit=20`);
  if (res?.success) {
    const grid = document.getElementById(gridId);
    if (grid) grid.innerHTML = res.data.products.length ? res.data.products.map(p => productCardHTML(p)).join('') : '<div class="nothing-follows">No products in this category</div>';
  }
}

async function loadCustomisable() {
  const res = await apiCall('/api/products/list.php?filter=customize&limit=20');
  if (res?.success) {
    const grid = document.getElementById('customize-grid');
    if (grid) grid.innerHTML = res.data.products.length ? res.data.products.map(p => productCardHTML(p, 'Custom')).join('') : '<div class="nothing-follows">No customizable products available</div>';
  }
}

function renderPagination(current, total) {
  const el = document.getElementById('products-pagination');
  if (!el || total <= 1) { if(el) el.innerHTML = ''; return; }
  let html = `<button ${current===1?'disabled':''} onclick="productsPage=${current-1};loadProducts()">&#8249;</button>`;
  for (let i = 1; i <= Math.min(total, 10); i++) {
    html += `<button class="${i===current?'active':''}" onclick="productsPage=${i};loadProducts()">${i}</button>`;
  }
  html += `<button ${current===total?'disabled':''} onclick="productsPage=${current+1};loadProducts()">&#8250;</button>`;
  el.innerHTML = html;
}

/* ── PRODUCT DETAIL ── */
async function loadProductDetail(id) {
  const res = await apiCall(`/api/products/detail.php?id=${id}`);
  if (!res?.success) return;
  currentProduct = res.data;
  const p = res.data;

  // Breadcrumb
  const bcCat = document.getElementById('bc-category');
  if (bcCat) {
    bcCat.textContent = p.category_name || '';
    let catPage = '';
    const cName = (p.category_name || '').toLowerCase();
    if (cName.includes('cloth')) catPage = 'cat-clothes';
    else if (cName.includes('bag')) catPage = 'cat-bags';
    else if (cName.includes('hat')) catPage = 'cat-hats';
    else if (cName.includes('mug') || cName.includes('flask')) catPage = 'cat-mugs';
    else if (cName.includes('keychain')) catPage = 'cat-keychains';
    
    if (catPage) {
      bcCat.setAttribute('onclick', `navigate('${catPage}');return false;`);
      bcCat.style.cursor = 'pointer';
    } else {
      bcCat.removeAttribute('onclick');
      bcCat.style.cursor = 'default';
    }
  }
  document.getElementById('bc-name').textContent = p.name;

  // Images
  const thumbs = document.getElementById('product-thumbs');
  const mainImg = document.getElementById('product-main-img');
  if (p.images && p.images.length) {
    thumbs.innerHTML = p.images.map((img, i) => `<div class="thumb ${i===0?'active':''}" onclick="setMainImage('${BASE}/${img.image_path}',this)" style="background:url('${BASE}/${img.image_path}') center/cover;"></div>`).join('');
    mainImg.innerHTML = `<img src="${BASE}/${p.images[0].image_path}" alt="${p.name}" style="width:100%;height:100%;object-fit:cover;">`;
  } else {
    thumbs.innerHTML = '<div class="thumb active"></div><div class="thumb"></div><div class="thumb"></div>';
    mainImg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a4 4 0 0 0-8 0v2"/></svg>';
  }

  // Detail info
  const info = document.getElementById('product-detail-info');
  const stars = p.avg_rating ? '★'.repeat(Math.round(p.avg_rating)) + '☆'.repeat(5-Math.round(p.avg_rating)) : '★★★★★';
  let initialStock = p.stock;
  let variantsHTML = '';
  if (p.variants && p.variants.length) {
    selectedVariant = p.variants[0].variantID; // Default to first
    initialStock = p.variants[0].stock; // Initialize with the first variant's stock
    const types = [...new Set(p.variants.map(v => v.variant_type))];
    types.forEach(type => {
      const opts = p.variants.filter(v => v.variant_type === type);
      variantsHTML += `<div style="margin-bottom:10px;"><div class="section-label">${type.charAt(0).toUpperCase()+type.slice(1)}</div><div class="size-options">${opts.map((o,i) => `<button class="size-btn ${i===0?'active':''}" data-variant-id="${o.variantID}" onclick="selectVariant(this, '${o.variantID}')">${o.variant_label}</button>`).join('')}</div></div>`;
    });
  } else {
    selectedVariant = null;
  }

  const customPanel = renderPersonalizationOptions(p);

  let reviewsHTML = '';
  if (p.reviews && p.reviews.length) {
    reviewsHTML = p.reviews.map(r => `<div class="review-card" style="border: 1px solid var(--border); padding: 15px; border-radius: 8px; margin-bottom: 12px; background: #fff;"><div style="color:var(--gold);font-size:13px;margin-bottom:4px;">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div><p style="font-weight:500;margin-bottom:3px;">${r.customer_name || 'Customer'} — Verified Purchase</p><p>${r.description || ''}</p></div>`).join('');
  } else {
    reviewsHTML = '<div class="nothing-follows">No reviews yet</div>';
  }

  info.innerHTML = `
    <div class="product-meta"><span id="meta-category-link" style="text-decoration:underline; cursor:pointer;" onclick="let catPage=''; const cName='${(p.category_name || '').replace(/'/g, "\\\\'")}'.toLowerCase(); if(cName.includes('cloth'))catPage='cat-clothes'; else if(cName.includes('bag'))catPage='cat-bags'; else if(cName.includes('hat'))catPage='cat-hats'; else if(cName.includes('mug')||cName.includes('flask'))catPage='cat-mugs'; else if(cName.includes('keychain'))catPage='cat-keychains'; if(catPage)navigate(catPage);">${p.category_name || ''}</span> · Bicol Artisan</div>
    <h1>${p.name}</h1>
    <div class="price">
      ${p.discount_percentage > 0 ? `
        <span style="text-decoration:line-through; color:#999; font-size:16px; margin-right:8px;">₱${Number(p.price).toLocaleString()}</span>
        <span style="color:var(--accent); font-weight:700; font-size:24px;">₱${Number(p.price * (1 - p.discount_percentage/100)).toLocaleString()}</span>
        <span style="background:var(--accent); color:white; font-size:11px; padding:2px 6px; border-radius:3px; vertical-align:middle; margin-left:8px;">${p.discount_percentage}% OFF</span>
      ` : `₱${Number(p.price).toLocaleString()}`}
    </div>
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">
      <div style="color:var(--gold);font-size:13px;">${stars}</div>
      <span style="font-size:11px;color:var(--text-light);">${p.avg_rating} (${p.review_count} reviews)</span>
    </div>
    <div class="product-desc" style="white-space: pre-wrap;">${p.description}</div>
    ${variantsHTML}
    <div style="margin-bottom:16px;">
      <div class="section-label">Quantity</div>
      <div class="qty-selector">
        <button onclick="changeQty(-1)">−</button>
        <span id="qty-display">1</span>
        <button onclick="changeQty(1)">+</button>
      </div>
    </div>
    <div id="personalization-container">${customPanel}</div>
    <div class="product-actions" style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:15px;">
      <button class="btn-primary" onclick="addToCart('${p.productID}')">Add to Cart</button>
      <button class="btn-accent" onclick="buyNow('${p.productID}')">Buy Now</button>
      <button class="btn-wishlist" onclick="toggleWishlist('${p.productID}',this)">${p.is_wishlisted ? '♥ Wishlisted' : '♡ Wishlist'}</button>
      ${p.can_rate_orderID ? `<button class="btn-primary" style="background:var(--gold); border-color:var(--gold); color:#5a4f2f; font-weight:700;" onclick="showReviewModal('${p.can_rate_orderID}')">★ Rate Product</button>` : ''}
    </div>
    <div class="product-detail-meta"><span>Stock:</span> <span id="product-stock-display">${initialStock > 0 ? initialStock + ' available' : '<span style="color:var(--accent);">Out of Stock</span>'}</span></div>
    <div class="product-detail-meta"><span>Category:</span> ${p.category_name}</div>
    <div style="margin-top:24px;">
      <div style="font-family:'Georgia',serif;font-size:15px;color:var(--dark-olive);margin-bottom:12px;">Customer Reviews</div>
      ${reviewsHTML}
    </div>`;

  // Recommended
  if (p.recommended && p.recommended.length) {
    document.getElementById('recommended-grid').innerHTML = p.recommended.map(r => productCardHTML(r)).join('');
  }
  updatePersPreview();
}

function setMainImage(src, thumbEl) {
  document.getElementById('product-main-img').innerHTML = `<img src="${src}" style="width:100%;height:100%;object-fit:cover;">`;
  document.querySelectorAll('.product-thumbs .thumb').forEach(t => t.classList.remove('active'));
  if (thumbEl) thumbEl.classList.add('active');
}

function changeQty(delta) {
  const el = document.getElementById('qty-display');
  if (!el) return;
  el.textContent = Math.max(1, parseInt(el.textContent) + delta);
}

function selectVariant(btn, variantID) {
  btn.parentElement.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedVariant = variantID;
  
  // Refresh personalization options because variant might have different ones
  if (currentProduct?.is_customizable) {
    const container = document.getElementById('personalization-container');
    if (container) container.innerHTML = renderPersonalizationOptions(currentProduct);
  }

  // Update stock display
  if (currentProduct) {
    const stockEl = document.getElementById('product-stock-display');
    if (stockEl) {
      let stock = currentProduct.stock;
      if (currentProduct.variants && currentProduct.variants.length > 0) {
        const variant = currentProduct.variants.find(v => v.variantID === variantID);
        if (variant) stock = variant.stock;
      }
      stockEl.innerHTML = stock > 0 ? stock + ' available' : '<span style="color:var(--accent);">Out of Stock</span>';
    }
  }
}



function updatePersPreview(context = null) {
  // If no context, check if we're in the checkout modal first
  let panel = context ? context.closest('.pers-panel') : null;
  if (!panel) {
    const modal = document.getElementById('modal-pers-edit');
    if (modal && modal.style.display !== 'none') {
      panel = modal.querySelector('.pers-panel');
    }
  }
  if (!panel) panel = document.getElementById('customisation-panel');
  if (!panel) return;

  const input = panel.querySelector('#custom-text');
  const preview = panel.querySelector('#pers-preview-text');
  const fontInd = panel.querySelector('#pers-preview-font-val');
  
  const text = input?.value.trim() || '';
  const activeFont = panel.querySelector('.font-opt.active');
  const activeColor = panel.querySelector('.color-opt.active');
  
  const fontPreset = activeFont?.dataset.font || 'Georgia';
  const color = activeColor?.dataset.color || 'var(--text-dark)';
  
  const fontMap = {
    'Georgia': 'Georgia, serif',
    'Brush Script': "'Great Vibes', cursive",
    'Old English': "'UnifrakturMaguntia', serif",
    'Caveat': "'Caveat', cursive",
    'Cormorant': "'Cormorant Garamond', serif",
    'Montserrat': "'Montserrat', sans-serif",
    'Playfair': "'Playfair Display', serif"
  };

  const fontFamily = fontMap[fontPreset] || fontPreset;

  if (preview) {
    preview.textContent = text;
    preview.style.fontFamily = fontFamily;
    preview.style.color = color;
  }
  if (fontInd) {
    fontInd.textContent = fontPreset;
  }
}

function renderPersonalizationOptions(p) {
  if (!p || !p.is_customizable) return '';
  
  const v = p.variants?.find(v => v.variantID === selectedVariant);
  const fonts = (v?.custom_fonts || p.custom_fonts || '').split(',').map(s => s.trim()).filter(s => s);
  const colors = (v?.custom_colors || p.custom_colors || '').split(',').map(s => s.trim()).filter(s => s);

  // SVG Icons
  const Icons = {
    Pen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    Type: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
    Font: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M17 13l-5-8-5 8"/><path d="M14 13h-4"/></svg>`,
    Palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.688-1.688h1.937c3.084 0 5.625-2.541 5.625-5.625 0-4.812-4.102-8.75-9-8.75z"/></svg>`,
    Layout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>`,
    Maximize: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
  };

  let html = `
    <div class="pers-panel" id="customisation-panel">
      <button class="pers-header" onclick="toggleCustomPanel()">
        <div class="pers-header-title">
          ${Icons.Pen}
          <span>Personalise Your Item</span>
        </div>
        <span id="custom-toggle-icon" style="font-size:12px; color:var(--olive); transition: transform 0.3s;">∨</span>
      </button>
      
      <div id="custom-panel-body" class="pers-body">
        
        <!-- Live Preview -->
        <div class="pers-section">
          <div class="pers-label">${Icons.Type} Name or Message</div>
          <div class="pers-preview-box" id="pers-preview-container">
            <div class="pers-preview-label">Live Preview</div>
            <div id="pers-preview-text" style="font-size:24px; transition: all 0.2s ease;"></div>
            <div class="pers-preview-font">Font: <span id="pers-preview-font-val">${fonts[0] || 'Default'}</span></div>
          </div>
          <input id="custom-text" class="pers-input" type="text" maxlength="40" placeholder="Type your message here..." oninput="updatePersPreview(this)">
        </div>
  `;

  if (fonts.length) {
    html += `
      <div class="pers-section">
        <div class="pers-label">${Icons.Font} Font Style</div>
        <div class="pers-grid pers-grid-3">
          ${fonts.map((f, i) => `
            <div class="pers-opt font-opt ${i===0?'active':''}" data-font="${f}" onclick="selectCustomOpt(this, 'font')">
              <div class="opt-main" style="font-family:'${f}', sans-serif; font-size:18px;">Aa</div>
              <div class="opt-sub">${f}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (colors.length) {
    html += `
      <div class="pers-section">
        <div class="pers-label">${Icons.Palette} Available Colors</div>
        <div class="pers-grid pers-grid-4">
          ${colors.map((c, i) => `
            <div class="pers-opt color-opt ${i===0?'active':''}" data-color="${c}" onclick="selectCustomOpt(this, 'color')">
              <div class="pers-color-dot" style="background:${c};"></div>
              <div class="opt-sub" style="font-size:8px;">${c}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }



  html += `</div></div>`;
  return html;
}

function selectCustomOpt(el, type) {
  const container = el.parentElement;
  container.querySelectorAll('.pers-opt').forEach(opt => opt.classList.remove('active'));
  el.classList.add('active');
  
  if (type === 'font' || type === 'color') {
    updatePersPreview(el);
  }
}

function toggleCustomPanel() {
  const body = document.getElementById('custom-panel-body');
  const icon = document.getElementById('custom-toggle-icon');
  if (body) {
    const isHidden = body.style.display === 'none';
    body.style.display = isHidden ? 'block' : 'none';
    if (icon) icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
  }
}

/* ── CART ── */
async function addToCart(productID) {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }

  if (currentProduct) {
      let stock = currentProduct.stock;
      if (currentProduct.variants && currentProduct.variants.length > 0 && selectedVariant) {
          const v = currentProduct.variants.find(x => x.variantID == selectedVariant);
          if (v) stock = v.stock;
      }
      if (stock <= 0) {
          showConfirmModal(
              'Item Out of Stock',
              'This item or variant is currently out of stock. Would you like to add it to your wishlist instead?',
              () => { toggleWishlist(productID); },
              'Add to Wishlist',
              'Close'
          );
          return;
      }
  }

  const qty = parseInt(document.getElementById('qty-display')?.textContent || '1');
  const customBody = { productID, quantity: qty, variantID: selectedVariant };
  if (currentProduct?.is_customizable) {
    customBody.custom_text = document.getElementById('custom-text')?.value.trim() || '';
    customBody.custom_font = document.querySelector('.font-opt.active')?.dataset.font || '';
    customBody.custom_color = document.querySelector('.color-opt.active')?.dataset.color || '';
  }
  const res = await apiCall('/api/cart/add.php', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(customBody)
  });
  if (res?.success) {
    showToast('Added to cart!', '🛍');
    updateCartBadge();
  } else {
    showToast(res?.message || 'Failed to add', '✗');
  }
}

function buyNow(productID) {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }

  if (currentProduct) {
      let stock = currentProduct.stock;
      if (currentProduct.variants && currentProduct.variants.length > 0 && selectedVariant) {
          const v = currentProduct.variants.find(x => x.variantID == selectedVariant);
          if (v) stock = v.stock;
      }
      if (stock <= 0) {
          showConfirmModal(
              'Item Out of Stock',
              'This item or variant is currently out of stock. Would you like to add it to your wishlist instead?',
              () => { toggleWishlist(productID); },
              'Add to Wishlist',
              'Close'
          );
          return;
      }
  }

  window._buyNowProduct = productID;
  window._buyNowQty = parseInt(document.getElementById('qty-display')?.textContent || '1');
  window._buyNowVariant = selectedVariant;
  if (currentProduct?.is_customizable) {
    window._buyNowCustomText = document.getElementById('custom-text')?.value.trim() || '';
    window._buyNowCustomFont = document.querySelector('.font-opt.active')?.dataset.font || '';
    window._buyNowCustomColor = document.querySelector('.color-opt.active')?.dataset.color || '';
  } else {
    window._buyNowCustomText = null;
    window._buyNowCustomFont = null;
    window._buyNowCustomColor = null;
    window._buyNowCustomSize = null;
    window._buyNowCustomDesign = null;
  }
  
  // Persist for refresh
  sessionStorage.setItem('souveniria_buynow', JSON.stringify({
    productID: window._buyNowProduct,
    qty: window._buyNowQty,
    variant: window._buyNowVariant,
    customText: window._buyNowCustomText,
    customFont: window._buyNowCustomFont,
    customColor: window._buyNowCustomColor,
    customSize: window._buyNowCustomSize,
    customDesign: window._buyNowCustomDesign,
    timestamp: Date.now()
  }));
  
  navigate('checkout');
}

async function loadCart() {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }
  const res = await apiCall('/api/cart/get.php');
  const el = document.getElementById('cart-content');
  if (!res?.success || !res.data.items.length) {
    el.innerHTML = '<div class="nothing-follows" style="padding:40px;">Your cart is empty. <a href="#" class="form-link" onclick="navigate(\'products\');return false;">Start shopping</a></div>';
    return;
  }
  const items = res.data.items;
  // Header with Edit Toggle
  const editBtnText = isCartEditMode ? 'Done' : 'Edit Cart';
  const editBtnClass = isCartEditMode ? 'btn-primary' : 'btn-outline';

  let rows = items.map(item => {
    const removeBtn = isCartEditMode 
      ? `<span onclick="removeCartItem('${item.itemID}')" style="cursor:pointer;color:var(--accent);text-decoration:underline;font-size:12px;font-weight:600;">Remove</span>` 
      : '';
    const qtyControls = isCartEditMode
      ? `<div class="qty-selector" style="width:fit-content;">
          <button onclick="updateCartItem('${item.itemID}', ${item.quantity-1})">−</button>
          <span>${item.quantity}</span>
          <button onclick="updateCartItem('${item.itemID}', ${item.quantity+1})">+</button>
        </div>`
      : `<div style="font-weight:600;color:var(--text-dark);">${item.quantity} pcs</div>`;

    const variantInfo = item.variant_label ? `<div class="cart-item-variant" style="font-size:11px;color:var(--primary);margin-top:2px;">${item.variant_type}: ${item.variant_label}</div>` : '';
    const productDesc = item.description ? `<div class="cart-item-summary" style="font-size:11px;color:var(--text-light);margin-top:2px;max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.description}</div>` : '';

    return `
    <tr>
      <td><input type="checkbox" class="cart-checkbox" data-id="${item.itemID}" ${Number(item.is_selected) === 1 ? 'checked' : ''} onchange="updateCartItem('${item.itemID}', ${item.quantity}, this.checked)"></td>
      <td>
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="cart-item-img" style="${item.primary_image?'background:url('+BASE+'/'+item.primary_image+') center/cover;':''}"></div>
          <div>
            <div class="cart-item-name">${item.name}</div>
            ${variantInfo}
            ${productDesc}
            <div class="cart-item-desc" style="margin-top:4px;">₱${Number(item.price).toLocaleString()} each</div>
          </div>
        </div>
      </td>
      <td>${qtyControls}</td>
      <td style="text-align:right;"><div class="cart-item-price">₱${Number(item.line_total).toLocaleString()}</div></td>
      <td style="text-align:center;">${removeBtn}</td>
    </tr>`;
  }).join('');

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
      <div style="font-size:13px;color:var(--text-mid);">Select items you want to checkout</div>
      <button class="${editBtnClass}" style="padding:6px 15px;font-size:12px;" onclick="toggleCartEditMode()">${editBtnText}</button>
    </div>
    <div style="background:var(--white);border:1px solid var(--border);padding:16px 20px;">
      <table class="cart-table">
        <thead><tr><th style="width:28px;"></th><th>PRODUCT</th><th style="width:180px;">QUANTITY</th><th style="width:80px;text-align:right;">PRICE</th><th style="width:60px;"></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:20px;gap:20px;align-items:center;">
      <div style="font-size:15px;color:var(--dark-olive);font-weight:600;">Subtotal: ₱${Number(res.data.subtotal).toLocaleString()}</div>
      <button class="btn-primary" onclick="proceedToCheckout()">Proceed to Checkout</button>
    </div>`;
}

async function proceedToCheckout() {
  const selectedEls = document.querySelectorAll('.cart-checkbox:checked');
  if (selectedEls.length === 0) {
    showConfirmModal('No Items Selected', 'Please select at least one item from your cart before proceeding to checkout.', null);
    return;
  }
  
  const itemIDs = Array.from(selectedEls).map(el => el.dataset.id);

  // Sync with DB first to ensure persistence on refresh
  const res = await apiCall('/api/cart/select_batch.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemIDs })
  });

  if (res?.success) {
    // Clear any existing "Buy Now" state
    window._buyNowProduct = null;
    sessionStorage.removeItem('souveniria_buynow');
    navigate('checkout');
  } else {
    showToast('Failed to sync selection', '✗');
  }
}

async function updateCartItem(itemID, quantity, is_selected) {
  const body = {itemID, quantity};
  if (is_selected !== undefined) body.is_selected = is_selected;
  if (quantity <= 0) { removeCartItem(itemID); return; }
  await apiCall('/api/cart/update.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  loadCart();
  updateCartBadge();
}

async function removeCartItem(itemID) {
  await apiCall('/api/cart/remove.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({itemID}) });
  loadCart();
  updateCartBadge();
  showToast('Item removed', '🗑');
}

function toggleCartEditMode() {
  isCartEditMode = !isCartEditMode;
  loadCart();
}
async function updateCartBadge() {
  if (!window.SOUVENIRIA?.isLoggedIn) return;
  const res = await apiCall('/api/cart/count.php');
  const count = parseInt(res?.data?.count || 0);
  renderBadge('#cart-badge-parent', 'cart-count', count);
}

function renderBadge(parentSelector, badgeId, count) {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;
  
  let badge = document.getElementById(badgeId);
  if (count > 0) {
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'badge';
      badge.id = badgeId;
      parent.appendChild(badge);
    }
    badge.textContent = count;
  } else {
    if (badge) badge.remove();
  }
}

/* ── PREMIUM CHECKOUT ENGINE ── */
window._deliveryMode = 'ship';
window._paymentMethod = 'card';
window._billingMode = 'same';
window._discountAmount = 0;

async function loadCheckout() {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }

  // Initialize checkout state (only if fresh load)
  if (!document.querySelector('.checkout-layout')) {
    window._deliveryMode = 'ship';
    window._shippingMethod = 'Standard';
    window._shippingMethodID = null;
    window._shippingCost = 0;
    window._billingMode = 'same';
    window._discountAmount = 0;
    window._coSubtotal = 0;

    const el = document.getElementById('checkout-content');
    
    // Restore "Buy Now" state if refreshed
    if (!window._buyNowProduct) {
      const saved = sessionStorage.getItem('souveniria_buynow');
      if (saved) {
        const data = JSON.parse(saved);
        if (Date.now() - data.timestamp < 1800000) {
          window._buyNowProduct = data.productID;
          window._buyNowQty = data.qty;
          window._buyNowVariant = data.variant;
          window._buyNowCustomText = data.customText;
          window._buyNowCustomFont = data.customFont;
          window._buyNowCustomColor = data.customColor;
          window._buyNowCustomSize = data.customSize;
          window._buyNowCustomDesign = data.customDesign;
        } else {
          sessionStorage.removeItem('souveniria_buynow');
        }
      }
    }

    el.innerHTML = `
      <div class="checkout-layout">
        <div class="checkout-left">
          <section class="checkout-section">
            <div class="checkout-label">CONTACT</div>
            <div class="form-group">
              <label class="checkout-label-small">Order Contact Email <span style="color:#e24a3a;">*</span></label>
              <input type="email" class="checkout-input" id="co-contact" placeholder="Email for order updates" value="${window.SOUVENIRIA.userEmail}">
            </div>
          </section>

          <section class="checkout-section">
            <div class="checkout-label">DELIVERY</div>
            <div class="delivery-toggles">
              <div class="delivery-btn active" id="btn-ship" onclick="setDelivery('ship')">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right:10px;"><rect x="1" y="3" width="15" height="13"/><polyline points="16 8 20 8 23 11 23 16 16 16"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                Ship
              </div>
              <div class="delivery-btn" id="btn-pickup" onclick="setDelivery('pickup')">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right:10px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                Pick Up
              </div>
            </div>
          </section>

          <section class="checkout-section" id="section-shipping">
            <div class="checkout-label">SHIPPING ADDRESS</div>
            <div class="form-row">
              <div class="form-group flex-1">
                <label class="checkout-label-small">First name <span style="color:#e24a3a;">*</span></label>
                <input type="text" class="checkout-input" id="co-first-name">
              </div>
              <div class="form-group flex-1">
                <label class="checkout-label-small">Last name <span style="color:#e24a3a;">*</span></label>
                <input type="text" class="checkout-input" id="co-last-name">
              </div>
            </div>
            <div class="form-group mt-15"><label class="checkout-label-small">Company (optional)</label><input type="text" class="checkout-input" id="co-company"></div>
            <div class="form-group mt-15"><label class="checkout-label-small">Address <span style="color:#e24a3a;">*</span></label><input type="text" class="checkout-input" id="co-address" placeholder="Room/Floor/Building/Street"></div>
            <div class="form-row mt-15">
              <div class="form-group flex-1"><label class="checkout-label-small">Region <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="co-region"></select></div>
              <div class="form-group flex-1"><label class="checkout-label-small">Province <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="co-province"></select></div>
            </div>
            <div class="form-row mt-15">
              <div class="form-group flex-1"><label class="checkout-label-small">City <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="co-city"></select></div>
              <div class="form-group flex-1"><label class="checkout-label-small">Barangay <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="co-barangay"></select></div>
            </div>
            <div class="form-row mt-15">
              <div class="form-group flex-1"><label class="checkout-label-small">Postal code <span style="color:#e24a3a;">*</span></label><input type="text" class="checkout-input" id="co-postal" placeholder="4 digits"></div>
              <div class="form-group flex-1"><label class="checkout-label-small">Phone</label><input type="text" class="checkout-input" id="co-phone" placeholder="09xxxxxxxxx"></div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;color:#8b7d6a;">
              <input type="checkbox" id="co-save-info"> <label for="co-save-info">Save this information for next time</label>
            </div>
          </section>

          <section class="checkout-section" id="section-pickup" style="display:none;">
            <div class="checkout-label">PICKUP LOCATION</div>
            <div class="method-card" onclick="selectPickupDetail('Ayala Malls Legazpi', this)" style="border:2px solid #5a4f2f;">
              <div class="method-info"><b>Souveniria Main Store</b><p>Ayala Malls Legazpi, Legazpi City</p></div>
              <div class="method-price">FREE</div>
            </div>
            <div class="method-card" onclick="selectPickupDetail('SM Naga', this)">
              <div class="method-info"><b>Souveniria Naga</b><p>SM City Naga, Naga City</p></div>
              <div class="method-price">FREE</div>
            </div>
          </section>

          <section class="checkout-section" id="section-shipping-methods">
            <div class="checkout-label">SHIPPING METHOD</div>
            <div id="shipping-methods-container">
              <div id="sm-loading-box" style="font-size:12px;color:var(--text-light);padding:10px;">Loading shipping methods...</div>
            </div>
          </section>

          <section class="checkout-section">
            <div class="checkout-label">PAYMENT</div>
            <div class="payment-cards">
              <div class="payment-card active" id="pay-card" onclick="setPayment('card')">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right:12px;"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                Online Payment / Card
              </div>
              <div class="payment-card" id="pay-cash" onclick="setPayment('cash')">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right:12px;"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><path d="M6 15h.01M10 15h.01"/></svg>
                Cash on Delivery
              </div>
            </div>
            <div id="payment-notice" style="margin-top:12px; padding:16px; background:#f5f2e8; border-radius:4px; font-size:12px; color:#8b7d6a;">
              All transactions are secure and encrypted. After clicking "Pay Now", you will be redirected to complete your purchase securely.
            </div>
          </section>

          <section id="section-customer-address" class="checkout-section" style="margin-top:20px;">
            <div class="checkout-label">CUSTOMER ADDRESS</div>
            <div id="customer-toggles-container">
              <div class="billing-card active" id="cust-same" onclick="setCustomerAddr('same')" style="margin-bottom:6px;">
                <input type="radio" checked name="customer"> Same as shipping address
              </div>
              <div class="billing-card" id="cust-diff" onclick="setCustomerAddr('diff')">
                <input type="radio" name="customer"> Use a different customer address
              </div>
            </div>
            <div id="customer-form" style="display:none; margin-top:12px; padding-top:12px; border-top:1px solid #dcd7c5;">
               <div class="checkout-label">CUSTOMER DETAILS</div>
               <div class="form-row mt-15">
                  <div class="form-group flex-1">
                    <label class="checkout-label-small">First name <span style="color:#e24a3a;">*</span></label>
                    <input type="text" class="checkout-input" id="cust-first-name">
                  </div>
                  <div class="form-group flex-1">
                    <label class="checkout-label-small">Last name <span style="color:#e24a3a;">*</span></label>
                    <input type="text" class="checkout-input" id="cust-last-name">
                  </div>
               </div>
               <div class="form-group mt-15"><label class="checkout-label-small">Company (optional)</label><input type="text" class="checkout-input" id="cust-company"></div>
               <div class="form-group mt-15"><label class="checkout-label-small">Address <span style="color:#e24a3a;">*</span></label><input type="text" class="checkout-input" id="cust-address" placeholder="Room/Floor/Building/Street"></div>
               <div class="form-row mt-15">
                  <div class="form-group flex-1"><label class="checkout-label-small">Region <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="cust-region"></select></div>
                  <div class="form-group flex-1"><label class="checkout-label-small">Province <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="cust-province"></select></div>
               </div>
               <div class="form-row mt-15">
                  <div class="form-group flex-1"><label class="checkout-label-small">City <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="cust-city"></select></div>
                  <div class="form-group flex-1"><label class="checkout-label-small">Barangay <span style="color:#e24a3a;">*</span></label><select class="checkout-input" id="cust-barangay"></select></div>
               </div>
               <div class="form-row mt-15">
                  <div class="form-group flex-1"><label class="checkout-label-small">Postal code <span style="color:#e24a3a;">*</span></label><input type="text" class="checkout-input" id="cust-postal" placeholder="4 digits"></div>
                  <div class="form-group flex-1"><label class="checkout-label-small">Phone <span style="color:#e24a3a;">*</span></label><input type="text" class="checkout-input" id="cust-phone" placeholder="09xxxxxxxxx"></div>
               </div>
            </div>
          </section>

          <section id="section-design-preview" class="checkout-section" style="margin-top:20px; display:none;">
            <div class="checkout-label">DESIGN PREVIEW</div>
            <div id="checkout-design-preview" style="margin-top:15px; display:flex; flex-direction:column; gap:16px;"></div>
          </section>

          <button class="pay-now-btn" onclick="placeOrder()" style="margin-top:20px;">PAY NOW</button>
        </div>

        <div class="checkout-right">
          <div class="order-summary-fixed">
            <div class="checkout-label">YOUR ORDER</div>
            <div id="os-items" style="max-height:400px; overflow-y:auto; margin-bottom:20px;"></div>
            
            <div style="margin-bottom:24px;">
              <label class="checkout-label-small" style="display:block; margin-bottom:8px;">Have a voucher?</label>
              <div style="display:flex; gap:8px;">
                <select class="checkout-input" id="co-voucher-select" onchange="applyVoucherDropdown()" style="margin-bottom:0; flex:1;">
                  <option value="">Select a voucher...</option>
                </select>
              </div>
              <div id="voucher-status" style="font-size:11px; margin-top:6px;"></div>
            </div>
            
            <div style="border-top:1px solid #eee; padding-top:16px;">
              <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px; color:#8b7d6a;">
                <span>Subtotal</span><span id="os-subtotal">₱0</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:13px; color:#8b7d6a;">
                <span style="display:flex; align-items:center; gap:6px;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7V8zM5.5 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18.5 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>
                  Courier
                </span>
                <span id="os-courier" style="font-weight:700; color:var(--primary);">Standard Shipping</span>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px; color:#8b7d6a;">
                <span>Shipping</span><span id="os-shipping">₱0</span>
              </div>
              <div id="os-discount-row" style="display:none; justify-content:space-between; margin-bottom:8px; font-size:13px; color:#5a7a2e;">
                <span>Discount</span><span id="os-discount">-₱0</span>
              </div>
              <div class="os-total-row">
                <span style="font-size:14px; font-weight:600;">Total</span>
                <div style="text-align:right;">
                  <span style="font-size:11px; color:#8b7d6a; margin-right:4px;">PHP</span>
                  <b id="os-total">₱0</b>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    initializeAddressCascades('co-');
    initializeAddressCascades('cust-');
    ['co-province', 'co-city', 'co-barangay'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => { updateOptimisticShipping(); loadShippingMethods(); });
    });
    setDelivery('ship');
    loadCheckoutVouchers();
  }

  await refreshCheckoutSummary();
}

async function refreshCheckoutSummary() {
  const isBuyNow = !!window._buyNowProduct;
  const itemsContainer = document.getElementById('os-items');
  if (!itemsContainer) return;

  if (isBuyNow) {
    const res = await apiCall(`/api/products/detail.php?id=${window._buyNowProduct}`);
    if (res?.success) {
      const p = res.data;
      const qty = window._buyNowQty || 1;
      const img = p.images?.[0]?.image_path ? `<img src="${BASE}/${p.images[0].image_path}" style="width:100%;height:100%;object-fit:cover;border-radius:4px;">` : '';
      const variant = p.variants?.find(v => v.variantID == window._buyNowVariant);
      const variantLabel = variant ? `${variant.variant_type}: ${variant.variant_label}` : 'Standard Edition';
      const maxStock = variant ? variant.stock : p.stock;

      const personalisation = `
        <div class="checkout-pers-info" style="font-size:11px; margin-top:8px; padding:8px; background:rgba(0,0,0,0.02); border-radius:4px; border-left:2px solid var(--olive);">
          ${window._buyNowCustomText ? `<div><b>Text:</b> ${window._buyNowCustomText}</div>` : ''}
          ${window._buyNowCustomFont ? `<div><b>Font:</b> ${window._buyNowCustomFont}</div>` : ''}
          ${window._buyNowCustomColor ? `<div><b>Color:</b> ${window._buyNowCustomColor}</div>` : ''}
          <div style="margin-top:4px;"><a href="#" style="color:var(--olive); font-weight:600; text-decoration:none;" onclick="openPersEdit('${window._buyNowProduct}', true); return false;">✎ Edit Details</a></div>
        </div>
      `;

      let unitPrice = Number(p.price);
      if (p.discount_percentage > 0) {
        unitPrice = unitPrice * (1 - (p.discount_percentage / 100));
      }

      itemsContainer.innerHTML = `
        <div class="os-item" data-description="${(p.description || '').replace(/"/g, '&quot;')}">
          <div class="os-item-img">${img}</div>
          <div class="os-item-details">
            <div class="os-item-name">${p.name}</div>
            <div class="os-item-variant">${variantLabel}</div>
            ${p.is_customizable ? personalisation : ''}
            <div class="os-qty-ctrl" style="display:flex; align-items:center; gap:10px; margin-top:8px;">
              <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; font-weight:600;">Qty</div>
              <div class="qty-selector small" style="transform:scale(0.85); transform-origin:left;">
                <button onclick="updateBuyNowQty(${qty - 1}, ${maxStock})">−</button>
                <span>${qty}</span>
                <button onclick="updateBuyNowQty(${qty + 1}, ${maxStock})">+</button>
              </div>
            </div>
          </div>
          <div class="os-item-price">₱${(unitPrice*qty).toLocaleString()}</div>
        </div>`;
      
      window._coSubtotal = unitPrice * qty;
      window._checkoutWeight = calculateItemWeightJS(p.categoryID, unitPrice) * qty;
      await loadShippingMethods();
      updateOrderTotals();
      updateCheckoutDesignPreview();
    }
  } else {
    const res = await apiCall('/api/cart/get.php');
    if (res?.success && res.data.items.length) {
      const selected = res.data.items.filter(i => Number(i.is_selected) === 1);
      itemsContainer.innerHTML = selected.map(i => {
        const img = i.primary_image ? `<img src="${BASE}/${i.primary_image}" style="width:100%;height:100%;object-fit:cover;border-radius:4px;">` : '';
        const personalisation = `
          <div class="checkout-pers-info" style="font-size:11px; margin-top:8px; padding:8px; background:rgba(0,0,0,0.02); border-radius:4px; border-left:2px solid var(--olive);">
            ${i.custom_text ? `<div><b>Text:</b> ${i.custom_text}</div>` : ''}
            ${i.custom_font ? `<div><b>Font:</b> ${i.custom_font}</div>` : ''}
            ${i.custom_color ? `<div><b>Color:</b> ${i.custom_color}</div>` : ''}
            <div style="margin-top:4px;"><a href="#" style="color:var(--olive); font-weight:600; text-decoration:none;" onclick="openPersEdit('${i.itemID}', false); return false;">✎ Edit Details</a></div>
          </div>
        `;
        const maxStock = i.variantID ? i.variant_stock : i.stock;
        return `
          <div class="os-item" data-description="${(i.description || '').replace(/"/g, '&quot;')}">
            <div class="os-item-img">${img}</div>
            <div class="os-item-details">
              <div class="os-item-name">${i.name}</div>
              <div class="os-item-variant">${i.variant_label ? i.variant_type + ': ' + i.variant_label : (i.category || 'Souvenir')}</div>
              ${i.is_customizable ? personalisation : ''}
              <div class="os-qty-ctrl" style="display:flex; align-items:center; gap:10px; margin-top:8px;">
                <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; font-weight:600;">Qty</div>
                <div class="qty-selector small" style="transform:scale(0.85); transform-origin:left;">
                  <button onclick="updateCheckoutCartQty('${i.itemID}', ${i.quantity - 1}, ${maxStock})">−</button>
                  <span>${i.quantity}</span>
                  <button onclick="updateCheckoutCartQty('${i.itemID}', ${i.quantity + 1}, ${maxStock})">+</button>
                </div>
              </div>
            </div>
            <div class="os-item-price">₱${Number(i.line_total).toLocaleString()}</div>
          </div>`;
      }).join('');
      
      window._coSubtotal = res.data.subtotal;
      window._checkoutWeight = selected.reduce((sum, i) => sum + (calculateItemWeightJS(i.categoryID, i.unit_price) * (i.quantity || 1)), 0);
      await loadShippingMethods();
      updateOrderTotals();
      updateCheckoutDesignPreview();
    }
  }
}

function updateCheckoutDesignPreview() {
  const container = document.getElementById('checkout-design-preview');
  const section = document.getElementById('section-design-preview');
  if (!container || !section) return;

  const items = Array.from(document.querySelectorAll('.os-item')).filter(el => el.querySelector('.checkout-pers-info'));
  
  if (items.length === 0) {
    section.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  section.style.display = 'block';

  const fontMap = {
    'Georgia': 'Georgia, serif',
    'Brush Script': "'Great Vibes', cursive",
    'Old English': "'UnifrakturMaguntia', serif",
    'Caveat': "'Caveat', cursive",
    'Cormorant': "'Cormorant Garamond', serif",
    'Montserrat': "'Montserrat', sans-serif",
    'Playfair': "'Playfair Display', serif"
  };

  container.innerHTML = items.map(el => {
    const name = el.querySelector('.os-item-name').textContent;
    const persEl = el.querySelector('.checkout-pers-info');
    const editLink = persEl.querySelector('a');
    const editOnClick = editLink ? editLink.getAttribute('onclick') : '';
    
    const textMatch = persEl.innerText.match(/Text:\s*(.*)/);
    const fontMatch = persEl.innerText.match(/Font:\s*(.*)/);
    const colorMatch = persEl.innerText.match(/Color:\s*(.*)/);
    
    const text = textMatch ? textMatch[1].trim() : '';
    const font = fontMatch ? fontMatch[1].trim() : 'Georgia';
    const color = colorMatch ? colorMatch[1].trim() : 'var(--text-dark)';
    const fontFamily = fontMap[font] || font;

    return `
      <div style="background:var(--white); border:1px solid var(--border); border-radius:12px; padding:20px; position:relative; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.03); transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
        <div style="font-size:9px; font-weight:800; color:var(--olive); text-transform:uppercase; letter-spacing:1px; margin-bottom:12px; border-bottom:1px solid rgba(0,0,0,0.05); padding-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
          <span>${name}</span>
          <button onclick="${editOnClick}" style="background:rgba(90,79,47,0.05); border:1px solid var(--border); padding:4px 10px; border-radius:4px; font-size:9px; color:var(--olive); cursor:pointer; font-weight:700; display:flex; align-items:center; gap:5px; transition: all 0.2s;" onmouseover="this.style.background='var(--olive)'; this.style.color='white';" onmouseout="this.style.background='rgba(90,79,47,0.05)'; this.style.color='var(--olive)';">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            EDIT
          </button>
        </div>
        <div style="min-height:80px; display:flex; align-items:center; justify-content:center; text-align:center; padding:10px; background:rgba(0,0,0,0.01); border-radius:8px;">
          ${text ? 
            `<span style="font-size:22px; font-family:${fontFamily}; color:${color}; line-height:1.2; word-break:break-word;">${text}</span>` : 
            `<div style="text-align:center;">
              <div style="font-size:11px; font-style:italic; color:var(--text-light); margin-bottom:4px;">Not yet text being add</div>
              <div style="font-size:9px; color:var(--olive); font-weight:600;">Click "EDIT" above to add your design</div>
             </div>`
          }
        </div>
      </div>
    `;
  }).join('');
}

async function openPersEdit(id, isBuyNow) {
  const modal = document.getElementById('modal-pers-edit');
  const body = document.getElementById('pers-edit-body');
  const saveBtn = document.getElementById('pers-save-btn');
  
  if (!modal || !body) return;

  // Load product data to get customization options
  let productID = id;
  let currentCustoms = {};

  if (isBuyNow) {
    productID = id;
    currentCustoms = {
      text: window._buyNowCustomText,
      font: window._buyNowCustomFont,
      color: window._buyNowCustomColor
    };
    selectedVariant = window._buyNowVariant;
  } else {
    // For cart items, 'id' is the itemID. Fetch cart item details to get productID and current personalization
    const cartRes = await apiCall('/api/cart/get.php');
    if (cartRes?.success) {
      const item = cartRes.data.items.find(i => i.itemID == id);
      if (item) {
        productID = item.productID;
        currentCustoms = {
          text: item.custom_text,
          font: item.custom_font,
          color: item.custom_color
        };
        selectedVariant = item.variantID;
      }
    }
  }

  const res = await apiCall(`/api/products/detail.php?id=${productID}`);
  if (!res?.success) return;
  const p = res.data;

  body.innerHTML = renderPersonalizationOptions(p);
  modal.style.display = 'flex';

  // Restore values in the UI - Scope to the modal body
  const input = body.querySelector('#custom-text');
  if (input) input.value = currentCustoms.text || '';

  // Select existing options
  if (currentCustoms.font) {
    const opt = body.querySelector(`.font-opt[data-font="${currentCustoms.font}"]`);
    if (opt) selectCustomOpt(opt, 'font');
  }
  if (currentCustoms.color) {
    const opt = body.querySelector(`.color-opt[data-color="${currentCustoms.color}"]`);
    if (opt) selectCustomOpt(opt, 'color');
  }

  updatePersPreview(input);

  saveBtn.onclick = async () => {
    const text = body.querySelector('#custom-text')?.value || '';
    const font = body.querySelector('.font-opt.active')?.dataset.font || '';
    const color = body.querySelector('.color-opt.active')?.dataset.color || '';

    if (isBuyNow) {
      window._buyNowCustomText = text;
      window._buyNowCustomFont = font;
      window._buyNowCustomColor = color;
      closePersEdit();
      await refreshCheckoutSummary();
    } else {
      const res = await apiCall('/api/cart/update_personalization.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemID: id,
          custom_text: text,
          custom_font: font,
          custom_color: color
        })
      });
      if (res?.success) {
        closePersEdit();
        await refreshCheckoutSummary();
      } else {
        showToast(res?.message || 'Failed to update personalization', '✗');
      }
    }
  };
}

function closePersEdit() {
  const modal = document.getElementById('modal-pers-edit');
  if (modal) modal.style.display = 'none';
}

function setDelivery(mode) {
  window._deliveryMode = mode;
  document.getElementById('btn-ship').classList.toggle('active', mode==='ship');
  document.getElementById('btn-pickup').classList.toggle('active', mode==='pickup');
  document.getElementById('section-shipping').style.display = mode==='ship'?'block':'none';
  document.getElementById('section-shipping-methods').style.display = mode==='ship'?'block':'none';
  document.getElementById('section-pickup').style.display = mode==='pickup'?'block':'none';
  
  // Update payment text based on mode
  const cashBtn = document.getElementById('pay-cash');
  if (cashBtn) {
    // Preserve SVG, change text
    const svg = cashBtn.querySelector('svg').outerHTML;
    cashBtn.innerHTML = svg + (mode === 'pickup' ? ' Cash on Pickup' : ' Cash on Delivery');
  }

  // Refinement: For pickup, only show customer address; for ship, hide it completely
  const customerToggles = document.getElementById('customer-toggles-container');
  const sectionCustomer = document.getElementById('section-customer-address');
  if(mode === 'pickup') {
    if (customerToggles) customerToggles.style.display = 'none';
    if (sectionCustomer) sectionCustomer.style.display = 'block';
    setCustomerAddr('diff'); // Force show customer form
    window._shippingCost = 0;
  } else {
    if (customerToggles) customerToggles.style.display = 'none';
    if (sectionCustomer) sectionCustomer.style.display = 'none';
    setCustomerAddr('same'); // Reset to same to bypass validation and association
    
    // Restore shipping cost when switching back to Ship
    if (window._allShippingMethods && window._allShippingMethods.length > 0) {
      const selected = window._allShippingMethods.find(m => m.methodID == window._shippingMethodID) || window._allShippingMethods[0];
      if (selected) {
        window._shippingMethod = selected.name;
        window._shippingMethodID = selected.id || selected.methodID;
        window._shippingCost = parseFloat(selected.estimated_fee || 0);
      }
    }
  }
  updateOrderTotals();
}

function updateOrderTotals(newSubtotal) {
  if (newSubtotal !== undefined) window._coSubtotal = newSubtotal;
  const sub = window._coSubtotal || 0;
  const ship = window._shippingCost || 0;
  const disc = window._discountAmount || 0;
  const total = Math.max(0, sub + ship - disc);

  document.getElementById('os-subtotal').textContent = `₱${sub.toLocaleString()}`;
  document.getElementById('os-shipping').textContent = `₱${ship.toLocaleString()}`;
  document.getElementById('os-total').textContent = `₱${total.toLocaleString()}`;
  
  if (disc > 0) {
    document.getElementById('os-discount-row').style.display = 'flex';
    document.getElementById('os-discount').textContent = `-₱${disc.toLocaleString()}`;
  } else {
    document.getElementById('os-discount-row').style.display = 'none';
  }
}

function setPayment(method) {
  window._paymentMethod = method;
  document.getElementById('pay-card').classList.toggle('active', method==='card');
  document.getElementById('pay-cash').classList.toggle('active', method==='cash');
  
  const notice = document.getElementById('payment-notice');
  if (method === 'card') {
    notice.textContent = 'All transactions are secure and encrypted. After clicking "Pay Now", you will be redirected to complete your purchase securely.';
  } else {
    notice.textContent = 'Please have the exact amount ready upon delivery to ensure a smooth transaction.';
  }
}

function setCustomerAddr(mode) {
  window._customerMode = mode;
  document.getElementById('cust-same').classList.toggle('active', mode==='same');
  document.getElementById('cust-diff').classList.toggle('active', mode==='diff');
  document.getElementById('cust-same').querySelector('input').checked = (mode==='same');
  document.getElementById('cust-diff').querySelector('input').checked = (mode==='diff');
  const customerForm = document.getElementById('customer-form');
  customerForm.style.display = mode==='diff'?'block':'none';
  if (mode === 'diff') initializeAddressCascades('cust-');
}

function selectShippingMethod(name, cost, el, id) {
  window._shippingMethod = name;
  window._shippingMethodID = id;
  window._shippingCost = cost;
  document.querySelectorAll('#section-shipping-methods .method-card').forEach(c => {
    c.style.border = '1px solid #dcd7c5';
    c.classList.remove('active-method');
  });
  el.style.border = '2px solid #5a4f2f';
  el.classList.add('active-method');
  document.getElementById('os-shipping').textContent = `₱${cost.toLocaleString()}`;
  document.getElementById('os-courier').textContent = name;
  updateOrderTotals();
}

async function loadShippingMethods() {
  const container = document.getElementById('shipping-methods-container');
  if (!container) return;
  
  const res = await apiCall('/api/shipping/methods.php');
  
  if (res?.success && res.data.length) {
    window._allShippingMethods = res.data;
    
    // Clear previous selection if not valid anymore or first load
    const stillExists = window._allShippingMethods.find(m => m.methodID == window._shippingMethodID);
    if (!stillExists || !window._shippingMethodID) {
      const first = res.data[0];
      window._shippingMethod = first.name;
      window._shippingMethodID = first.methodID;
      window._shippingCost = parseFloat(first.estimated_fee || 0);
    }
    
    renderShippingMethods();
  } else {
    container.innerHTML = '<div style="font-size:12px;color:#e24a3a;">Failed to load shipping methods.</div>';
  }
}

function renderShippingMethods() {
  const container = document.getElementById('shipping-methods-container');
  if (!container || !window._allShippingMethods) return;
  
    container.innerHTML = window._allShippingMethods.map((m, idx) => {
    const cost = parseFloat(m.estimated_fee || 0);
    
    const isFirst = idx === 0;
    // Auto-select first method if none selected
    if (isFirst && !window._shippingMethodID) {
      window._shippingMethod = m.name;
      window._shippingMethodID = m.methodID;
      window._shippingCost = cost;
    }

    const isActive = window._shippingMethodID == m.methodID;
    const border = isActive ? '2px solid #5a4f2f' : '1px solid #dcd7c5';
    
    return `
      <div class="method-card ${isActive?'active-method':''}" onclick="selectShippingMethod('${m.name}', ${cost}, this, '${m.methodID}')" style="border:${border}; padding: 15px; margin-bottom:10px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; cursor:pointer; background: ${isActive?'#fdfbf7':'#fff'};">
        <div class="method-info">
          <b style="color: var(--text-dark); font-size:14px;">${m.name}</b>
          <div style="font-size:11px; color:var(--primary); font-weight:600; margin-top:2px;">${m.estimated_days || ''}</div>
          <div style="font-size:11px; color:var(--text-mid); margin-top:5px; line-height:1.4;">${m.description || ''}</div>
          ${cost === 0 ? '<div style="color:#2ecc71; font-size:10px; font-weight:700; margin-top:8px; text-transform:uppercase;">Free Shipping Threshold Reached</div>' : ''}
        </div>
        <div class="method-price" style="font-weight: 700; color: ${cost===0?'#2ecc71':'var(--text-dark)'}; font-size:15px; font-family:\'Inter\',sans-serif;">
          ${cost === 0 ? 'FREE' : '₱' + cost.toLocaleString()}
        </div>
      </div>`;
  }).join('');

  // Sync display with selected
  const activeCost = window._shippingCost || 0;
  document.getElementById('os-shipping').textContent = `₱${activeCost.toLocaleString()}`;
  document.getElementById('os-courier').textContent = window._shippingMethod || 'Standard Shipping';
  updateOrderTotals();
}

/* ── INSTANT (OPTIMISTIC) SHIPPING LOGIC ── */
function calculateItemWeightJS(cat, price) {
  const base = { 1: 350, 2: 750, 3: 200, 4: 550, 5: 50 }[cat] || 200;
  return base + (Math.floor(price / 500) * 50);
}

function updateOptimisticShipping() {
  loadShippingMethods();
}

function selectPickupDetail(point, el) {
  window._pickupPoint = point;
  document.querySelectorAll('#section-pickup .method-card').forEach(c => c.style.border = '1px solid #dcd7c5');
  el.style.border = '2px solid #5a4f2f';
}

async function loadCheckoutVouchers() {
  const el = document.getElementById('co-voucher-select');
  if (!el) return;
  
  const res = await apiCall('/api/vouchers/my_vouchers.php');
  if (res?.success && res.data.length > 0) {
    el.innerHTML = '<option value="">Select a voucher...</option>' + 
      res.data.map(v => `<option value="${v.code}" data-id="${v.voucherID}">${v.code} - ${v.name}</option>`).join('');
  } else {
    el.innerHTML = '<option value="">No vouchers available</option>';
  }
}

async function applyVoucherDropdown() {
  const select = document.getElementById('co-voucher-select');
  const code = select.value;
  const statusEl = document.getElementById('voucher-status');
  
  if (!code) {
    window._discountAmount = 0;
    statusEl.innerHTML = '';
    document.getElementById('os-discount-row').style.display = 'none';
    updateOrderTotals();
    return;
  }

  const res = await apiCall(`/api/vouchers/validate.php?code=${code}`);
  if (res?.success) {
    const v = res.data;
    const sub = parseFloat(document.getElementById('os-subtotal').textContent.replace(/[₱,]/g,''));
    window._discountAmount = v.voucher_type === 'Item Percentage' ? sub*(v.discount_value/100) : v.discount_value;
    statusEl.innerHTML = `<span style="color:#4a8250;">✓ ${v.name}: -₱${window._discountAmount.toLocaleString()}</span>`;
    document.getElementById('os-discount-row').style.display = 'flex';
    document.getElementById('os-discount').textContent = `-₱${window._discountAmount.toLocaleString()}`;
    updateOrderTotals();
  } else {
    statusEl.innerHTML = `<span style="color:var(--accent);">${res?.message || 'Invalid voucher'}</span>`;
    window._discountAmount = 0;
    updateOrderTotals();
  }
}


function copyToClipboard(text) {
  navigator.clipboard.writeText(text);
  showToast('Code copied!', '📋');
}

// Checkout Quantity Management
async function updateBuyNowQty(newQty, maxStock = null) {
  if (newQty < 1) return;
  if (maxStock !== null && newQty > maxStock) {
    showToast('Cannot exceed available stock', '!');
    return;
  }
  window._buyNowQty = newQty;
  // Sync with session storage
  const saved = sessionStorage.getItem('souveniria_buynow');
  if (saved) {
    const data = JSON.parse(saved);
    data.qty = newQty;
    sessionStorage.setItem('souveniria_buynow', JSON.stringify(data));
  }
  refreshCheckoutSummary();
}

async function updateCheckoutCartQty(itemID, newQty, maxStock = null) {
  if (newQty < 1) return;
  if (maxStock !== null && newQty > maxStock) {
    showToast('Cannot exceed available stock', '!');
    return;
  }
  await apiCall('/api/cart/update.php', { 
    method:'POST', 
    headers:{'Content-Type':'application/json'}, 
    body:JSON.stringify({ itemID, quantity: newQty }) 
  });
  refreshCheckoutSummary();
}


/* Removed redundant address logic cascade */

async function placeOrder() {
  console.log('[SOUVENIRIA] placeOrder triggered');
  const btn = document.querySelector('.pay-now-btn');
  const originalText = btn.textContent;
  
  // Helper to validate and "point" directly
  const validateField = (id, label, regex = null, patternMsg = '') => {
    const el = document.getElementById(id);
    if (!el) return true;
    const val = el.value.trim();
    if (!val || val === '' || val === 'Select') {
      window.scrollTo({ top: el.offsetTop - 100, behavior: 'smooth' });
      el.focus();
      el.classList.add('input-error');
      showToast(`${label} is required`, '!');
      setTimeout(() => el.classList.remove('input-error'), 3000);
      return false;
    }
    if (regex && !regex.test(val)) {
      window.scrollTo({ top: el.offsetTop - 100, behavior: 'smooth' });
      el.focus();
      el.classList.add('input-error');
      showToast(patternMsg || `Invalid ${label} format`, '!');
      setTimeout(() => el.classList.remove('input-error'), 3000);
      return false;
    }
    return true;
  };

  // 1. Only Email is strictly required for all modes
  if (!validateField('co-contact', 'Email Address', /^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address')) return;

  // 2. Strict Shipping Validation (Only if Delivery is selected)
  if (window._deliveryMode === 'ship') {
    if (!validateField('co-phone', 'Phone Number', /^(09|\+639)\d{9}$/, 'Please enter a valid mobile number')) return;
    if (!validateField('co-first-name', 'First Name')) return;
    if (!validateField('co-last-name', 'Last Name')) return;
    if (!validateField('co-address', 'Address')) return;
    if (!validateField('co-region', 'Region')) return;
    if (!validateField('co-province', 'Province')) return;
    if (!validateField('co-city', 'City')) return;
    if (!validateField('co-barangay', 'Barangay')) return;
    if (!validateField('co-postal', 'Postal code', /^\d{4}$/, 'Postal code must be 4 digits')) return;
    if (!validateField('co-phone', 'Phone Number', /^(09|\+639)\d{9}$/, 'Valid 11-digit mobile number starting with 09')) return;
  }

  // 3. Conditional Customer Address Validation
  if (window._customerMode === 'diff') {
     if (!validateField('cust-first-name', 'Customer First Name')) return;
     if (!validateField('cust-last-name', 'Customer Last Name')) return;
     if (!validateField('cust-address', 'Customer Address')) return;
     if (!validateField('cust-region', 'Customer Region')) return;
     if (!validateField('cust-province', 'Customer Province')) return;
     if (!validateField('cust-city', 'Customer City')) return;
     if (!validateField('cust-barangay', 'Customer Barangay')) return;
     if (!validateField('cust-postal', 'Customer Postal code', /^\d{4}$/, 'Customer Postal code must be 4 digits')) return;
     if (!validateField('cust-phone', 'Customer Phone Number', /^(09|\+639)\d{9}$/, 'Valid 11-digit Customer mobile number starting with 09')) return;
  }

  // 3. Exec Order creation (Gather details for rich confirmation)
  const items = Array.from(document.querySelectorAll('.os-item')).map(el => {
    const persEl = el.querySelector('.checkout-pers-info');
    let persDetails = '';
    if (persEl) {
      // Clone and remove the "Edit Details" link for the confirmation view
      const clone = persEl.cloneNode(true);
      const editLink = clone.querySelector('a');
      if (editLink) editLink.remove();
      persDetails = clone.innerHTML;
    }

    const textMatch = persEl ? persEl.innerText.match(/Text:\s*(.*)/) : null;
    const fontMatch = persEl ? persEl.innerText.match(/Font:\s*(.*)/) : null;
    const colorMatch = persEl ? persEl.innerText.match(/Color:\s*(.*)/) : null;
    
    const rawText = textMatch ? textMatch[1].trim() : '';
    const rawFont = fontMatch ? fontMatch[1].trim() : 'Georgia';
    const rawColor = colorMatch ? colorMatch[1].trim() : 'var(--text-dark)';

    const fontMap = {
      'Georgia': 'Georgia, serif',
      'Brush Script': "'Great Vibes', cursive",
      'Old English': "'UnifrakturMaguntia', serif",
      'Caveat': "'Caveat', cursive",
      'Cormorant': "'Cormorant Garamond', serif",
      'Montserrat': "'Montserrat', sans-serif",
      'Playfair': "'Playfair Display', serif"
    };
    const fontFamily = fontMap[rawFont] || rawFont;

    return {
      name: el.querySelector('.os-item-name').textContent,
      variant: el.querySelector('.os-item-variant').textContent,
      img: el.querySelector('.os-item-img img').src,
      qty: el.querySelector('.qty-selector span').textContent,
      price: el.querySelector('.os-item-price').textContent,
      desc: el.dataset.description || '',
      isCustom: !!persEl,
      persHtml: persDetails,
      hasText: rawText.length > 0,
      previewText: rawText,
      previewFont: fontFamily,
      previewColor: rawColor
    };
  });

  // NEW: Validate that all customizable items have provided text
  const missingTextItem = items.find(i => i.isCustom && !i.hasText);
  if (missingTextItem) {
    showToast(`Please provide personalization text for "${missingTextItem.name}"`, '!');
    // Highlight the item in the summary
    const itemEl = Array.from(document.querySelectorAll('.os-item')).find(el => el.querySelector('.os-item-name').textContent === missingTextItem.name);
    if (itemEl) {
      itemEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      itemEl.style.border = '1px solid var(--accent)';
      setTimeout(() => itemEl.style.border = 'none', 3000);
    }
    return;
  }

  const isCustomizableOrder = items.some(i => i.isCustom);

  const itemsHtml = items.map(i => `
    <div class="co-confirm-item" style="display:flex; justify-content:space-between; align-items:flex-start; gap:16px; padding:16px 0; border-bottom:1px solid rgba(0,0,0,0.05);">
      <div style="display:flex; align-items:start; gap:15px; flex:1;">
        <div class="co-confirm-img" style="width:65px; height:70px; border-radius:6px; overflow:hidden; border:1px solid #eee; flex-shrink:0; box-shadow:0 2px 8px rgba(0,0,0,0.05);">
          <img src="${i.img}" style="width:100%; height:100%; object-fit:cover;">
        </div>
        <div class="co-confirm-details">
          <div class="co-confirm-name" style="font-size:14px; font-weight:700; color:var(--dark-olive); line-height:1.2;">${i.name}</div>
          <div class="co-confirm-variant" style="font-size:11px; color:var(--olive); margin-top:3px; font-weight:600;">${i.variant}</div>
          <div style="font-size:11px; color:var(--text-light); margin-top:2px;">Qty: ${i.qty}</div>
          ${i.isCustom ? `
            <div style="margin-top:10px; padding:12px; background:#f9f8f4; border-left:3px solid var(--accent); border-radius:4px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
              <div style="font-size:9px; text-transform:uppercase; font-weight:800; color:var(--accent); letter-spacing:1px; margin-bottom:8px;">Customization Preview</div>
              <div style="font-size:18px; color:${i.previewColor}; font-family:${i.previewFont}; margin-bottom:8px; line-height:1.2; word-break:break-word;">${i.previewText}</div>
              <div style="font-size:10px; color:var(--text-mid); border-top:1px solid rgba(0,0,0,0.05); padding-top:6px;">
                ${i.persHtml}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
      <div style="text-align:right; font-weight:700; color:var(--dark-olive); font-size:14px; white-space:nowrap; padding-top:2px;">
        ${i.price}
      </div>
    </div>
  `).join('');

  const totalHtml = `
    <div style="margin-top:20px; padding:20px; background:var(--cream); border-radius:8px; display:flex; justify-content:space-between; align-items:center; border:1px solid var(--border);">
      <div>
        <div style="font-size:10px; color:var(--text-light); text-transform:uppercase; font-weight:700; letter-spacing:1px;">Amount to Pay</div>
        <div style="font-size:11px; color:var(--olive); margin-top:2px;">(Includes Shipping & Discounts)</div>
      </div>
      <span style="font-size:22px; font-weight:800; color:var(--dark-olive);">${document.getElementById('os-total').textContent}</span>
    </div>
  `;

  const richContent = `
    <div style="text-align:center; margin-bottom:24px;">
      <div style="display:inline-flex; align-items:center; justify-content:center; width:48px; height:48px; background:rgba(90,79,47,0.1); border-radius:50%; margin-bottom:12px;">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--dark-olive)" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      </div>
      <h3 style="font-family:'Georgia',serif; font-size:20px; color:var(--dark-olive); margin:0;">${isCustomizableOrder ? 'Review Customization' : 'Confirm Order Details'}</h3>
      <p style="font-size:13px; color:var(--text-mid); margin-top:8px;">${isCustomizableOrder ? 'Please verify your personalization choices before we proceed to payment.' : 'Almost there! Please review your order items and total below.'}</p>
    </div>
    <div class="co-confirmation-summary" style="max-height:400px; overflow-y:auto; padding-right:8px; margin-bottom:10px;">
      ${itemsHtml}
    </div>
    ${totalHtml}
  `;

  showConfirmModal(isCustomizableOrder ? 'Final Confirmation' : 'Order Summary', richContent, async () => {
    const fName = document.getElementById('co-first-name')?.value.trim() || '';
    const lName = document.getElementById('co-last-name')?.value.trim() || '';
    const fullName = (fName + ' ' + lName).trim();

    if (window._paymentMethod === 'card') {
      // Populate Payment Verification Modal with Product Images
      const summaryEl = document.getElementById('mv-product-summary');
      const itemsHtml = Array.from(document.querySelectorAll('.os-item-img img')).map(img => `
        <div style="width:50px; height:50px; flex-shrink:0; border-radius:6px; overflow:hidden; border:1px solid #eee;">
          <img src="${img.src}" style="width:100%; height:100%; object-fit:cover;">
        </div>
      `).join('');
      if (summaryEl) summaryEl.innerHTML = itemsHtml;
      
      openModal('modal-payment-verify');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Processing...';
    try {
      await submitOrderFinal();
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  });
}

async function confirmPaymentVerification() {
  console.log('[SOUVENIRIA] confirmPaymentVerification triggered');
  const btn = document.querySelector('#modal-payment-verify .btn-primary');
  const proofFile = document.getElementById('mv-payment-proof')?.files[0];
  const refNum = document.getElementById('mv-payment-ref')?.value.trim();

  if (!proofFile) {
    showToast('Please upload your payment screenshot','✗');
    return;
  }
  if (!refNum) {
    showToast('Please enter the reference number','✗');
    return;
  }

  // Loading indicator for modal button
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Verifying...';

  try {
    await submitOrderFinal(proofFile, refNum);
    closeAllModals();
  } catch (err) {
    console.error('[SOUVENIRIA] Error in Payment Verification:', err);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

async function submitOrderFinal(proofFile = null, refNum = '') {
  console.log('[SOUVENIRIA] Executing submitOrderFinal');
  // Scrape validated data carefully
  const contact = document.getElementById('co-contact')?.value.trim();
  const fName = document.getElementById('co-first-name')?.value.trim() || '';
  const lName = document.getElementById('co-last-name')?.value.trim() || '';
  const phone = document.getElementById('co-phone')?.value.trim();
  const fullName = (fName + ' ' + lName).trim() || contact;

  const shippingData = {
    first_name: document.getElementById('co-first-name')?.value.trim(),
    last_name: document.getElementById('co-last-name')?.value.trim(),
    email: contact,
    phone: phone,
    company: document.getElementById('co-company')?.value.trim(),
    region: document.getElementById('co-region')?.value,
    province: document.getElementById('co-province')?.value,
    city_municipality: document.getElementById('co-city')?.value,
    barangay: document.getElementById('co-barangay')?.value,
    home_address: document.getElementById('co-address')?.value,
    postal_code: document.getElementById('co-postal')?.value.trim()
  };

  const customerData = window._customerMode === 'same' ? shippingData : {
    first_name: document.getElementById('cust-first-name')?.value.trim(),
    last_name: document.getElementById('cust-last-name')?.value.trim(),
    email: contact, // Default to order email unless you want a specific cust-email field
    phone: document.getElementById('cust-phone')?.value.trim() || phone,
    company: document.getElementById('cust-company')?.value.trim(),
    region: document.getElementById('cust-region')?.value,
    province: document.getElementById('cust-province')?.value,
    city_municipality: document.getElementById('cust-city')?.value,
    barangay: document.getElementById('cust-barangay')?.value,
    home_address: document.getElementById('cust-address')?.value,
    postal_code: document.getElementById('cust-postal')?.value.trim()
  };

  const pickupIdMap = { 'Ayala Malls Legazpi': 1, 'SM Naga': 2 };
  const pickupId = pickupIdMap[window._pickupPoint] || 1;

  // Prepare Payload
  const formData = new FormData();
  const payMethod = (window._paymentMethod === 'cash') ? (window._deliveryMode === 'pickup' ? 'COP' : 'COD') : 'GCash';
  formData.append('payment_method', payMethod);
  formData.append('order_mode', window._deliveryMode === 'ship' ? 'Delivery' : 'Pickup');
  formData.append('voucher_code', document.getElementById('co-voucher-select')?.value || '');
  formData.append('email', contact);
  formData.append('full_name', fullName);
  formData.append('contact_number', phone);
  formData.append('pickup_point_id', pickupId);
  formData.append('pickup_point', window._pickupPoint || '');
  formData.append('is_customer_same', window._customerMode === 'same' ? '1' : '0');
  formData.append('save_info', document.getElementById('co-save-info')?.checked ? '1' : '0');
  formData.append('shipping_method_id', window._shippingMethodID || 0);
  formData.append('shipping_fee', window._shippingCost || 0);
  formData.append('shipping', JSON.stringify(shippingData));
  formData.append('customer_addr', JSON.stringify(customerData));

  // Add Proof and Reference
  if (proofFile) formData.append('payment_proof', proofFile);
  if (refNum) formData.append('payment_reference', refNum);

  let url;
  if (window._buyNowProduct) {
    url = '/api/checkout/direct.php';
    formData.append('productID', window._buyNowProduct);
    formData.append('quantity', window._buyNowQty || 1);
    if (window._buyNowVariant) formData.append('variantID', window._buyNowVariant);
    if (window._buyNowCustomText) formData.append('custom_text', window._buyNowCustomText);
    if (window._buyNowCustomFont) formData.append('custom_font', window._buyNowCustomFont);
    if (window._buyNowCustomColor) formData.append('custom_color', window._buyNowCustomColor);
  } else {
    url = '/api/checkout/cart.php';
  }

  const res = await apiCall(url, { method:'POST', body: formData });
  if (res?.success) {
    window._buyNowProduct = null;
    window._buyNowQty = 1;
    window._buyNowVariant = null;
    window._buyNowCustomText = null;
    window._buyNowCustomFont = null;
    sessionStorage.removeItem('souveniria_buynow');
    
    // Success Enrichment: Display correct reference and total
    document.getElementById('confirm-ref').textContent = `Reference: ${res.data.order_reference}`;
    document.getElementById('confirm-total').textContent = `Total: ₱${Number(res.data.total_amount || 0).toLocaleString()}`;
    
    // Clear Local Cart State (Ensure real e-commerce behavior)
    updateCartBadge();
    updateNotificationBadge();
    
    // Background Courier Auto-Transition Cron Trigger
    fetch(BASE + '/api/orders/courier_cron.php').catch(e => {});

    navigate('order-confirmation');
  } else {
    showToast(res?.message || 'Order failed', '✗');
    throw new Error(res?.message || 'Order failed');
  }
}

/* ── WISHLIST ── */
async function loadWishlist() {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }
  const res = await apiCall('/api/wishlist/get.php');
  const el = document.getElementById('wishlist-content');
  if (!res?.success || !res.data.length) {
    el.innerHTML = '<div class="nothing-follows" style="padding:40px;">Your wishlist is empty</div>';
    return;
  }
  el.innerHTML = '<div class="product-grid-4">' + res.data.map(p => {
    const img = p.primary_image ? `<img src="${BASE}/${p.primary_image}" style="width:100%;height:100%;object-fit:cover;">` : '';
    return `<div class="product-card" style="position:relative;">
      <button class="wish-heart active" onclick="event.stopPropagation();removeWishlist('${p.productID}')">♥</button>
      <div class="product-img" onclick="navigate('product-detail','${p.productID}')" style="cursor:pointer;">${img}</div>
      <div class="product-info"><h4>${p.name}</h4><div class="price">₱${Number(p.price).toLocaleString()}</div></div>
    </div>`;
  }).join('') + '</div>';
}

async function toggleWishlist(productID, btn) {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }
  const res = await apiCall('/api/wishlist/add.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({productID}) });
  
  if (!btn && currentPage === 'product-detail' && currentProduct?.productID === productID) {
      btn = document.querySelector('.btn-wishlist');
  }

  if (res?.success) { 
      showToast('Added to wishlist', '♥'); 
      if(btn) btn.innerHTML = '♥ Wishlisted'; 
  }
  else if (res?.message === 'Already in wishlist') { 
      await removeWishlist(productID, btn); 
  }
}

async function removeWishlist(productID, btn = null) {
  await apiCall('/api/wishlist/remove.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({productID}) });
  showToast('Removed from wishlist', '♡');
  
  if (!btn && currentPage === 'product-detail' && currentProduct?.productID === productID) {
      btn = document.querySelector('.btn-wishlist');
  }
  if (btn) btn.innerHTML = '♡ Wishlist';

  if (currentPage === 'wishlist') loadWishlist();
}

/* ── ACCOUNT ── */
let _profileData = null;

async function loadAccount() {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }
  const el = document.getElementById('account-content');
  el.innerHTML = `<div style="text-align:center;padding:100px;color:var(--text-light);font-size:14px;font-style:italic;">Loading your profile...</div>`;

  // Fetch profile data
  const profileRes = await apiCall('/api/auth/profile.php');
  if (!profileRes?.success) {
    el.innerHTML = `<div style="text-align:center;padding:100px;color:var(--text-mid);font-size:14px;">Could not load profile. <a href="#" onclick="logout()" style="color:var(--dark-olive);text-decoration:underline;">Please log in again.</a></div>`;
    return;
  }
  
  _profileData = profileRes.data;
  const p = _profileData;
  const initials = (p.name || window.SOUVENIRIA.userName || 'U').charAt(0).toUpperCase();
  const address = [p.barangay, p.city_municipality, p.province].filter(Boolean).join(', ') || 'Not set';

  const avatarContent = p.photo 
    ? `<img src="${BASE}/${p.photo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">` 
    : `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:10px;text-align:center;">
         <div style="font-size:32px;line-height:1;">${initials}</div>
         <div style="font-size:8.5px;text-transform:uppercase;margin-top:6px;color:var(--text-light);font-family:'Segoe UI',sans-serif;letter-spacing:0.5px;font-weight:600;">Upload Profile Picture</div>
       </div>`;

  el.innerHTML = `
    <div class="acct-layout">
      <!-- Profile Card -->
      <div class="acct-profile-card">
        <div class="acct-avatar-box">
          <div class="acct-avatar" onclick="${p.photo ? 'openPhotoMenu()' : "document.getElementById('profile-photo-input').click()"}" style="cursor:pointer;position:relative;overflow:hidden;" title="${p.photo ? 'Manage photo' : 'Upload photo'}">
            <div id="profile-avatar-display" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">${avatarContent}</div>
            <div class="avatar-edit-overlay">${p.photo ? 'Edit' : 'Upload'}</div>
          </div>
          <input type="file" id="profile-photo-input" style="display:none;" accept="image/jpeg,image/png,image/webp" onchange="uploadProfilePhoto(this)">
          <div style="font-family:'Georgia',serif;font-size:16px;color:var(--dark-olive);font-weight:700;text-align:center;">${p.name || window.SOUVENIRIA.userName}</div>
          <div style="text-align:center;"><span class="acct-type-badge">${p.customer_type || 'New Member'}</span></div>
        </div>
        <div>
          <div style="font-family:'Georgia',serif;font-size:20px;color:var(--dark-olive);font-weight:700;border-bottom:1px solid var(--border);padding-bottom:10px;margin-bottom:10px;letter-spacing:1px;">Identification Details</div>
          <div class="acct-info-grid">
            <div class="acct-info-row">
              <span class="acct-info-label">Email Address</span>
              <span class="acct-info-val">${p.email || '—'}</span>
            </div>
            <div class="acct-info-row">
              <span class="acct-info-label">Contact Number</span>
              <span class="acct-info-val">${p.contact_number || '—'}</span>
            </div>
            <div class="acct-info-row" style="grid-column: span 2;">
              <span class="acct-info-label">Registered Address</span>
              <span class="acct-info-val">${address}</span>
            </div>
          </div>
        </div>
        <div class="acct-header-actions">
          <button class="acct-edit-btn" onclick="openEditProfile()">Edit Details</button>
          <button class="logout-btn-card" onclick="logout()">Logout</button>
        </div>
      </div>

      <!-- My Purchases -->
      <div class="acct-section-title">My Purchases</div>
      <div class="purchase-tabs">
        <button class="purchase-tab active" id="ptab-orders"    onclick="switchPurchaseTab('orders',this)">Orders</button>
        <button class="purchase-tab" id="ptab-received"  onclick="switchPurchaseTab('received',this)">Received Orders</button>
        <button class="purchase-tab" id="ptab-refunded"  onclick="switchPurchaseTab('refunded',this)">Refunded Orders</button>
        <button class="purchase-tab" id="ptab-cancelled" onclick="switchPurchaseTab('cancelled',this)">Cancelled Orders</button>
        <button class="purchase-tab" id="ptab-to-rate"   onclick="switchPurchaseTab('to-rate',this)">To Rate</button>
        <button class="purchase-tab" id="ptab-history"   onclick="switchPurchaseTab('history',this)">Order History</button>
        <button class="purchase-tab" id="ptab-inquiries" onclick="switchPurchaseTab('inquiries',this)">My Inquiries</button>
      </div>

      <div style="font-family:'Georgia',serif;font-size:24px;color:var(--text-dark);font-weight:700;text-align:center;margin:30px 0 20px;" id="purchase-title">Orders</div>

      <div style="background:var(--white); border:1px solid var(--border); box-shadow:0 4px 15px rgba(0,0,0,0.04); border-radius:15px; padding:30px; margin-bottom:40px; transition:transform 0.3s, box-shadow 0.3s;" onmouseover="this.style.boxShadow='0 8px 25px rgba(0,0,0,0.08)'; this.style.transform='translateY(-3px)';" onmouseout="this.style.boxShadow='0 4px 15px rgba(0,0,0,0.04)'; this.style.transform='translateY(0)';">
        <div class="order-searchbar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:relative;left:30px;z-index:2;color:var(--text-mid);"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input type="text" id="order-search-input" placeholder="Search orders by product name..." oninput="filterOrderRows(this.value)" style="padding-left:40px; border-radius:8px; background:#fff;">
          <div style="margin-left:15px;">
            <select id="order-sort" onchange="sortOrderRows(this.value)" style="font-size:12px; color:var(--text-mid); border:none; background:transparent; outline:none; cursor:pointer;">
              <option value="recent">Sort by: Date ▼</option>
              <option value="oldest">Sort by: Date ▲</option>
              <option value="high">Price: High to Low</option>
              <option value="low">Price: Low to High</option>
              <option value="received">Type: Received First</option>
              <option value="refunded">Type: Refunded First</option>
              <option value="cancelled">Type: Cancelled First</option>
            </select>
          </div>
        </div>
        <div id="purchase-panel">
          <div style="text-align:center;padding:32px;color:var(--text-light);font-size:13px;font-style:italic;">Loading...</div>
        </div>
        <div style="text-align:center; padding-top:20px; border-top:1px solid #d4cba7; margin-top:20px; font-family:'Georgia',serif; font-size:14px; font-weight:700; color:var(--text-mid);">
          ——— Nothing to follow ———
        </div>
      </div>

      <!-- My Wallet -->
      <div class="wallet-section">
        <div class="acct-section-title">My Wallet</div>
        <div class="wallet-btn-group">
          <button class="wallet-tab-btn active" id="wtab-vouchers" onclick="switchWalletTab('vouchers',this)">Vouchers</button>
        </div>
        <div id="wallet-panel">
          <div style="text-align:center;padding:32px;color:var(--text-light);font-size:13px;font-style:italic;">Loading wallet...</div>
        </div>
      </div>
    </div>`;

  await loadPurchaseOrders('');
  await loadMyVouchersWallet();
}


function openPhotoMenu() {
  const container = document.getElementById('remove-photo-btn-container');
  if (container && _profileData) {
    container.innerHTML = _profileData.photo 
      ? `<button class="btn-danger-outline" style="width:100%;margin-bottom:10px;" onclick="removeProfilePhoto()">Remove Current Photo</button>` 
      : '';
  }
  document.getElementById('photo-overlay').classList.add('show');
}

function openEditProfile() {
  if (_profileData) {
    document.getElementById('ep-name').value = _profileData.name || '';
    document.getElementById('ep-contact').value = _profileData.contact_number || '';
    
    document.getElementById('ep-overlay').classList.add('show');
    
    // Initialize address cascades with current profile data
    initializeAddressCascades('ep-', {
      region: _profileData.region || '',
      province: _profileData.province || '',
      city: _profileData.city_municipality || '',
      barangay: _profileData.barangay || ''
    });
  }
}

function closeEditProfile() {
  document.getElementById('ep-overlay').classList.remove('show');
}

function saveProfile() {
  showConfirmModal('Save Changes', 'Are you sure you want to update your profile details?', executeSaveProfile);
}

async function executeSaveProfile() {
  const body = {
    name: document.getElementById('ep-name').value.trim(),
    contact_number: document.getElementById('ep-contact').value.trim(),
    region: document.getElementById('ep-region').value,
    province: document.getElementById('ep-province').value,
    city_municipality: document.getElementById('ep-city').value,
    barangay: document.getElementById('ep-barangay').value
  };
  const res = await apiCall('/api/auth/update_profile.php', {
    method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
  });
  if (res?.success) {
    showToast('Profile updated!', '✓');
    closeEditProfile();
    window.SOUVENIRIA.userName = body.name;
    loadAccount(); // refresh
  } else {
    showToast(res?.message || 'Update failed', '✗');
  }
}

async function uploadProfilePhoto(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  
  showConfirmModal('Upload Photo', 'Are you sure you want to set this as your profile picture?', async () => {
    const formData = new FormData();
    formData.append('photo', file);

    const res = await fetch(`${BASE}/api/auth/upload_photo.php`, {
      method: 'POST',
      body: formData
    }).then(r => r.json());

    if (res?.success) {
      showToast('Photo updated!', '✓');
      loadAccount(); // Full refresh to update all references
    } else {
      showToast(res?.message || 'Upload failed', '✗');
    }
    input.value = ''; // Reset file input
  }, 'Upload', 'Cancel', () => {
    input.value = ''; // Reset on cancel
  });
}

function closePhotoMenu() {
  document.getElementById('photo-overlay').classList.remove('show');
}

async function removeProfilePhoto() {
  closePhotoMenu();
  showConfirmModal('Remove Photo', 'Are you sure you want to remove your profile picture?', async () => {
    const res = await apiCall('/api/auth/remove_photo.php', { method: 'POST' });
    if (res?.success) {
      showToast('Photo removed', '✓');
      loadAccount();
    } else {
      showToast(res?.message || 'Removal failed', '✗');
    }
  });
}

let _allOrders = [];

async function loadPurchaseOrders(statusFilter) {
  const panel = document.getElementById('purchase-panel');
  if (!panel) return;
  panel.innerHTML = `<div style="text-align:center;padding:32px;color:var(--text-light);font-size:13px;font-style:italic;">Loading...</div>`;

  let url = '/api/orders/my_orders.php?limit=50';
  
  // STRICTLY BASED ON THE STATUSES
  const statusMap = {
    'orders': 'Pending,Processing,Packed,Ready to Ship,Pickup by Trusted Courier,In Transit,Arrived at Local Delivery Hub,Item Out for Delivery,Delivered,Item Not Claimed by Customer,Returned to Shop,Ready for Pickup,Picked Up,Pickup,Item Not Picked Up by Customer,Cancel Requested,Return Requested',
    'received': 'Completed',
    'refunded': 'Refunded,Returned',
    'cancelled': 'Cancelled',
    'to-rate': 'to_rate',
    'history': 'history'
  };
  
  const apiStatus = statusMap[statusFilter] || 'Pending,Processing,Packed,Ready to Ship,Pickup by Trusted Courier,In Transit,Arrived at Local Delivery Hub,Item Out for Delivery,Delivered,Item Not Claimed by Customer,Returned to Shop,Ready for Pickup,Picked Up,Pickup,Item Not Picked Up by Customer,Cancel Requested,Return Requested';
  url += `&status=${encodeURIComponent(apiStatus)}`;

  const res = await apiCall(url);
  if (!res?.success) {
    panel.innerHTML = `<div class="nothing-follows">Could not load orders.</div>`;
    return;
  }

  let orders = res.data.orders || [];
  window.purchaseOrdersList = orders;
  _allOrders = orders;
  renderOrderRows(orders, statusFilter);
}

function sortOrderRows(method) {
  if (!window.purchaseOrdersList) return;
  
  let sorted = [...window.purchaseOrdersList];
  sorted.sort((a,b) => {
    const valA = Number(a.total_amount_due||a.item_amount_due||0);
    const valB = Number(b.total_amount_due||b.item_amount_due||0);
    const dateA = new Date(a.created_date || a.order_date);
    const dateB = new Date(b.created_date || b.order_date);

    switch(method) {
      case 'oldest': return dateA - dateB;
      case 'recent': return dateB - dateA;
      case 'high': return valB - valA;
      case 'low': return valA - valB;
      // History-specific sorting
      case 'received': 
        if (a.status === 'Completed' && b.status !== 'Completed') return -1;
        if (a.status !== 'Completed' && b.status === 'Completed') return 1;
        return 0;
      case 'refunded':
        if (a.status === 'Refunded' && b.status !== 'Refunded') return -1;
        if (a.status !== 'Refunded' && b.status === 'Refunded') return 1;
        return 0;
      case 'cancelled':
        if (a.status === 'Cancelled' && b.status !== 'Cancelled') return -1;
        if (a.status !== 'Cancelled' && b.status === 'Cancelled') return 1;
        return 0;
      default: return 0;
    }
  });
  
  window.purchaseOrdersList = sorted;
  filterOrderRows(document.getElementById('order-search-input')?.value || '');
}

function filterOrderRows(query) {
  if (!query) {
    renderOrderRows(window.purchaseOrdersList, window.currentPurchaseTab);
    return;
  }
  const q = query.toLowerCase();
  const filtered = window.purchaseOrdersList.filter(o => {
    // Search in item names
    return o.items.some(i => i.name.toLowerCase().includes(q)) || 
           o.reference_number.toLowerCase().includes(q);
  });
  renderOrderRows(filtered, window.currentPurchaseTab);
}
// Map raw system statuses to exact user-requested log titles and descriptions
function getMappedAuditLog(rawStatus, mode) {
    let title = rawStatus;
    let desc = '';
    
    if (mode === 'Pickup') {
        switch (rawStatus) {
            case 'Pending': 
                title = 'Pending'; desc = 'Your order request has been successfully placed and is awaiting verification.'; break;
            case 'Processing':
                title = 'Processing and Preparing to Pack'; desc = 'We have accepted your order and are currently preparing your items.'; break;
            case 'Packed':
            case 'Ready for Pickup':
                title = 'Packed and Ready for Pickup'; desc = 'Your items are securely packed and are now waiting for you at the pickup point.'; break;
            case 'Completed':
                title = 'Completed'; desc = 'You have successfully picked up your order. Transaction finalized!'; break;
            default:
                title = rawStatus; desc = 'System status updated.';
        }
    } else {
        switch (rawStatus) {
            case 'Pending': 
                title = 'Pending'; desc = 'Your order request has been successfully placed and is awaiting verification.'; break;
            case 'Processing':
                title = 'Processing'; desc = 'We have accepted your order and are currently preparing your items.'; break;
            case 'Packed':
            case 'Ready to Ship':
                title = 'Packed and Ready to Ship'; desc = 'Your items are securely packed and awaiting handover to our courier partner.'; break;
            case 'Pickup by Trusted Courier':
                title = 'Pickup by Trusted Courier'; desc = 'Our partner courier has successfully picked up your package from our shop.'; break;
            case 'In Transit':
                title = 'In Transit'; desc = 'Your package has left the facility and is currently moving towards the sorting center.'; break;
            case 'Arrived at Local Delivery Hub':
                title = 'Arrived at Local Delivery Hub'; desc = 'Your package has reached the final delivery hub near your location.'; break;
            case 'Item Out for Delivery':
                title = 'Item Out for Delivery'; desc = 'Your package is out for delivery and will arrive at your doorstep today.'; break;
            case 'Delivered':
                title = 'Delivered'; desc = 'Your package has been successfully delivered to your address.'; break;
            case 'Completed':
                title = 'Completed'; desc = 'Transaction finalized. Thank you for supporting local artisans!'; break;
            default:
                title = rawStatus; desc = 'System status updated.';
        }
    }
    return { title, desc };
}

function renderOrderRows(orders, tabKey) {
  const panel = document.getElementById('purchase-panel');
  if (!panel) return;
  if (!orders.length) {
    panel.innerHTML = `<div style="text-align:center;padding:60px;color:var(--text-mid);font-style:italic;font-size:14px;">No records found in this section.</div>`;
    return;
  }
  panel.innerHTML = orders.map(o => {
    const item = o.items?.[0];
    // Avoid missing data
    const itemName = item?.name || 'Assorted Items';
    const itemImg = item?.primary_image ? `${BASE}/${item.primary_image}` : '';
    const imgBg = itemImg ? `background: url('${itemImg}') center/cover no-repeat;` : '';
    const moreItems = o.items?.length > 1 ? ` <span style="font-size:11px;color:var(--primary); font-weight: 500;">+${o.items.length-1} more item(s)</span>` : '';
    const total = Number(o.total_amount_due || o.item_amount_due || 0).toLocaleString();
    const dateStr = formatDateDisplay(o.created_date || o.order_date);

    // 72-hour Refund Window Logic
    const s = o.status;
    let isWithinReturnWindow = false;
    if (s === 'Completed' || s === 'Delivered') {
        const compUp = o.update_table_logs ? o.update_table_logs.find(u => (u.update_description || '').includes('Completed') || (u.update_description || '').includes('Delivered')) : null;
        const compTime = compUp ? compUp.date : (o.review ? o.review.date : null);
        const completionDate = compTime ? new Date(compTime) : new Date(o.created_date || o.order_date);
        const now = new Date();
        const diffHours = (now - completionDate) / (1000 * 60 * 60);
        isWithinReturnWindow = diffHours <= 72;
    }

    // Dynamic Button Logic based on Status
    let buttonsHtml = '';
    
    if (s === 'Pending' || s === 'Processing') {
        buttonsHtml = `<button class="orb danger" onclick="cancelOrderEnhanced('${o.orderID}')">Cancel Order</button>`;
    } else if (s === 'Delivered') {
        buttonsHtml = `<button class="orb primary" onclick="receiveOrder('${o.orderID}')">Order Received</button>`;
        if (isWithinReturnWindow) {
            buttonsHtml += `<button class="orb" onclick="showRefundModal('${o.orderID}')">Refund / Return Order</button>`;
        }
    } else if (s === 'Picked Up' || s === 'Pickup') {
        buttonsHtml = `
          <button class="orb primary" onclick="receiveOrder('${o.orderID}')">Order Received</button>
        `;
    } else if (s === 'Completed') {
        if (o.review) {
            const stars = '★'.repeat(o.review.rating) + '☆'.repeat(5 - o.review.rating);
            buttonsHtml = `
              <div class="review-details-box" style="background:#faf8f5; border:1px solid var(--border); padding:15px; border-radius:8px; font-size:13px; color:var(--text-dark); text-align:left; width:100%; box-sizing:border-box;">
                <div style="font-weight:700; color:var(--olive); margin-bottom:6px; display:flex; align-items:center; gap:6px;">
                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--olive);"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                   Review Submitted / Rating Recorded
                </div>
                <div style="font-size:12px; margin-bottom:4px; display:flex; align-items:center; gap:8px;">
                   <span style="color:var(--gold); font-size:16px; font-weight:700; letter-spacing:1px;">${stars}</span>
                   <span style="color:var(--text-light); font-size:11px;">(${formatDateDisplay(o.review.date)})</span>
                </div>
                ${o.review.description ? `<div style="font-style:italic; color:var(--text-mid); border-left:3px solid var(--border); padding-left:10px; margin-top:8px; line-height:1.4;">"${o.review.description}"</div>` : '<div style="font-style:italic; color:var(--text-light); margin-top:4px;">No comments provided.</div>'}
              </div>
            `;
        } else {
            buttonsHtml = `<button class="orb primary" onclick="showReviewModal('${o.orderID}')">Rate Product</button>`;
        }
        if (isWithinReturnWindow) {
            buttonsHtml += `<button class="orb" style="margin-left:8px;" onclick="showRefundModal('${o.orderID}')">Refund / Return Order</button>`;
        }
    }

    // Proof of delivery logic
    let podHtml = '';
    if (s === 'Delivered' || s === 'Completed') {
        podHtml = `
        <div style="font-size:11px; color:var(--olive); margin-top:12px; display:flex; align-items:center; gap:6px; cursor:pointer;" onclick="showToast('Loading proof of delivery...', '📦')">
           <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
           View Proof of Delivery
        </div>`;
    }

    // Build status history logs for customer transparency
    let auditLogs = [];
    
    // 1. Pending (Original Order Placed)
    auditLogs.push({
        status: getMappedAuditLog('Pending', o.order_mode).title,
        time: formatDateTimeDisplay(o.created_date || o.order_date),
        type: 'customer'
    });
    
    let hasCompletedLog = false;

    // 2. Update Table Logs (from update table)
    if (o.update_table_logs && o.update_table_logs.length) {
        o.update_table_logs.forEach(up => {
            let cleanDesc = up.update_description || '';
            cleanDesc = cleanDesc.replace(/#SOU-[0-9]{8}-ORD-[0-9]{4}/gi, '');
            cleanDesc = cleanDesc.trim();
            
            if (cleanDesc.includes('Completed')) hasCompletedLog = true;
            
            const mappedTitle = getMappedAuditLog(cleanDesc, o.order_mode).title;
            // Prevent duplicate merged statuses from appearing twice
            if (!auditLogs.find(l => l.status === mappedTitle)) {
                auditLogs.push({
                    status: mappedTitle,
                    time: formatDateTimeDisplay(up.date),
                    type: up.adminID ? 'admin' : 'system'
                });
            }
        });
    }
    
    // 3. Customer-initiated requests (from order_request table)
    if (o.all_requests && o.all_requests.length) {
        o.all_requests.forEach(req => {
            auditLogs.push({
                status: `${req.request_type} Requested (${req.status})`,
                time: formatDateTimeDisplay(req.created_at),
                type: 'customer'
            });
        });
    }
    
    // 4. Completed (Customer receive action)
    if (s === 'Completed' && !hasCompletedLog) {
        const compMap = getMappedAuditLog('Completed', o.order_mode);
        const compTime = o.review ? o.review.date : null;
        auditLogs.push({
            status: compMap.title,
            time: compTime ? formatDateTimeDisplay(compTime) : formatDateTimeDisplay(o.created_date),
            type: 'customer'
        });
    }

    // Sort audit logs chronologically
    auditLogs.sort((a, b) => new Date(a.time) - new Date(b.time));

    let auditHtml = `
      <div class="order-audit-trail" style="margin-top: 15px; background: rgba(0,0,0,0.015); border: 1px solid var(--border); padding: 12px 16px; border-radius: 8px;">
        <div style="font-weight:700; color:var(--dark-olive); font-size:12px; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--olive);"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          Order Status History & Timestamps
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${auditLogs.map(log => `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; border-bottom:1px solid rgba(0,0,0,0.03); padding-bottom:4px;">
              <span style="color:var(--text-dark); font-weight:500; display:flex; align-items:center; gap:5px;">
                <span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:${log.type === 'admin' ? 'var(--gold)' : 'var(--olive)'};"></span>
                ${log.status}
              </span>
              <span style="color:var(--text-light); font-family:monospace; font-size:11px;">${log.time}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    return `
    <div class="order-row" data-ref="${(itemName).toLowerCase()}" style="display: flex; flex-direction: column; border: 1px solid var(--border); padding: 20px; border-radius: 12px; margin-bottom: 20px; background: #faf9f5; width: 100%; box-sizing: border-box; position: relative;">
      <div onclick="showOrderDetailFull('${o.orderID}')" style="cursor:pointer; width: 100%;">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px dashed var(--border); padding-bottom: 12px; margin-bottom: 15px;">
          <div class="orb-label" style="font-weight: 600; color:var(--dark-olive); font-size:12px; position: static;">ORDER DATE: ${dateStr.toUpperCase()}</div>
          <div class="order-row-status-box" style="margin:0; font-size: 11px;">Status: <span class="order-row-status-val" style="color:var(--gold); font-weight:700;">${s}</span></div>
        </div>
        
        <div style="display:flex; gap: 20px;">
            <div class="order-row-img" style="${imgBg} width: 90px; height: 90px; border-radius: 8px; flex-shrink: 0; border: 1px solid var(--border);"></div>
            <div class="order-row-body" style="flex-grow: 1;">
              <div class="order-row-name" style="font-family:'Georgia', serif; font-size: 18px; color: var(--text-dark); margin-bottom: 4px;">${itemName}${moreItems}</div>
              ${item?.variant_label ? `<div style="font-size: 11px; color: var(--olive); margin-bottom: 4px; font-weight: 500;">${item.variant_type}: ${item.variant_label}</div>` : ''}
              <div class="order-row-desc" style="font-size: 12px; color: var(--text-mid); margin-bottom: 8px;">Order Ref: #${o.reference_number || '---'}</div>
              ${podHtml}
            </div>
            <div style="text-align: right; min-width: 120px;">
              <div style="font-size: 11px; color: var(--text-light); margin-bottom: 4px;">Order Total</div>
              <div class="order-row-price" style="font-size: 18px; font-weight: 700; color: var(--dark-olive);">₱${total}</div>
            </div>
        </div>

        ${auditHtml}
      </div>

      ${buttonsHtml && buttonsHtml.trim() ? `
        <div class="order-row-btns" style="position: static; margin-top: 20px; padding-top: 15px; border-top: 1px solid rgba(200,185,155,0.4); display: flex; gap: 12px; justify-content: flex-end; width: 100%;">
          ${buttonsHtml}
        </div>
      ` : ''}
    </div>`;
  }).join('');
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${months[d.getMonth()]} ${d.getDate()} ${d.getFullYear()}`;
}

function formatDateTimeDisplay(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let hr = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = hr >= 12 ? 'PM' : 'AM';
  hr = hr % 12;
  hr = hr ? hr : 12; // 0 should be 12
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} ${hr}:${min} ${ampm}`;
}

async function switchPurchaseTab(tabKey, btn) {
  document.querySelectorAll('.purchase-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const title = document.getElementById('purchase-title');
  if (title) title.textContent = btn.textContent;
  if (document.getElementById('order-search-input')) document.getElementById('order-search-input').value = '';
  window.currentPurchaseTab = tabKey;
  
  if (tabKey === 'inquiries') {
      await loadMyInquiries();
  } else {
      await loadPurchaseOrders(tabKey);
  }
}

async function loadMyInquiries() {
  const panel = document.getElementById('purchase-panel');
  if (!panel) return;
  panel.innerHTML = `<div style="text-align:center;padding:50px;color:var(--text-light);font-size:14px;font-style:italic;">Loading inquiries...</div>`;
  
  const res = await apiCall('/api/inquiries/my_inquiries.php');
  if (!res?.success) {
      panel.innerHTML = `<div class="nothing-follows">Failed to load inquiries.</div>`;
      return;
  }
  
  if (!res.data.length) {
      panel.innerHTML = `<div class="nothing-follows">You have no inquiries yet.</div>`;
      return;
  }
  
  panel.innerHTML = res.data.map(inq => {
      let responsesHTML = '';
      if (inq.responses && inq.responses.length) {
          responsesHTML = inq.responses.map(r => {
              const isAdmin = r.sender_type === 'Admin';
              const senderName = isAdmin ? (r.admin_name || 'Administrator') : 'You';
              const bubbleStyle = isAdmin ? 'background:var(--cream); border-left:3px solid var(--olive);' : 'background:var(--sand); border-right:3px solid var(--dark-olive); margin-left:20px;';
              const labelStyle = isAdmin ? 'color:var(--dark-olive);' : 'color:var(--olive); text-align:right;';
              const textStyle = !isAdmin ? 'text-align:right;' : '';
              
              return `
                  <div style="${bubbleStyle} padding:12px; margin-top:10px; border-radius:4px;">
                      <div style="font-size:11px; font-weight:700; ${labelStyle} margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px;">${senderName} ${isAdmin ? `— ${r.response_type}` : ''}</div>
                      <div style="font-size:12.5px; color:var(--text-dark); line-height:1.5; ${textStyle}">${r.message}</div>
                      <div style="font-size:10px; color:var(--text-light); margin-top:6px; ${textStyle}">${r.date}</div>
                  </div>
              `;
          }).join('');
      } else {
          responsesHTML = `<div style="font-size:11px; color:var(--text-light); font-style:italic; margin-top:10px;">Waiting for administrator response...</div>`;
      }
      
      return `
          <div class="purchase-card" style="margin-bottom:16px;">
              <div class="purchase-card-hdr">
                  <div class="purchase-ref">#${inq.inquiryID} — ${inq.inquiry_type}</div>
                  <div class="purchase-date">${inq.date}</div>
              </div>
              <div style="padding:16px;border-top:1px solid #f9f9f9;">
                  <div style="font-size:13px;color:var(--text-dark);line-height:1.6;white-space:pre-wrap;margin-bottom:8px;">${inq.message}</div>
                  <div style="border-top:1px solid #eee;padding-top:12px;margin-top:12px;">
                    <div style="font-size:11px;font-weight:600;color:var(--olive);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">Admin Feedback</div>
                    ${responsesHTML}
                  </div>
              </div>
          </div>
      `;
  }).join('');
}

async function executeSubmitCancel() {
    const orderID = document.getElementById('cancel-target-id').value;
    const reason = document.getElementById('cancel-reason').value;
    
    if (!reason) return showToast('Please select a reason for cancellation.', '⚠');
    
    showConfirmModal('Confirm Cancellation', 'Are you sure you want to cancel this order? This action cannot be undone once processed by our team.', async () => {
        document.getElementById('cancel-modal-overlay').classList.remove('show');
        const res = await apiCall('/api/orders/customer_cancel.php', {
            method: 'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ orderID, reason })
        });
        if (res?.success) {
            showToast('Order successfully cancelled', '✓');
            loadPurchaseOrders('');
        } else {
            showToast(res?.message || 'Could not cancel order', '✗');
        }
    });
}

function cancelOrderEnhanced(orderID) {
    if (!document.getElementById('cancel-modal-overlay')) {
        createActionModals();
    }
    document.getElementById('cancel-target-id').value = orderID;
    document.getElementById('cancel-modal-overlay').classList.add('show');
}

async function receiveOrder(orderID) {
  showConfirmModal('Confirm Order Receipt', 'By confirming, you acknowledge that you have received the item in good condition. This will finalize the order and allow you to rate your experience.', async () => {
    const res = await apiCall('/api/orders/customer_receive.php', {
      method: 'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ orderID })
    });
    if (res?.success) {
      showToast('Order Received successfully!', '🎉');
      // Prompt for review after receiving
      setTimeout(() => {
          showReviewModal(orderID);
      }, 1000);
      loadPurchaseOrders('');
    } else {
      showToast(res?.message || 'Error updating order', '✗');
    }
  });
}

// Global Modals Logic
function showRefundModal(orderID) {
    if (!document.getElementById('refund-modal-overlay')) {
        createActionModals();
    }
    document.getElementById('refund-target-id').value = orderID;
    document.getElementById('refund-modal-overlay').classList.add('show');
}

function showReviewModal(orderID) {
    if (!document.getElementById('review-modal-overlay')) {
        createActionModals();
    }
    document.getElementById('review-target-id').value = orderID;
    document.getElementById('review-rating').value = '5';
    document.getElementById('review-text').value = '';
    // Reset stars UX
    document.querySelectorAll('.star-rating-btn').forEach(b => {
        b.style.color = 'var(--gold)';
    });
    document.getElementById('review-modal-overlay').classList.add('show');
}

async function executeSubmitRefund() {
    const orderID = document.getElementById('refund-target-id').value;
    const reason = document.getElementById('refund-reason').value;
    const description = document.getElementById('refund-desc').value;
    
    if (!reason || !description) return showToast('Please select a reason and describe the issue.', '⚠');
    
    showConfirmModal('Confirm Refund Request', 'Are you sure you want to submit a refund/return request for this order? Our team will review your request shortly.', async () => {
        document.getElementById('refund-modal-overlay').classList.remove('show');
        const res = await apiCall('/api/orders/customer_refund.php', {
            method: 'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ orderID, reason, description })
        });
        if (res?.success) {
            showToast('Refund requested successfully', '✓');
            loadPurchaseOrders('');
        } else {
            showToast(res?.message || 'Refund request failed', '✗');
        }
    });
}

async function executeSubmitReview() {
    const orderID = document.getElementById('review-target-id').value;
    const rating = document.getElementById('review-rating').value;
    const description = document.getElementById('review-text').value;
    
    document.getElementById('review-modal-overlay').classList.remove('show');
    const res = await apiCall('/api/reviews/submit.php', {
        method: 'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ orderID, rating, description })
    });
    if (res?.success) {
        showToast('Review submitted! Voucher requested.', '⭐');
        loadPurchaseOrders(window.currentPurchaseTab || '');
        if (typeof currentProduct !== 'undefined' && currentProduct && currentProduct.productID) {
            loadProductDetail(currentProduct.productID);
        }
    } else {
        showToast(res?.message || 'Review failed', '✗');
    }
}

function createActionModals() {
    const html = `
    <!-- Cancel Order Modal -->
    <div class="ep-overlay" id="cancel-modal-overlay" onclick="if(event.target===this)this.classList.remove('show')">
      <div class="ep-modal" style="max-width: 450px;">
        <button class="ep-close" onclick="document.getElementById('cancel-modal-overlay').classList.remove('show')">×</button>
        <h3 style="font-family:'Georgia', serif; color: var(--dark-olive);">Reason for Cancellation</h3>
        <p style="font-size: 12px; color: var(--text-mid); margin-bottom: 15px;">Please tell us why you want to cancel this order.</p>
        <input type="hidden" id="cancel-target-id" value="">
        <div class="co-fg">
            <label>Select Reason</label>
            <select class="co-input" id="cancel-reason">
                <option value="Need to change delivery address">Need to change delivery address</option>
                <option value="Need to modify order items">Need to modify order items</option>
                <option value="Found a better price elsewhere">Found a better price elsewhere</option>
                <option value="Forgot to use a voucher">Forgot to use a voucher</option>
                <option value="Change of mind">Change of mind</option>
                <option value="Payment issue">Payment issue</option>
            </select>
        </div>
        <div style="font-size: 11px; color: var(--accent); margin-bottom: 20px;">* Note: This action cannot be undone once submitted. The admin will be notified.</div>
        <button class="btn-primary" style="width: 100%; background: #d32f2f;" onclick="executeSubmitCancel()">Confirm Cancellation</button>
      </div>
    </div>
    <!-- Request Refund Modal -->
    <div class="ep-overlay" id="refund-modal-overlay" onclick="if(event.target===this)this.classList.remove('show')">
      <div class="ep-modal" style="max-width: 450px;">
        <button class="ep-close" onclick="document.getElementById('refund-modal-overlay').classList.remove('show')">×</button>
        <h3 style="font-family:'Georgia', serif; color: var(--dark-olive);">Request Refund / Return</h3>
        <p style="font-size: 12px; color: var(--text-mid); margin-bottom: 15px;">Please tell us why you are returning this order.</p>
        <input type="hidden" id="refund-target-id" value="">
        <div class="co-fg">
            <label>Reason for Return</label>
            <select class="co-input" id="refund-reason">
                <option value="Damaged Item">Damaged Item</option>
                <option value="Wrong Item Delivered">Wrong Item Delivered</option>
                <option value="Missing Parts / Items">Missing Parts / Items</option>
                <option value="Quality Unacceptable">Quality Not As Expected</option>
            </select>
        </div>
        <div class="co-fg">
            <label>Detailed Description</label>
            <textarea class="co-input" id="refund-desc" rows="3" placeholder="Please elaborate on the issue..." style="resize:none; padding: 12px; font-family: inherit; font-size: 13px;"></textarea>
        </div>
        <div style="font-size: 11px; color: var(--accent); margin-bottom: 20px;">* Note: Uploading images manually might be requested by our support team via email later.</div>
        <button class="btn-primary" style="width: 100%;" onclick="executeSubmitRefund()">Submit Request</button>
      </div>
    </div>
    
    <!-- Leave Review Modal -->
    <div class="ep-overlay" id="review-modal-overlay" onclick="if(event.target===this)this.classList.remove('show')">
      <div class="ep-modal" style="max-width: 450px;">
        <button class="ep-close" onclick="document.getElementById('review-modal-overlay').classList.remove('show')">×</button>
        <h3 style="font-family:'Georgia', serif; color: var(--dark-olive); margin-bottom: 5px;">Rate Product</h3>
        <p style="font-size: 12px; color: var(--text-mid); margin-bottom: 15px;">Write a review to help others and potentially receive a special shop voucher!</p>
        <input type="hidden" id="review-target-id" value="">
        <input type="hidden" id="review-rating" value="5">
        
        <div style="text-align: center; margin-bottom: 20px;">
            <div style="display:flex; justify-content: center; gap: 8px; font-size: 32px; cursor: pointer;">
                <span class="star-rating-btn" onclick="setReviewRating(1)" onmouseover="hoverReviewRating(1)" onmouseout="resetReviewRating()" style="color:var(--gold);">&#9733;</span>
                <span class="star-rating-btn" onclick="setReviewRating(2)" onmouseover="hoverReviewRating(2)" onmouseout="resetReviewRating()" style="color:var(--gold);">&#9733;</span>
                <span class="star-rating-btn" onclick="setReviewRating(3)" onmouseover="hoverReviewRating(3)" onmouseout="resetReviewRating()" style="color:var(--gold);">&#9733;</span>
                <span class="star-rating-btn" onclick="setReviewRating(4)" onmouseover="hoverReviewRating(4)" onmouseout="resetReviewRating()" style="color:var(--gold);">&#9733;</span>
                <span class="star-rating-btn" onclick="setReviewRating(5)" onmouseover="hoverReviewRating(5)" onmouseout="resetReviewRating()" style="color:var(--gold);">&#9733;</span>
            </div>
        </div>
        <div class="co-fg">
            <label>Share Your Experience</label>
            <textarea class="co-input" id="review-text" rows="3" placeholder="Tell us what you loved about it..." style="resize:none; padding: 12px; font-family: inherit; font-size: 13px;"></textarea>
        </div>
        <button class="btn-primary" style="width: 100%; margin-top: 10px;" onclick="executeSubmitReview()">Submit Review</button>
      </div>
    </div>
    `;
    const frag = document.createRange().createContextualFragment(html);
    document.body.appendChild(frag);
}

// Helper UX for Rating 
function hoverReviewRating(val) {
    const stars = document.querySelectorAll('.star-rating-btn');
    stars.forEach((s, idx) => {
        s.style.color = idx < val ? 'var(--gold)' : '#e0e0e0';
    });
}
function setReviewRating(val) {
    document.getElementById('review-rating').value = val;
}
function resetReviewRating() {
    const active = document.getElementById('review-rating').value;
    hoverReviewRating(active);
}


async function loadMyVouchersWallet() {
  const panel = document.getElementById('wallet-panel');
  if (!panel) return;
  
  const res = await apiCall('/api/vouchers/my_vouchers.php');
  if (!res?.success || !res.data.length) {
    panel.innerHTML = `
      <div class="wallet-empty-state">
        <div class="wallet-empty-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 9V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4"></path>
            <path d="M2 15v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4"></path>
            <path d="M2 9a3 3 0 0 1 0 6"></path>
            <path d="M22 9a3 3 0 0 0 0 6"></path>
            <line x1="12" y1="3" x2="12" y2="21"></line>
          </svg>
        </div>
        <div style="font-family:'Georgia',serif; font-size:20px; color:var(--dark-olive); font-weight:700; margin-bottom:8px;">Your wallet is empty</div>
        <p style="font-size:13px; color:var(--text-mid); max-width:280px; margin:0 auto; line-height:1.6;">Earn exclusive vouchers by sharing your thoughts on your recent purchases!</p>
      </div>`;
    return;
  }

  panel.innerHTML = `<div class="wallet-voucher-grid">` + res.data.map(v => {
    // Dynamic calculations based on DB data (No hardcoding)
    const discount = (v.voucher_type === 'Item Percentage') 
      ? `${v.discount_value}% OFF` 
      : `₱${Number(v.discount_value).toLocaleString()} OFF`;
    
    // Fix: Use expiration_date (DB field) instead of undefined expiry_date
    const expiry = v.expiration_date ? `Exp: ${v.expiration_date}` : 'No Expiry';
    
    // Fix: Use code (DB field) instead of undefined voucher_code
    const vCode = v.code || 'NOCODE';
    
    // Dynamic Minimum Purchase display
    const minPurch = v.minimum_purchase > 0 
      ? `Min. ₱${Number(v.minimum_purchase).toLocaleString()}` 
      : 'No minimum';

    const usedBadge = (v.allocation_status === 'Redeemed' || v.status === 'Redeemed') 
      ? `<div class="wv-used-badge">REDEEMED</div>` 
      : '';

    const useBtn = (v.allocation_status === 'Redeemed' || v.status === 'Redeemed')
      ? `<button class="wv-use-btn" style="background:var(--border); cursor:not-allowed;" disabled>Redeemed</button>`
      : `<button class="wv-use-btn" onclick="navigate('products')">Use Now</button>`;

    return `
    <div class="wallet-voucher ${(v.allocation_status === 'Redeemed') ? 'used' : ''}">
      <div class="wv-expiry">${expiry}</div>
      <div class="wv-amount">${discount}</div>
      <div class="wv-name" title="${v.name || 'Reward Voucher'}">${v.name || 'Reward Voucher'}</div>
      <div style="font-size:10px; color:var(--text-light); margin-bottom:8px;">${minPurch}</div>
      <div class="wv-code" onclick="copyVoucherToClipboard('${vCode}')" title="Click to copy">${vCode}</div>
      ${useBtn}
      ${usedBadge}
    </div>`;
  }).join('') + `</div>`;
}

function copyVoucherToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => showToast('Coupon code copied!', '📋'));
}

function switchWalletTab(tabKey, btn) {
  document.querySelectorAll('.wallet-tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (tabKey === 'vouchers') loadMyVouchersWallet();
}


/* ── NOTIFICATIONS ── */
async function loadNotifications() {
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }
  
  // load notifications
  const res = await apiCall('/api/notifications/customer.php');
  const el = document.getElementById('notifications-content');
  if (!res?.success || !res.data.notifications.length) {
    el.innerHTML = '<div class="nothing-follows" style="padding:40px;">No notifications</div>';
    window.customerNotifications = [];
    return;
  }
  window.customerNotifications = res.data.notifications;
  el.innerHTML = res.data.notifications.map(n => {
    const isRead = parseInt(n.is_read);
    const notifClass = isRead === 1 ? 'read' : 'unread';
    const snapStatus = n.snapshot_status || null;
    const snapReq = n.snapshot_request || null;
    
    // Process Description: Replace Order Reference with Product Name
    let description = n.description || '';
    if (n.product_names && n.reference_number) {
       // Replace "#SOU-..." or just the reference number with product name
       const refRegex = new RegExp(`(#?${n.reference_number}|order #?${n.reference_number})`, 'gi');
       description = description.replace(refRegex, `<strong>${n.product_names}</strong>`);
    }

    // Process Multiple Images
    const paths = (n.image_paths || '').split('|').filter(p => p);
    let imgHTML = '';
    if (paths.length > 0) {
      if (paths.length === 1) {
        imgHTML = `<div style="width:60px; height:60px; background:url('${BASE}/${paths[0]}') center/cover; border-radius:8px; flex-shrink:0; border:1px solid var(--border);"></div>`;
      } else {
        const gridItems = paths.slice(0, 4).map(p => `
          <div style="width:28px; height:28px; background:url('${BASE}/${p}') center/cover; border-radius:4px; border:0.5px solid var(--border);"></div>
        `).join('');
        imgHTML = `<div style="width:60px; height:60px; display:grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap:2px; flex-shrink:0; background:var(--card-bg); border-radius:8px; padding:2px; border:1px solid var(--border);">${gridItems}</div>`;
      }
    } else {
        // Icon fallback for non-image notifications (like Inquiries)
        let iconColor = 'var(--olive)';
        let iconBg = 'var(--sand)';
        let svgIcon = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
        
        if (n.type === 'Order') {
            iconColor = 'var(--dark-olive)';
            iconBg = 'var(--sand)';
            svgIcon = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
        } else if (n.type === 'Inquiry') {
            iconColor = '#fb8500';
            iconBg = '#fff3e0';
            // Chat bubble with dots
            svgIcon = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-14 8.38 8.38 0 0 1 3.8.9L21 3z"/></svg>';
        }
        imgHTML = `<div style="width:60px; height:60px; background:${iconBg}; color:${iconColor}; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0;">${svgIcon}</div>`;
    }

    const unreadDot = isRead === 0 ? '<div style="position:absolute; top:22px; right:18px; width:8px; height:8px; background:var(--accent); border-radius:50%; box-shadow:0 0 8px rgba(226,74,58,0.4);"></div>' : '';

    return `
    <div class="notif-banner ${notifClass}" onclick="handleNotificationClick('${n.notificationID}', this, '${n.orderID || ''}', '${snapStatus}', '${snapReq}')" style="cursor:pointer; position:relative; display:flex; gap:16px; align-items:center; padding:20px; border-bottom:1px solid rgba(0,0,0,0.03); background: ${isRead === 0 ? 'var(--card-bg)' : 'transparent'}; transition: background 0.2s;">
      ${imgHTML}
      <div style="flex:1;">
        <h4 style="margin:0 0 4px 0; font-size:14px; color:var(--dark-olive); font-weight:700;">
          ${n.title || (n.type === 'Inquiry' ? 'Inquiry Feedback' : (n.product_names || 'Notification'))} 
        </h4>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <div style="font-size:10px; color:${n.type==='Order'?'var(--olive)':(n.type==='Inquiry'?'#fb8500':'var(--olive)')}; font-weight:700; text-transform:uppercase; letter-spacing:1px;">${n.title === 'Item Restocked!' ? 'RESTOCK ALERT' : (n.type || 'Alert')}</div>
          ${n.reference_number ? `<span style="font-size:9px; color:var(--text-light); font-weight:600; background:#f0f0f0; padding:2px 6px; border-radius:4px;">${n.reference_number}</span>` : ''}
        </div>
        
        <p style="margin:0; font-size:12.5px; line-height:1.4; color:var(--text-dark); overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;">${description}</p>
        <div class="notif-time" style="margin-top:8px; font-size:9px; color:var(--text-light); font-weight:500;">${n.date}</div>
      </div>
      ${unreadDot}
    </div>`;
  }).join('');
}

async function handleNotificationClick(id, el, orderID, overrideStatus = null, overrideRequest = null) {
  // 1. Mark as read
  if (el.classList.contains('unread')) {
    const res = await apiCall('/api/notifications/mark_read.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notificationID: id })
    });
    if (res?.success) {
      el.classList.remove('unread');
      el.classList.add('read');
      // Remove red dot
      const dot = el.querySelector('div[style*="background:var(--accent)"]');
      if (dot) dot.remove();
      updateNotificationBadge();
    }
  }

  // 2. Determine Action
  if (orderID && orderID !== 'null' && orderID !== '') {
    viewOrderDetail(orderID, overrideStatus, overrideRequest);
  } else {
    // Show general notification detail (Inquiries, Feedback, etc)
    showGeneralNotification(id);
  }
}

async function showGeneralNotification(id) {
  if (!window.customerNotifications) return;
  const n = window.customerNotifications.find(x => x.notificationID === id);
  if (!n) return;
  
  // If it's an inquiry with a linked inquiryID, fetch the full thread
  if (n.type === 'Inquiry' && n.inquiryID) {
      const res = await apiCall(`/api/inquiries/detail.php?id=${n.inquiryID}`);
      if (res?.success) {
          renderInquiryDetailModal(res.data);
          return;
      }
  }
  
  let contentHTML = '';
  if (n.type === 'Inquiry') {
      // Extract original message and response using more robust markers (Legacy handling)
      let origPart = '...';
      let respPart = n.description;
      
      if (n.description.includes('Your inquiry ("')) {
          const parts = n.description.split('Your inquiry ("');
          if (parts[1]) {
              const subParts = parts[1].split('")');
              origPart = subParts[0] || '...';
              if (subParts[1] && subParts[1].includes('Response: ')) {
                  respPart = subParts[1].split('Response: ')[1];
              }
          }
      } else if (n.description.includes('Response to your inquiry ("')) {
          const parts = n.description.split('Response to your inquiry ("');
          if (parts[1]) {
              const subParts = parts[1].split('"): ');
              origPart = subParts[0] || '...';
              respPart = subParts[1] || '...';
          }
      }

      contentHTML = `
        <div style="display:flex; flex-direction:column; gap:20px; padding:10px 0;">
            <!-- Customer Message -->
            <div style="align-self:flex-end; max-width:85%;">
                <div style="font-size:9px; color:var(--text-light); text-align:right; margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px;">You</div>
                <div style="background:#e8e4d8; color:var(--text-dark); padding:12px 16px; border-radius:18px 18px 4px 18px; font-size:12.5px; line-height:1.5; box-shadow:0 2px 8px rgba(0,0,0,0.04); font-family:'Inter', sans-serif;">
                    ${origPart}
                </div>
            </div>
            
            <!-- Admin Response -->
            <div style="align-self:flex-start; max-width:85%;">
                <div style="font-size:9px; color:var(--olive); font-weight:700; margin-left:4px; margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px;">Souveniria Admin</div>
                <div style="background:var(--dark-olive); color:var(--cream); padding:14px 18px; border-radius:18px 18px 18px 4px; font-size:13px; line-height:1.6; box-shadow:0 6px 15px rgba(90,79,47,0.15); font-family:'Inter', sans-serif; white-space:pre-wrap;">${respPart}</div>
            </div>
        </div>
      `;
  } else {
      if (n.title === 'Item Restocked!') {
          const lines = n.description.split('\n').filter(l => l.trim());
          const variantLine = lines.find(l => l.includes('Variant:'))?.replace('• Variant:', '').trim() || '';
          const priceLine = lines.find(l => l.includes('Price:'))?.replace('• Price:', '').trim() || '';
          const stockLine = lines.find(l => l.includes('Available Stock:'))?.replace('• Available Stock:', '').trim() || '';
          
          contentHTML = `
            <div style="background:#fff; border:1px solid var(--border); border-radius:12px; padding:24px; box-shadow:0 4px 15px rgba(0,0,0,0.02); font-family:'Inter', sans-serif;">
                <div style="font-size:15px; font-weight:700; color:var(--dark-olive); margin-bottom:16px;">Great news! The product is back in stock!</div>
                
                <div style="display:flex; justify-content:space-between; padding:12px 0; border-bottom:1px dashed var(--border);">
                    <span style="color:var(--text-light); font-size:13px; text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Variant</span>
                    <span style="font-weight:600; color:var(--text-dark); font-size:13px;">${variantLine}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding:12px 0; border-bottom:1px dashed var(--border);">
                    <span style="color:var(--text-light); font-size:13px; text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Price</span>
                    <span style="font-weight:700; color:#e24a3a; font-size:13px;">${priceLine}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding:12px 0;">
                    <span style="color:var(--text-light); font-size:13px; text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Available Stock</span>
                    <span style="font-weight:700; color:var(--olive); font-size:13px;">${stockLine}</span>
                </div>
            </div>
          `;
      } else if (n.type === 'Order' && n.productID) {
          const imgPath = (n.image_paths || '').split('|')[0];
          const imgUrl = imgPath ? `${BASE}/${imgPath}` : '';
          contentHTML = `
            <div style="font-family:'Inter', sans-serif;">
                <div style="font-size:13.5px; line-height:1.8; color:var(--text-dark); background:#fcfbf7; padding:18px; border-radius:12px 12px 0 0; border:1px solid var(--border); border-bottom:none; box-shadow:0 4px 15px rgba(0,0,0,0.01);">${n.description}</div>
                <div style="display:flex; gap:15px; background:var(--white); padding:20px; border-radius:0 0 12px 12px; border:1px solid var(--border); box-shadow:0 8px 25px rgba(0,0,0,0.02); align-items:center;">
                    ${imgUrl ? `<div style="width:70px; height:70px; background:url('${imgUrl}') center/cover no-repeat; border-radius:8px; border:1px solid var(--border); flex-shrink:0;"></div>` : ''}
                    <div style="flex:1; display:flex; flex-direction:column; gap:4px;">
                        <div style="font-size:14px; font-weight:700; color:var(--dark-olive);">${n.product_names || 'Product Item'}</div>
                        ${n.variant_info ? `<div style="font-size:11px; color:var(--olive); font-weight:600;">${n.variant_info}</div>` : ''}
                        ${n.product_price ? `<div style="font-size:13px; font-weight:700; color:var(--accent);">₱${Number(n.product_price).toLocaleString()}</div>` : ''}
                    </div>
                </div>
            </div>
          `;
      } else {
          contentHTML = `
            <div style="font-size:13.5px; line-height:1.8; color:var(--text-dark); white-space:pre-wrap; background:#fcfbf7; padding:24px; border-radius:12px; border:1px solid var(--border); font-family:'Inter', sans-serif; box-shadow:0 4px 15px rgba(0,0,0,0.02);">${n.description}</div>
          `;
      }
  }

  let modalTitleIconHTML = `
        <div style="width:34px; height:34px; background:var(--sand); border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--olive); border:1px solid var(--border); flex-shrink:0;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-14 8.38 8.38 0 0 1 3.8.9L21 3z"/></svg>
        </div>
  `;
  
  if (n.title === 'Item Restocked!' && n.image_paths) {
      const imgPath = n.image_paths.split('|')[0];
      if (imgPath) {
          modalTitleIconHTML = `<div style="width:40px; height:40px; border-radius:6px; background:url('${BASE}/${imgPath}') center/cover no-repeat; border:1px solid var(--border); flex-shrink:0; box-shadow:0 2px 5px rgba(0,0,0,0.1);"></div>`;
      }
  } else if (n.type === 'Order' && n.image_paths) {
      const imgPath = n.image_paths.split('|')[0];
      if (imgPath) {
          modalTitleIconHTML = `<div style="width:40px; height:40px; border-radius:6px; background:url('${BASE}/${imgPath}') center/cover no-repeat; border:1px solid var(--border); flex-shrink:0; box-shadow:0 2px 5px rgba(0,0,0,0.1);"></div>`;
      }
  }

  document.getElementById('notif-detail-title').innerHTML = `
    <div style="display:flex; align-items:center; gap:12px;">
        ${modalTitleIconHTML}
        <div style="font-family:'Georgia',serif; font-size:16px; font-weight:700; color:var(--dark-olive); letter-spacing:0.3px;">
            ${n.title === 'Item Restocked!' ? (n.product_names || 'Product Restocked') : (n.type === 'Inquiry' ? 'Inquiry Feedback' : (n.title || 'Notification'))}
        </div>
    </div>
  `;
  
  let btnHTML = `<button class="btn-primary" style="flex:1; border-radius:30px; padding:15px; font-weight:700; letter-spacing:1px; text-transform:uppercase; font-size:11px;" onclick="closeAllModals()">Understood</button>`;
  if (n.title === 'Item Restocked!' && n.snapshot_request) {
      btnHTML = `
        <button class="btn-primary" style="flex:1; border-radius:30px; padding:15px; font-weight:700; letter-spacing:1px; text-transform:uppercase; font-size:11px; background:transparent; color:var(--dark-olive); border:1px solid var(--border);" onclick="closeAllModals()">Close</button>
        <button class="btn-primary" style="flex:1; border-radius:30px; padding:15px; font-weight:700; letter-spacing:1px; text-transform:uppercase; font-size:11px;" onclick="closeAllModals(); navigate('product-detail', '${n.snapshot_request}')">View Product</button>
      `;
  } else if (n.type === 'Order' && n.productID) {
      btnHTML = `
        <button class="btn-primary" style="flex:1; border-radius:30px; padding:15px; font-weight:700; letter-spacing:1px; text-transform:uppercase; font-size:11px; background:transparent; color:var(--dark-olive); border:1px solid var(--border);" onclick="closeAllModals()">Close</button>
        <button class="btn-primary" style="flex:1; border-radius:30px; padding:15px; font-weight:700; letter-spacing:1px; text-transform:uppercase; font-size:11px;" onclick="closeAllModals(); navigate('product-detail', '${n.productID}')">View Item Page</button>
      `;
  }

  document.getElementById('notif-detail-body').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; border-bottom:1px solid #f0f0f0; padding-bottom:12px;">
        <div style="font-size:10px; color:${n.type==='Inquiry'?'#fb8500':'var(--olive)'}; font-weight:800; text-transform:uppercase; letter-spacing:2px; background:${n.type==='Inquiry'?'#fff3e0':'var(--sand)'}; padding:2px 8px; border-radius:4px;">
            ${n.title === 'Item Restocked!' ? 'RESTOCK ALERT' : (n.type || 'Alert')}
        </div>
        <div style="font-size:10px; color:var(--text-light); font-weight:500; font-family:'Inter',sans-serif;">${n.date}</div>
    </div>
    
    ${contentHTML}
    
    <div style="margin-top:32px; display:flex; gap:10px;">
      ${btnHTML}
    </div>
  `;
  openModal('modal-notification-detail');
}

function renderInquiryDetailModal(inq) {
  document.getElementById('notif-detail-title').innerHTML = `
    <div style="display:flex; align-items:center; gap:12px;">
        <div style="width:34px; height:34px; background:var(--sand); border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--olive); border:1px solid var(--border); flex-shrink:0;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-14 8.38 8.38 0 0 1 3.8.9L21 3z"/></svg>
        </div>
        <div style="font-family:'Georgia',serif; font-size:16px; font-weight:700; color:var(--dark-olive); letter-spacing:0.3px;">Inquiry Feedback</div>
    </div>
  `;
  
  let responsesHTML = inq.responses.map(r => `
      <div style="align-self:flex-start; max-width:90%;">
          <div style="font-size:9px; color:var(--olive); font-weight:700; margin-left:4px; margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px;">${r.admin_name}</div>
          <div style="background:var(--dark-olive); color:var(--cream); padding:14px 18px; border-radius:18px 18px 18px 4px; font-size:13px; line-height:1.6; box-shadow:0 6px 15px rgba(90,79,47,0.15); font-family:'Inter', sans-serif; white-space:pre-wrap;">${r.message}</div>
          <div style="font-size:9px; color:var(--text-light); margin-top:4px; margin-left:8px;">${r.date}</div>
      </div>
  `).join('');

  document.getElementById('notif-detail-body').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; border-bottom:1px solid #f0f0f0; padding-bottom:12px;">
        <div style="font-size:10px; color:#fb8500; font-weight:800; text-transform:uppercase; letter-spacing:2px; background:#fff3e0; padding:2px 8px; border-radius:4px;">${inq.inquiry_type}</div>
    </div>
    
    <div style="display:flex; flex-direction:column; gap:24px; padding:10px 0;">
        <!-- Customer Message -->
        <div style="align-self:flex-end; max-width:90%;">
            <div style="font-size:9px; color:var(--text-light); text-align:right; margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px;">You</div>
            <div style="background:#e8e4d8; color:var(--text-dark); padding:12px 16px; border-radius:18px 18px 4px 18px; font-size:12.5px; line-height:1.5; box-shadow:0 2px 8px rgba(0,0,0,0.04); font-family:'Inter', sans-serif;">
                ${inq.message}
            </div>
            <div style="font-size:9px; color:var(--text-light); text-align:right; margin-top:4px; margin-right:8px;">${inq.date}</div>
        </div>
        
        ${responsesHTML}
    </div>
    
    <div style="margin-top:32px; display:flex; gap:10px;">
      <button class="btn-primary" style="flex:1; border-radius:30px; padding:15px; font-weight:700; letter-spacing:1px; text-transform:uppercase; font-size:11px;" onclick="closeAllModals()">Understood</button>
    </div>
  `;
  openModal('modal-notification-detail');
}

/* ── ORDER DETAIL MODAL ── */
async function viewOrderDetail(orderID, overrideStatus = null, overrideRequest = null) {
  const res = await apiCall(`/api/orders/detail.php?id=${orderID}`);
  if (!res?.success) return;
  const o = res.data;
  const overlay = document.getElementById('modal-overlay');
  const modal = document.getElementById('modal-order-tracking');
  if (!modal) return;

  const timelineStatuses = o.order_mode === 'Pickup'
    ? ['Pending', 'Processing and Preparing to Pack', 'Packed and Ready for Pickup', 'Completed']
    : ['Pending', 'Processing', 'Packed and Ready to Ship', 'Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery', 'Delivered', 'Completed'];

  // Strictly base the current state on the latest milestone from notifications
  const latestSnapshot = overrideStatus || ((o.milestones && o.milestones.length > 0) 
    ? o.milestones[o.milestones.length - 1].snapshot_status 
    : 'Pending');

  const latestRequestType = overrideRequest || ((o.milestones && o.milestones.length > 0)
    ? o.milestones[o.milestones.length - 1].snapshot_request
    : (o.latest_request ? o.latest_request.request_type : null));

  const isRejectedNotif = (latestSnapshot === 'Rejected');
  
  let activeTimelineStatus = latestSnapshot;
  if (isRejectedNotif) {
    activeTimelineStatus = (latestRequestType === 'Refund') ? 'Delivered' : 'Processing';
  }

  // Map the raw active system status to the custom UI node
  let mappedActiveStatus = activeTimelineStatus;
  if (o.order_mode === 'Pickup') {
      if (activeTimelineStatus === 'Processing') mappedActiveStatus = 'Processing and Preparing to Pack';
      if (activeTimelineStatus === 'Packed' || activeTimelineStatus === 'Ready for Pickup') mappedActiveStatus = 'Packed and Ready for Pickup';
  } else {
      if (activeTimelineStatus === 'Packed' || activeTimelineStatus === 'Ready to Ship') mappedActiveStatus = 'Packed and Ready to Ship';
  }

  const timelineHTML = timelineStatuses.map((s, i) => {
    const latestIdx = timelineStatuses.indexOf(mappedActiveStatus);
    const isAchievedLocally = (i <= latestIdx) && (latestIdx !== -1);
    const isLatest = (s === mappedActiveStatus);
    
    // Reverse map to get the correct milestone date from the DB
    let searchStatuses = [s];
    if (s === 'Processing and Preparing to Pack') searchStatuses = ['Processing'];
    if (s === 'Packed and Ready for Pickup') searchStatuses = ['Ready for Pickup', 'Packed'];
    if (s === 'Packed and Ready to Ship') searchStatuses = ['Ready to Ship', 'Packed'];
    
    let milestone = null;
    if (o.milestones && o.milestones.length) {
        for (let j = o.milestones.length - 1; j >= 0; j--) {
            if (searchStatuses.includes(o.milestones[j].snapshot_status)) {
                milestone = o.milestones[j];
                break;
            }
        }
    }
    const mDate = (isAchievedLocally && milestone) ? milestone.milestone_date : null;
    const dateDisplay = mDate ? `<div style="font-size:9px; color:var(--text-light); margin-top:2px;">${formatDateDisplay(mDate)}</div>` : '';

    const dotClass = isAchievedLocally ? (isLatest ? 'active-dot' : 'done-dot') : 'pending-dot';
    const icon = isAchievedLocally ? (isLatest ? '●' : '✓') : '';
    return `<div class="tl-item"><div class="tl-dot ${dotClass}">${icon}</div><div><div class="tl-title">${s}</div>${dateDisplay}</div></div>`;
  }).join('');

  // Determine if we show Request Details based on being in a request lifecycle snapshot
  const isRequestState = ['Cancel Requested', 'Return Requested', 'Approved', 'Rejected'].includes(latestSnapshot);

  // Status mapping for the specialized request badge
  const getRequestBadgeLabel = (status, req) => {
    if (status === 'Cancel Requested' || status === 'Return Requested') return 'Request Pending';
    if (status === 'Approved') return 'Request Approved';
    if (status === 'Rejected') return 'Request Rejected';
    return 'Request ' + status;
  };

  // Main Product for Header
  const firstItem = o.items[0] || {};
  
  // Calculate Display Prices
  const subtotal = Number(o.subtotal || 0);
  const shippingFee = Number(o.shipping?.shipping_fee || 0);
  const voucherDiscount = Number(o.payment_total ? (subtotal + shippingFee - o.payment_total) : 0);
  const total = Number(o.payment_total || o.item_amount_due);

    // Strict alignment with system status

    let deliveryHTML = '';
    if ((o.order_mode === 'Ship' || o.order_mode === 'Delivery') && o.shipping) {
        const s = o.shipping;
        const sName = `${s.first_name || ''} ${s.last_name || ''}`.trim();
        const sAddress = `${s.home_address}, ${s.barangay ? s.barangay+', ' : ''}${s.city_municipality}, ${s.province ? s.province+', ' : ''}${s.region}, ${s.country_region} ${s.postal_code}`;
        
        deliveryHTML = `
        <div style="background:#fcfbf7; border:1px solid var(--border); padding:20px; border-radius:8px; margin-bottom:25px;">
            <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; letter-spacing:0.5px; font-weight:700; margin-bottom:12px; border-bottom:1px solid rgba(0,0,0,0.05); padding-bottom:8px;">Shipping Information</div>
            <div style="display:flex; gap:10px; margin-bottom:8px;">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--olive)" stroke-width="2" style="flex-shrink:0; margin-top:2px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
               <div>
                  <div style="font-size:13px; font-weight:700; color:var(--dark-olive); margin-bottom:2px;">${sName}</div>
                  <div style="font-size:12px; color:var(--text-mid); line-height:1.5;">${s.phone}<br/>${sAddress}</div>
               </div>
            </div>
            ${s.courier_name ? `
            <div style="margin-top:12px; padding-top:12px; border-top:1px dashed var(--border); font-size:12px; display:flex; justify-content:space-between;">
                <span style="color:var(--text-light);">Courier</span>
                <span style="font-weight:600; color:var(--dark-olive);">${s.courier_name}</span>
            </div>` : ''}
        </div>
        `;
    } else if (o.order_mode === 'Pickup' && o.pickup) {
        const p = o.pickup;
        const bName = `${p.b_first_name || ''} ${p.b_last_name || ''}`.trim();
        const bAddress = `${p.b_home_address || ''}, ${p.b_barangay ? p.b_barangay+', ' : ''}${p.b_city_municipality || ''}, ${p.b_province ? p.b_province+', ' : ''}${p.b_region || ''}, ${p.b_country_region || ''} ${p.b_postal_code || ''}`;
        
        deliveryHTML = `
        <div style="background:#fcfbf7; border:1px solid var(--border); padding:20px; border-radius:8px; margin-bottom:25px;">
            <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; letter-spacing:0.5px; font-weight:700; margin-bottom:12px; border-bottom:1px solid rgba(0,0,0,0.05); padding-bottom:8px;">Pickup & Customer Information</div>
            
            <div style="display:flex; gap:10px; margin-bottom:15px;">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--olive)" stroke-width="2" style="flex-shrink:0; margin-top:2px;"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
               <div>
                  <div style="font-size:12px; font-weight:700; color:var(--dark-olive); margin-bottom:2px;">Customer Address</div>
                  <div style="font-size:11px; color:var(--text-mid); line-height:1.5;">${bName} (${p.b_phone || ''})<br/>${bAddress}</div>
               </div>
            </div>

            <div style="display:flex; gap:10px; padding-top:12px; border-top:1px dashed var(--border);">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--olive)" stroke-width="2" style="flex-shrink:0; margin-top:2px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
               <div>
                  <div style="font-size:12px; font-weight:700; color:var(--dark-olive); margin-bottom:2px;">Store Pickup Point</div>
                  <div style="font-size:11px; color:var(--text-mid); line-height:1.5;">${p.pickup_point || 'Souveniria Physical Store'}<br/>${p.pickup_date ? 'Scheduled: ' + formatDateDisplay(p.pickup_date) + ' ' + (p.pickup_time||'') : ''}</div>
               </div>
            </div>
        </div>
        `;
    }

  document.getElementById('modal-tracking-body').innerHTML = `
    <!-- 1. PRODUCT HEADER (ALL ITEMS) -->
    <div id="tracking-items-list" style="margin-bottom:20px; border-bottom:1px solid var(--border); padding-bottom:5px;">
      ${(o.items || []).map(item => `
        <div style="display:flex; gap:15px; align-items:start; padding-bottom:15px; margin-bottom:15px; border-bottom:1px dashed var(--border);">
          <div style="width:70px; height:70px; background:var(--card-bg); border:1px solid var(--border); border-radius:4px; flex-shrink:0; background:url(${BASE}/${item.primary_image}) center/cover;"></div>
          <div style="flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:start;">
              <h3 style="margin:0 0 3px 0; font-size:15px; color:var(--dark-olive);">${item.name}</h3>
              <span style="font-size:14px; font-weight:700; color:var(--olive);">₱${Number(item.price_at_purchase || item.current_price || 0).toLocaleString()}</span>
            </div>
            <p style="margin:0 0 8px 0; font-size:11px; color:var(--text-mid); line-height:1.4; max-height:30px; overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;">${item.description || 'Quality souvenir from the heart of Bicol.'}</p>
            <div style="display:flex; flex-direction:column; gap:5px; font-size:11px; margin-bottom:8px;">
              ${item.variant_label ? `<span style="color:var(--text-light);"><b>Variant:</b> ${item.variant_label}</span>` : ''}
              ${item.custom_text || item.custom_font || item.custom_color || item.custom_size || item.custom_design ? `
                <div style="background:rgba(0,0,0,0.03); padding:6px 10px; border-radius:4px; border-left:2px solid var(--olive); margin-top:5px;">
                  <div style="font-size:10px; color:var(--text-light); text-transform:uppercase; font-weight:700; margin-bottom:4px; letter-spacing:0.5px;">Personalization Details</div>
                  ${item.custom_text ? `<div style="font-size:13px; font-weight:600; color:var(--dark-olive); margin-bottom:4px; font-family:'${item.custom_font || 'Georgia'}', serif;">"${item.custom_text}"</div>` : ''}
                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:5px; color:var(--text-mid);">
                    ${item.custom_font ? `<span>Font: ${item.custom_font}</span>` : ''}
                    ${item.custom_color ? `<span>Color: ${item.custom_color}</span>` : ''}
                  </div>
                </div>
              ` : ''}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px;">
              <span></span>
              <span style="color:var(--text-mid); font-weight:600;">Quantity: ${item.quantity}</span>
            </div>
          </div>
        </div>
      `).join('')}
    </div>

    <!-- 2. REFERENCE & CALCULATION -->
    <div style="background:var(--cream); padding:20px; border-radius:8px; margin-bottom:25px; border:1px solid rgba(0,0,0,0.05);">
      <div style="display:flex; justify-content:space-between; margin-bottom:12px; font-size:13px;">
          <span style="color:var(--text-light);">Reference ID</span>
          <span style="font-weight:600; color:var(--dark-olive); letter-spacing:0.5px;">${o.reference_number}</span>
      </div>
      
      <div style="border-top:1px dashed var(--border); padding-top:12px; margin-top:5px;">
        <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:12px;">
          <span>Item Subtotal</span>
          <span>₱${subtotal.toLocaleString()}</span>
        </div>
        ${shippingFee > 0 ? `
          <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:12px;">
            <span>Shipping Fee</span>
            <span>+ ₱${shippingFee.toLocaleString()}</span>
          </div>` : ''}
        ${voucherDiscount > 0 ? `
          <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:12px; color:var(--accent);">
            <span>Voucher Discount</span>
            <span>- ₱${voucherDiscount.toLocaleString()}</span>
          </div>` : ''}
        <div style="display:flex; justify-content:space-between; margin-top:10px; font-size:14px; font-weight:700; color:var(--dark-olive);">
          <span>Total Amount</span>
          <span>₱${total.toLocaleString()}</span>
        </div>
      </div>

      <div style="margin-top:15px; display:flex; justify-content:space-between; align-items:center;">
        <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Payment Method</div>
        <div style="font-size:13px; font-weight:600; color:var(--olive);">
          ${(o.order_mode === 'Pickup' && o.payment_category === 'COD') ? 'Cash on Pickup' : o.payment_category} (${o.order_mode})
        </div>
      </div>
    </div>

    <!-- 2.5 DELIVERY INFO -->
    ${deliveryHTML}

    <!-- 3. ORDER TIME -->
    <div style="text-align:center; margin-bottom:25px;">
       <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; font-weight:700; margin-bottom:4px;">Order Time</div>
       <div style="font-size:14px; font-weight:500; color:var(--text-dark);">${formatDateDisplay(o.order_date)}</div>
    </div>

    <!-- 4. TIMELINE AND/OR REQUEST INFO -->
    ${isRequestState && o.latest_request ? `
      <div style="background:#fffcf0; border:1px solid #fbd38d; padding:20px; border-radius:8px; margin-bottom:30px;">
        <div style="font-size:13px; font-weight:700; color:#975a16; margin-bottom:12px; text-transform:uppercase; letter-spacing:0.5px;">${o.latest_request.request_type} Request Details</div>
        
        <div style="margin-bottom:15px; padding-bottom:15px; border-bottom:1px dashed #fbd38d;">
          <div style="font-size:11px; color:#b7791f; text-transform:uppercase; font-weight:600; margin-bottom:4px;">Issue / Reason</div>
          <div style="font-size:14px; font-weight:600; color:#744210;">${o.latest_request.reason}</div>
          <div style="font-size:13px; color:#975a16; margin-top:5px; line-height:1.4;">${o.latest_request.description || 'No additional details provided.'}</div>
        </div>

        ${(latestSnapshot === 'Rejected' && o.latest_request.status === 'Rejected') ? `
           <div style="background:#fff5f5; border:1px solid #feb2b2; padding:12px; border-radius:6px;">
             <div style="font-size:11px; color:#c53030; text-transform:uppercase; font-weight:700; margin-bottom:4px;">Administrator Feedback (Rejected)</div>
             <div style="font-size:13px; color:#9b2c2c; font-style:italic;">"${o.latest_request.rejection_reason || 'Request could not be processed at this time.'}"</div>
           </div>
        ` : ''}
        
        <div style="margin-top:15px; text-align:center;">
          <span class="status-badge status-${(o.latest_request.status || 'pending').toLowerCase()}" style="padding:6px 15px; font-size:12px;">
            ${getRequestBadgeLabel(latestSnapshot, o.latest_request)}
          </span>
        </div>
      </div>
    ` : ''}

    ${(!isRequestState || isRejectedNotif) ? `
      <div style="font-size:11px; color:var(--text-light); text-transform:uppercase; font-weight:700; text-align:center; margin-bottom:15px; letter-spacing:0.5px;">Order Progress</div>
      <div class="modal-timeline" style="margin-bottom:30px;">
        ${timelineHTML}
      </div>
    ` : ''}

    <!-- 5. FOOTER DESCRIPTION -->
    ${(!isRequestState || isRejectedNotif) ? `
    <div style="padding:15px; background:#f8f9fa; border-radius:6px; text-align:center; border:1px solid var(--border);">
      <p style="margin:0; font-size:13px; color:var(--text-mid); font-style:italic;">
        Current Order Status: <strong style="color:var(--dark-olive);">${mappedActiveStatus}</strong>
      </p>
    </div>
    ` : ''}
  `;

  overlay.style.display = 'block';
  modal.style.display = 'block';
}

async function showOrderDetailFull(orderID) {
  const res = await apiCall(`/api/orders/detail.php?id=${orderID}`);
  if (!res?.success) return;
  const o = res.data;
  const overlay = document.getElementById('modal-overlay');
  const modal = document.getElementById('modal-order-detail-full');
  if (!modal) return;

  // Ordered Products HTML
  const productsHTML = (o.items || []).map(item => {
    // Collect customization details if present
    let customHtml = '';
    if (item.custom_text || item.custom_font || item.custom_color || item.custom_size || item.custom_design) {
      customHtml = `
        <div style="margin-top: 8px; padding: 10px 14px; background: rgba(0,0,0,0.02); border-left: 3px solid var(--olive); border-radius: 4px; font-size: 12px; color: var(--text-dark);">
          <div style="font-weight: 700; font-size: 10px; color: var(--text-light); text-transform: uppercase; margin-bottom: 4px; letter-spacing: 0.5px;">Personalization details</div>
          ${item.custom_text ? `<div style="font-size: 14px; font-weight: 600; font-family: '${item.custom_font || 'Georgia'}', serif; margin-bottom: 4px;">"${item.custom_text}"</div>` : ''}
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 11.5px; color: var(--text-mid);">
            ${item.custom_font ? `<span><b>Font:</b> ${item.custom_font}</span>` : ''}
            ${item.custom_color ? `<span><b>Color:</b> ${item.custom_color}</span>` : ''}
            ${item.custom_size ? `<span><b>Size:</b> ${item.custom_size}</span>` : ''}
            ${item.custom_design ? `<span><b>Design:</b> ${item.custom_design}</span>` : ''}
          </div>
        </div>
      `;
    }

    return `
      <div style="display: flex; gap: 16px; padding: 15px 0; border-bottom: 1px dashed var(--border); align-items: start;">
        <div style="width: 75px; height: 75px; border-radius: 6px; border: 1px solid var(--border); background: url('${BASE}/${item.primary_image}') center/cover no-repeat; flex-shrink: 0;"></div>
        <div style="flex-grow: 1;">
          <div style="display: flex; justify-content: space-between; align-items: start;">
            <h4 style="margin: 0; font-family: 'Georgia', serif; font-size: 16px; color: var(--text-dark);">${item.name}</h4>
            <span style="font-weight: 700; color: var(--olive); font-size: 15px;">₱${Number(item.price_at_purchase || item.current_price).toLocaleString()}</span>
          </div>
          ${item.variant_label ? `<div style="font-size: 11px; color: var(--text-mid); margin: 3px 0;"><b>Variant:</b> ${item.variant_label}</div>` : ''}
          <div style="font-size: 11px; color: var(--text-light); margin-top: 4px;">Quantity: ${item.quantity}</div>
          ${customHtml}
        </div>
      </div>
    `;
  }).join('');

  // Shipping or Pickup Details
  let shippingHTML = '';
  if (o.order_mode === 'Pickup' && o.pickup) {
    const p = o.pickup;
    const bName = `${p.b_first_name || ''} ${p.b_last_name || ''}`.trim();
    const bAddress = `${p.b_home_address || ''}, ${p.b_barangay ? p.b_barangay+', ' : ''}${p.b_city_municipality || ''}, ${p.b_province ? p.b_province+', ' : ''}${p.b_region || ''}, ${p.b_country_region || ''} ${p.b_postal_code || ''}`;
    
    shippingHTML = `
      <div style="background: #FAF9F5; border: 1px solid var(--border); padding: 16px; border-radius: 8px; margin-bottom: 20px;">
        <div style="font-size: 11px; font-weight: 700; color: var(--text-light); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 6px; margin-bottom: 10px;">Pickup & Customer Information</div>
        <div style="font-size: 13px; color: var(--text-dark); line-height: 1.6;">
          <div style="margin-bottom: 8px;">
            <span style="font-weight: 700; color: var(--dark-olive);">Customer Name:</span> ${bName} (${p.b_phone || '---'})
          </div>
          <div style="margin-bottom: 8px;">
            <span style="font-weight: 700; color: var(--dark-olive);">Billing Address:</span> ${bAddress}
          </div>
          <div style="padding-top: 8px; border-top: 1px dashed rgba(0,0,0,0.05); margin-top: 8px;">
            <span style="font-weight: 700; color: var(--dark-olive);">Store Pickup Point:</span> ${p.pickup_point || 'Souveniria Physical Store'}
          </div>
          <div>
            <span style="font-weight: 700; color: var(--dark-olive);">Scheduled Time:</span> ${p.pickup_date ? formatDateDisplay(p.pickup_date) + ' ' + (p.pickup_time || '') : 'Not scheduled'}
          </div>
        </div>
      </div>
    `;
  } else if (o.shipping) {
    const s = o.shipping;
    const sName = `${s.first_name || ''} ${s.last_name || ''}`.trim();
    const sAddress = `${s.home_address}, ${s.barangay ? s.barangay+', ' : ''}${s.city_municipality}, ${s.province ? s.province+', ' : ''}${s.region}, ${s.country_region} ${s.postal_code}`;
    
    shippingHTML = `
      <div style="background: #FAF9F5; border: 1px solid var(--border); padding: 16px; border-radius: 8px; margin-bottom: 20px;">
        <div style="font-size: 11px; font-weight: 700; color: var(--text-light); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 6px; margin-bottom: 10px;">Shipping Information</div>
        <div style="font-size: 13px; color: var(--text-dark); line-height: 1.6;">
          <div style="margin-bottom: 8px;">
            <span style="font-weight: 700; color: var(--dark-olive);">Recipient Name:</span> ${sName} (${s.phone || '---'})
          </div>
          <div style="margin-bottom: 8px;">
            <span style="font-weight: 700; color: var(--dark-olive);">Delivery Address:</span> ${sAddress}
          </div>
          ${s.courier_name ? `
            <div style="padding-top: 8px; border-top: 1px dashed rgba(0,0,0,0.05); margin-top: 8px;">
              <span style="font-weight: 700; color: var(--dark-olive);">Courier Service:</span> ${s.courier_name}
              ${((s.courier_name || '').toLowerCase().includes('express') || o.status === 'Pickup by Trusted Courier' || o.status === 'In Transit' || o.status === 'Arrived at Local Delivery Hub' || o.status === 'Item Out for Delivery' || o.status === 'Delivered') ? `
                <div style="font-size: 11px; color: var(--primary); font-weight: 600; margin-top: 2px;">
                  Timeline: ${(s.courier_name || '').toLowerCase().includes('express') ? '1-2 business days' : '3-5 business days'}
                </div>
                <div style="font-size: 11px; color: var(--text-mid); margin-top: 2px;">
                  ${(s.courier_name || '').toLowerCase().includes('express') ? 'Fast-tracked delivery for urgent orders.' : 'Safe and reliable delivery to your doorstep.'}
                </div>
              ` : ''}
            </div>
            <div style="margin-top: 4px;">
              <span style="font-weight: 700; color: var(--dark-olive);">Shipping Fee:</span> ₱${Number(s.shipping_fee || 0).toLocaleString()}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // Payment Details
  const subtotal = Number(o.subtotal || 0);
  const shippingFee = Number(o.shipping?.shipping_fee || 0);
  const total = Number(o.payment_total || o.item_amount_due);
  const voucherDiscount = Number(o.payment_total ? (subtotal + shippingFee - o.payment_total) : 0);

  const paymentHTML = `
    <div style="background: var(--cream); border: 1px solid var(--border); padding: 16px; border-radius: 8px; margin-bottom: 20px;">
      <div style="font-size: 11px; font-weight: 700; color: var(--text-light); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 6px; margin-bottom: 10px;">Payment Details</div>
      <div style="font-size: 13px; color: var(--text-dark); line-height: 1.6;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Subtotal:</span>
          <span style="font-weight: 600;">₱${subtotal.toLocaleString()}</span>
        </div>
        ${shippingFee > 0 ? `
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Shipping Fee:</span>
            <span style="font-weight: 600;">+ ₱${shippingFee.toLocaleString()}</span>
          </div>
        ` : ''}
        ${voucherDiscount > 0 ? `
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: var(--accent);">
            <span>Voucher Discount:</span>
            <span style="font-weight: 600;">- ₱${voucherDiscount.toLocaleString()}</span>
          </div>
        ` : ''}
        <div style="display: flex; justify-content: space-between; margin-top: 8px; padding-top: 8px; border-top: 1px dashed rgba(0,0,0,0.08); font-size: 15px; font-weight: 700; color: var(--dark-olive);">
          <span>Total Paid:</span>
          <span>₱${total.toLocaleString()}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: var(--text-mid);">
          <span>Method:</span>
          <span style="font-weight: 600;">${o.payment_category} (${o.order_mode})</span>
        </div>
      </div>
    </div>
  `;

  // Status Timelines from the Update Table & Related Tables
  let statuses = [];
  
  // 1. Pending (Customer Initiated order placement)
  const pendMap = getMappedAuditLog('Pending', o.order_mode);
  statuses.push({
    title: pendMap.title,
    desc: pendMap.desc,
    date: o.created_date || o.order_date,
    origin: 'Customer'
  });

  let hasCompletedFullLog = false;

  // 2. Update Table Logs (Queried from the Update table)
  if (o.update_table_logs && o.update_table_logs.length) {
    o.update_table_logs.forEach(up => {
      let cleanDesc = (up.update_description || '').replace(/#SOU-[0-9]{8}-ORD-[0-9]{4}/gi, '');
      cleanDesc = cleanDesc.trim();
      
      if (cleanDesc.includes('Completed')) hasCompletedFullLog = true;
      
      const mapped = getMappedAuditLog(cleanDesc, o.order_mode);
      
      if (!statuses.find(l => l.title === mapped.title)) {
          statuses.push({
            title: mapped.title,
            desc: mapped.desc,
            date: up.date,
            origin: up.adminID ? 'Admin' : 'System'
          });
      }
    });
  }

  // 3. Customer Requests (Cancellation / Return / Refund requests from related tables)
  if (o.all_requests && o.all_requests.length) {
    o.all_requests.forEach(req => {
      statuses.push({
        title: `${req.request_type} Request Created`,
        desc: `Reason: ${req.reason}. Details: ${req.description || 'N/A'}. Current Request Status: ${req.status}`,
        date: req.created_at,
        origin: 'Customer'
      });
    });
  }

  // 4. Completed (Customer receive action)
  if (o.status === 'Completed' && !hasCompletedFullLog) {
    const compMap = getMappedAuditLog('Completed', o.order_mode);
    const compTime = o.review ? o.review.date : null;
    statuses.push({
      title: compMap.title,
      desc: compMap.desc,
      date: compTime || o.created_date,
      origin: 'Customer'
    });
  }

  // Sort chronological
  statuses.sort((a, b) => new Date(a.date) - new Date(b.date));

  // Build HTML for timeline
  const timelineHTML = statuses.map(s => {
    return `
      <div style="position: relative; padding-left: 24px; padding-bottom: 20px; border-left: 2px solid var(--border); margin-left: 8px;">
        <div style="position: absolute; left: -7px; top: 0; width: 12px; height: 12px; border-radius: 50%; background: ${s.origin === 'Admin' ? 'var(--gold)' : (s.origin === 'Customer' ? 'var(--olive)' : '#888')}; border: 2px solid #fff; box-shadow: 0 0 0 2px var(--border);"></div>
        <div style="font-size: 13.5px; font-weight: 700; color: var(--dark-olive); margin-bottom: 4px;">${s.title}</div>
        ${s.desc ? `<div style="font-size: 12px; color: var(--text-mid); line-height: 1.4; margin-bottom: 6px;">${s.desc}</div>` : ''}
        <div style="font-size: 11px; font-family: monospace; color: var(--text-light); font-weight: 600;">
          Status Date: ${formatDateTimeDisplay(s.date)}
        </div>
      </div>
    `;
  }).join('');

  // cancellation / Refund requests log overview
  let requestSection = '';
  if (o.all_requests && o.all_requests.length) {
    requestSection = `
      <div style="background: #FFFDF5; border: 1px solid #FBD38D; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
        <div style="font-size: 11px; font-weight: 700; color: #B7791F; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid rgba(183,121,31,0.15); padding-bottom: 6px; margin-bottom: 10px;">Cancellation & Refund Log</div>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          ${o.all_requests.map(req => `
            <div style="font-size: 12.5px; line-height: 1.5; padding-bottom: 10px; border-bottom: 1px dashed rgba(183,121,31,0.15);">
              <div><span style="font-weight: 700; color: #744210;">Request Type:</span> ${req.request_type}</div>
              <div><span style="font-weight: 700; color: #744210;">Reason:</span> ${req.reason}</div>
              <div><span style="font-weight: 700; color: #744210;">Explanation:</span> ${req.description || 'None'}</div>
              <div><span style="font-weight: 700; color: #744210;">Request Status:</span> <span style="font-weight:700;" class="status-${req.status.toLowerCase()}">${req.status}</span></div>
              <div style="font-size: 11px; color: var(--text-light); margin-top: 4px; font-family: monospace;">Requested Date: ${formatDateTimeDisplay(req.created_at)}</div>
              ${req.rejection_reason ? `<div style="margin-top: 6px; padding: 6px 10px; background: #FFF5F5; border-left: 2px solid #E53E3E; font-size: 12px; color: #C53030;"><b>Admin Feedback:</b> "${req.rejection_reason}"</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Set Modal Inner Content
  document.getElementById('modal-detail-full-body').innerHTML = `
    <!-- Header -->
    <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 12px; margin-bottom: 20px; align-items: center;">
      <div>
        <div style="font-size: 11px; color: var(--text-light); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Order Identifier</div>
        <div style="font-family: 'Georgia', serif; font-size: 20px; font-weight: 700; color: var(--dark-olive);">Order Ref: #${o.reference_number}</div>
      </div>
      <div style="text-align: right;">
        <span class="status-badge status-${o.status.toLowerCase()}" style="padding: 6px 14px; font-size: 11px; text-transform: uppercase; font-weight: 700; border-radius: 30px;">
          ${o.status}
        </span>
      </div>
    </div>

    <!-- Products list -->
    <div style="margin-bottom: 25px;">
      <h3 style="font-family: 'Georgia', serif; font-size: 16px; color: var(--dark-olive); margin-bottom: 12px; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 6px;">Purchased Artisanal items</h3>
      ${productsHTML}
    </div>

    <!-- Details Grid -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px;">
      ${shippingHTML}
      ${paymentHTML}
    </div>

    <!-- Request Details Log -->
    ${requestSection}

    <!-- Timeline Progress -->
    <div>
      <h3 style="font-family: 'Georgia', serif; font-size: 16px; color: var(--dark-olive); margin-bottom: 15px; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 6px;">Order Progress & Timestamp Logs</h3>
      <div style="padding-top: 10px;">
        ${timelineHTML}
      </div>
    </div>
  `;

  overlay.style.display = 'block';
  modal.style.display = 'block';
}

/* ── REVIEWS ── */
function openReviewModal(orderID) {
  const overlay = document.getElementById('modal-overlay');
  const modal = document.getElementById('modal-review');
  document.getElementById('modal-review-body').innerHTML = `
    <div class="form-group"><label>Rating</label>
      <div id="review-stars" style="font-size:24px;cursor:pointer;color:var(--border);">
        ${[1,2,3,4,5].map(i => `<span data-val="${i}" onclick="setRating(${i})" onmouseover="hoverRating(${i})" onmouseout="resetRating()">★</span>`).join('')}
      </div>
    </div>
    <div class="form-group"><label>Review</label><textarea id="review-text" rows="4" style="width:100%;border:1px solid var(--border);padding:9px 12px;font-size:13px;font-family:'Segoe UI',Arial,sans-serif;resize:vertical;"></textarea></div>
    <button class="btn-primary" style="width:100%;" onclick="submitReview('${orderID}')">Submit Review</button>`;
  overlay.style.display = 'block';
  modal.style.display = 'block';
  window._reviewRating = 0;
}

function setRating(val) {
  window._reviewRating = val;
  document.querySelectorAll('#review-stars span').forEach((s,i) => s.style.color = i < val ? 'var(--gold)' : 'var(--border)');
}
function hoverRating(val) { document.querySelectorAll('#review-stars span').forEach((s,i) => s.style.color = i < val ? 'var(--gold)' : 'var(--border)'); }
function resetRating() { setRating(window._reviewRating || 0); }

async function submitReview(orderID) {
  if (!window._reviewRating) { showToast('Please select a rating', '!'); return; }
  const res = await apiCall('/api/reviews/submit.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({orderID, rating:window._reviewRating, description:document.getElementById('review-text').value}) });
  if (res?.success) { 
    closeAllModals(); 
    showToast('Review submitted!', '★'); 
    loadPurchaseOrders(window.currentPurchaseTab || '');
    if (typeof currentProduct !== 'undefined' && currentProduct && currentProduct.productID) {
        loadProductDetail(currentProduct.productID);
    }
  }
  else showToast(res?.message || 'Failed', '✗');
}

/* ── AUTH ── */
async function handleLogin(e) {
  e.preventDefault();
  const res = await apiCall('/api/auth/login.php', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({email:document.getElementById('login-email').value, password:document.getElementById('login-password').value, role_hint:'customer'})
  });
  if (res?.success) { 
    window.location.replace('#home');
    window.location.reload(); 
  }
  else showToast(res?.message || 'Login failed', '✗');
}

async function handleRegister(e) {
  e.preventDefault();
  
  const regData = {
    name: document.getElementById('reg-name').value, 
    email: document.getElementById('reg-email').value,
    password: document.getElementById('reg-password').value, 
    confirm_password: document.getElementById('reg-confirm').value,
    contact_number: document.getElementById('reg-contact').value,
    region: document.getElementById('reg-region').value,
    province: document.getElementById('reg-province').value, 
    city_municipality: document.getElementById('reg-city').value,
    barangay: document.getElementById('reg-barangay').value
  };

  if (!regData.name) { showToast('! Full Name is required', '!'); return; }
  if (!regData.email) { showToast('! Email is required', '!'); return; }
  // Email validation regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(regData.email)) { showToast('! Invalid Email format', '!'); return; }

  if (!regData.password) { showToast('! Password is required', '!'); return; }
  if (regData.password.length < 8) { showToast('! Password must be at least 8 characters', '!'); return; }
  if (regData.password !== regData.confirm_password) { showToast('! Passwords do not match', '!'); return; }

  if (!regData.contact_number) { showToast('! Phone Number is required', '!'); return; }
  // Contact number validation: 11 digits, starts with 09
  const phoneRegex = /^09\d{9}$/;
  if (!phoneRegex.test(regData.contact_number)) { 
    showToast('! Phone Number must be 11 digits starting with 09', '!'); 
    return; 
  }

  if (!regData.region || !regData.province || !regData.city_municipality) {
    showToast('! Complete address is required', '!');
    return;
  }

  const res = await apiCall('/api/auth/register.php', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify(regData)
  });
  
  if (res?.success) { 
    window.location.replace('#home');
    window.location.reload(); 
  }
  else showToast(res?.message || 'Registration failed', '✗');
}

async function validateResetEmail() {
  const email = document.getElementById('forgot-email').value.trim();
  const resDiv = document.getElementById('forgot-result');
  if (!email) { showToast('Please enter your email', '✗'); return; }

  resDiv.innerHTML = '<div style="color:var(--text-light);font-size:12px;">Validating...</div>';
  resDiv.style.display = 'block';

  const res = await apiCall('/api/auth/forgot_password.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'validate', email })
  });

  if (res?.success) {
    resDiv.style.display = 'none';
    document.getElementById('forgot-step-1').style.display = 'none';
    document.getElementById('forgot-step-2').style.display = 'block';
    document.getElementById('display-reset-email').textContent = email;
    document.getElementById('forgot-step-text').textContent = 'Set your new secure password';
    showToast('Email verified!', '✓');
  } else {
    resDiv.innerHTML = `<div style="color:var(--accent);font-size:12px;">${res?.message || 'Verification failed'}</div>`;
  }
}

async function executePasswordReset() {
  const email = document.getElementById('display-reset-email').textContent;
  const new_password = document.getElementById('forgot-password').value;
  const confirm_password = document.getElementById('forgot-confirm').value;
  const resDiv = document.getElementById('forgot-result');

  if (!new_password) { showToast('Enter a new password', '✗'); return; }
  if (new_password !== confirm_password) {
    resDiv.innerHTML = '<div style="color:var(--accent);font-size:12px;margin-bottom:10px;">Passwords do not match.</div>';
    resDiv.style.display = 'block';
    return;
  }

  resDiv.innerHTML = '<div style="color:var(--text-light);font-size:12px;">Updating password...</div>';
  resDiv.style.display = 'block';

  const res = await apiCall('/api/auth/forgot_password.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'reset', email, new_password, confirm_password })
  });

  if (res?.success) {
    showToast('Password updated!', '✓');
    navigate('login', { resetSuccess: true });
  } else {
    resDiv.innerHTML = `<div style="color:var(--accent);font-size:12px;">${res?.message || 'Update failed'}</div>`;
  }
}

function confirmPasswordUpdate() {
  const new_password = document.getElementById('forgot-password').value;
  if (!new_password || new_password.length < 6) {
    showToast('Password must be at least 6 characters', '✗');
    return;
  }
  showConfirmModal('Confirm Reset', 'Are you sure you want to update your password? You will be logged out of other sessions.', executePasswordReset);
}

function togglePasswordSVG(id, svg) {
  const input = document.getElementById(id);
  const path = svg.querySelector('path');
  if (input.type === 'password') {
    input.type = 'text';
    // Eye Open path
    path.setAttribute('d', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z');
  } else {
    input.type = 'password';
    // Eye Closed path (with line through)
    path.setAttribute('d', 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22');
  }
}

function logout() {
  showConfirmModal('Confirm Logout', 'Are you sure you want to securely log out of your account?', async () => {
    await apiCall('/api/auth/logout.php');
    location.href = window.SOUVENIRIA.baseUrl + '/';
  });
}

/* ── INQUIRY ── */
async function submitInquiry(e) {
  e.preventDefault();
  if (!window.SOUVENIRIA.isLoggedIn) { navigate('login'); return; }
  const res = await apiCall('/api/inquiries/submit.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({inquiry_type:document.getElementById('inq-type').value, message:document.getElementById('inq-message').value}) });
  if (res?.success) { showToast('Inquiry submitted!', '✓'); document.getElementById('inq-message').value = ''; }
  else showToast(res?.message || 'Failed', '✗');
}

/* ── SEARCH ── */
function toggleSearchBar() { const el = document.getElementById('search-bar'); el.style.display = el.style.display==='none'?'block':'none'; }
function doSearch() {
  productsSearch = document.getElementById('search-input').value;
  navigate('products');
}

/* ── MODALS ── */
function openModal(id) {
  console.log('[SOUVENIRIA] openModal called for:', id);
  const m = document.getElementById(id);
  const overlay = document.getElementById('modal-overlay');
  if (m) m.style.display = 'block';
  if (overlay) overlay.style.display = 'block';
}

function closeAllModals() {
  console.log('[SOUVENIRIA] closeAllModals called');
  document.querySelectorAll('.site-modal').forEach(m => m.style.display = 'none');
  const overlay = document.getElementById('modal-overlay');
  if (overlay) overlay.style.display = 'none';
}

/* ── FAQ ── */
function toggleFaq(btn) {
  const a = btn.nextElementSibling;
  a.classList.toggle('open');
  const icon = btn.querySelector('.faq-icon');
  icon.textContent = a.classList.contains('open') ? '∧' : '∨';
}

/* ── TOAST ── */
function showToast(msg, icon) {
  const t = document.getElementById('toast');
  t.textContent = (icon ? icon + ' ' : '') + msg;
  t.style.display = 'block'; t.style.opacity = '1';
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.style.display = 'none', 300); }, 2500);
}

function showConfirmModal(title, text, confirmCallback, confirmText = 'Confirm', cancelText = 'Cancel', cancelCallback = null) {
  let overlay = document.getElementById('global-confirm-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'global-confirm-overlay';
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
      <div class="confirm-modal">
        <h4 id="gc-title"></h4>
        <p id="gc-text"></p>
        <div class="confirm-btns">
          <button class="confirm-btn-no" id="gc-no">Cancel</button>
          <button class="confirm-btn-yes" id="gc-yes">Confirm</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  }
  document.getElementById('gc-title').textContent = title;
  const textEl = document.getElementById('gc-text');
  textEl.innerHTML = text;
  textEl.className = 'confirm-modal-text';
  
  document.getElementById('gc-no').textContent = cancelText;
  document.getElementById('gc-yes').textContent = confirmText;
  
  document.getElementById('gc-no').onclick = () => { 
    overlay.classList.remove('show'); 
    if (cancelCallback) cancelCallback();
  };
  document.getElementById('gc-yes').onclick = () => { 
    overlay.classList.remove('show'); 
    if(confirmCallback) confirmCallback(); 
  };
  
  overlay.classList.add('show');
}

async function updateNotificationBadge() {
  if (!window.SOUVENIRIA?.isLoggedIn) return;
  const res = await apiCall('/api/notifications/customer.php');
  const count = parseInt(res?.data?.unread_count || 0);
  renderBadge('#notif-badge-parent', 'notif-badge', count);
}

function startBannerCarousel() {
  const banners = window.SOUVENIRIA.banners;
  if (!banners || !banners.length) return;
  
  const hero = document.getElementById('hero-banner');
  if (!hero) return;
  
  const updateBanner = () => {
    const b = banners[bannerIndex];
    hero.style.background = `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url('${BASE}/${b.image_path}') center/cover no-repeat, #8b7d4e`;
    const h1 = hero.querySelector('h1');
    const p = hero.querySelector('p');
    if (h1) h1.textContent = b.title;
    if (p) p.textContent = b.description;
    bannerIndex = (bannerIndex + 1) % banners.length;
  };
  
  updateBanner();
  if (banners.length > 1) {
    if (window._bannerTimer) clearInterval(window._bannerTimer);
    window._bannerTimer = setInterval(updateBanner, 5000);
  }
}

// All cart operations have been moved to follow standard API patterns.

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  const hash = window.location.hash.substring(1);
  if (hash) {
    if (hash.includes('/')) {
      const parts = hash.split('/');
      navigate(parts[0], parts[1], false);
    } else {
      navigate(hash, null, false);
    }
  } else {
    navigate('home', null, false);
  }
  if (window.SOUVENIRIA.isLoggedIn) {
    updateNotificationBadge();
    updateCartBadge();

    // Start background polling for real-time updates (every 30 seconds)
    setInterval(() => {
      updateNotificationBadge();
      updateCartBadge();
    }, 30000);
  }
});

window.addEventListener('hashchange', () => {
  const hash = window.location.hash.substring(1);
  if (!hash) { navigate('home', null, false); return; }
  
  let page = hash;
  let data = null;
  if (hash.includes('/')) {
    const parts = hash.split('/');
    page = parts[0];
    data = parts[1];
  }
  
  if (page !== currentPage) {
    navigate(page, data, false);
  }
});



/* ── PSGC ADDRESS SELECTOR ── */
async function initializeAddressCascades(prefix, defaults = {}) {
  const regSel = document.getElementById(prefix + 'region');
  const provSel = document.getElementById(prefix + 'province');
  const citySel = document.getElementById(prefix + 'city');
  const brgySel = document.getElementById(prefix + 'barangay');
  
  if (!regSel || !provSel || !citySel || !brgySel) return;

  const resetSel = (sel, text) => { sel.innerHTML = `<option value="">${text}</option>`; sel.disabled = true; };
  const addOpt = (sel, val, text, code) => { 
    const opt = document.createElement('option');
    opt.value = val; opt.textContent = text; opt.dataset.code = code;
    sel.appendChild(opt); 
  };
  const setSelVal = (sel, val) => {
    for(let i=0; i<sel.options.length; i++) {
        // loose equality to match case sensitivity issues, though API is strict
      if(sel.options[i].value.toLowerCase() === val.toLowerCase() || sel.options[i].textContent.toLowerCase() === val.toLowerCase()) { 
        sel.selectedIndex = i; 
        return true; 
      }
    }
    return false;
  };

  resetSel(provSel, 'Select Province');
  resetSel(citySel, 'Select City/Municipality');
  resetSel(brgySel, 'Select Barangay');

  try {
    const res = await fetch('https://psgc.gitlab.io/api/regions/');
    let regions = await res.json();
    
    // Formatting logic as requested
    regions.forEach(r => {
      let displayName = r.name;
      if (r.name === 'NCR') displayName = 'NCR (National Capital Region)';
      else if (r.name === 'CAR') displayName = 'CAR (Cordillera Administrative Region)';
      else if (r.name === 'BARMM') displayName = 'BARMM (Bangsamoro Autonomous Region in Muslim Mindanao)';
      else if (r.name === 'MIMAROPA Region') displayName = 'Region IV-B (MIMAROPA Region)';
      else if (r.regionName && r.regionName.startsWith('Region')) displayName = `${r.regionName} (${r.name})`;
      r.computedDisplay = displayName;
    });

    regions.sort((a,b) => a.computedDisplay.localeCompare(b.computedDisplay));
    
    resetSel(regSel, 'Select Region');
    regSel.disabled = false;
    for(let r of regions) addOpt(regSel, r.name, r.computedDisplay, r.code);

    regSel.onchange = async () => {
      resetSel(provSel, 'Loading...'); resetSel(citySel, '...'); resetSel(brgySel, '...');
      const rCode = regSel.options[regSel.selectedIndex]?.dataset?.code;
      if (!rCode) { resetSel(provSel, 'Select Province'); resetSel(citySel, 'Select City'); resetSel(brgySel, 'Select Barangay'); return; }

      const provRes = await fetch(`https://psgc.gitlab.io/api/regions/${rCode}/provinces/`);
      let provinces = await provRes.json();
      
      if (provinces.length > 0) {
        provinces.sort((a,b) => a.name.localeCompare(b.name));
        resetSel(provSel, 'Select Province'); provSel.disabled = false;
        for(let p of provinces) addOpt(provSel, p.name, p.name, p.code);
        resetSel(citySel, 'Select City');
      } else {
        resetSel(provSel, 'Metro Manila');
        provSel.options[0].value = 'Metro Manila';
        
        resetSel(citySel, 'Loading...');
        const cityRes = await fetch(`https://psgc.gitlab.io/api/regions/${rCode}/cities-municipalities/`);
        let cities = await cityRes.json();
        cities.sort((a,b) => a.name.localeCompare(b.name));
        resetSel(citySel, 'Select City'); citySel.disabled = false;
        for(let c of cities) addOpt(citySel, c.name, c.name, c.code);
      }
    };

    provSel.onchange = async () => {
      if(provSel.disabled || provSel.value === 'Metro Manila') return;
      resetSel(citySel, 'Loading...'); resetSel(brgySel, '...');
      const pCode = provSel.options[provSel.selectedIndex]?.dataset?.code;
      if (!pCode) { resetSel(citySel, 'Select City'); resetSel(brgySel, 'Select Barangay'); return; }

      const cityRes = await fetch(`https://psgc.gitlab.io/api/provinces/${pCode}/cities-municipalities/`);
      let cities = await cityRes.json();
      cities.sort((a,b) => a.name.localeCompare(b.name));
      resetSel(citySel, 'Select City'); citySel.disabled = false;
      for(let c of cities) addOpt(citySel, c.name, c.name, c.code);
    };

    citySel.onchange = async () => {
      resetSel(brgySel, 'Loading...');
      const cCode = citySel.options[citySel.selectedIndex]?.dataset?.code;
      if (!cCode) { resetSel(brgySel, 'Select Barangay'); return; }

      const brgyRes = await fetch(`https://psgc.gitlab.io/api/cities-municipalities/${cCode}/barangays/`);
      let barangays = await brgyRes.json();
      barangays.sort((a,b) => a.name.localeCompare(b.name));
      resetSel(brgySel, 'Select Barangay'); brgySel.disabled = false;
      for(let b of barangays) addOpt(brgySel, b.name, b.name, b.code);
    };

    if (defaults.region) {
      if (setSelVal(regSel, defaults.region)) {
        await regSel.onchange();
        if (defaults.province && !provSel.disabled && provSel.value !== 'Metro Manila') {
           setSelVal(provSel, defaults.province);
           await provSel.onchange();
        }
        if (defaults.city) {
           if(setSelVal(citySel, defaults.city)) {
              await citySel.onchange();
              if (defaults.barangay) setSelVal(brgySel, defaults.barangay);
           }
        }
      }
    }
  } catch(e) {
    console.error('PSGC API Error', e);
  }
}
let lastInquiryID = null;
let lastTopic = null;

/* ── MESSENGER LOGIC ── */
async function toggleMessenger() {
    const win = document.getElementById('messenger-window');
    if (!win) return;
    const isHidden = win.classList.contains('hidden');
    
    // If we are trying to OPEN it, check login
    if (isHidden && !window.SOUVENIRIA.isLoggedIn) {
        showToast("Please log in to contact support.", '!');
        navigate('login');
        return;
    }
    
    if (isHidden) {
        win.classList.remove('hidden');
        await loadMessengerHistory();
    } else {
        win.classList.add('hidden');
    }
}

async function loadMessengerHistory() {
    const historyContainer = document.getElementById('messenger-chat-history');
    if (!historyContainer) return;
    
    // Only show loading if actually opening the messenger
    if (!document.getElementById('messenger-window').classList.contains('hidden')) {
        historyContainer.innerHTML = '<div style="text-align:center; padding:20px; font-size:12px; color:var(--text-light);">Loading conversations...</div>';
    }
    
    const res = await apiCall('/api/inquiries/my_inquiries.php');
    if (!res?.success) return;
    
    if (!res.data || res.data.length === 0) {
        if (!document.getElementById('messenger-window').classList.contains('hidden')) {
            historyContainer.innerHTML = '<div style="text-align:center; padding:30px 20px; font-size:12.5px; color:var(--text-mid); line-height:1.6;">No past conversations.<br><br>Send us a message and we will get back to you shortly!</div>';
        }
        return;
    }
    
    let flatMessages = [];
    let totalAdminResponses = 0;

    res.data.forEach(inq => {
        const displayType = inq.inquiry_type && inq.inquiry_type.trim() !== '' ? inq.inquiry_type : 'General Inquiry';
        
        // Add the root inquiry message
        flatMessages.push({
            inquiryID: inq.inquiryID,
            topic: displayType,
            message: inq.message,
            date: inq.date,
            sender_type: 'Customer',
            responseID: inq.inquiryID // For quoting/replying
        });

        if (inq.responses && inq.responses.length > 0) {
            inq.responses.forEach(r => {
                if (r.sender_type === 'Admin') totalAdminResponses++;
                flatMessages.push({
                    inquiryID: inq.inquiryID,
                    topic: displayType,
                    message: r.message,
                    date: r.date,
                    sender_type: r.sender_type,
                    admin_name: r.admin_name,
                    quoted_message: r.quoted_message,
                    responseID: r.responseID
                });
            });
        }
    });

    // Sort EVERYTHING by date ASC (Oldest to Newest)
    flatMessages.sort((a, b) => new Date(a.date) - new Date(b.date));

    let html = '';
    flatMessages.forEach(msg => {
        const isAdmin = msg.sender_type === 'Admin';
        const bubbleClass = isAdmin ? 'msg-admin' : 'msg-customer';
        const metaClass = isAdmin ? 'msg-admin-meta' : 'msg-customer-meta';
        const label = isAdmin ? (msg.admin_name || 'Admin') : 'You';
        const align = isAdmin ? 'flex-start' : 'flex-end';
        
        let quoteHtml = '';
        if (msg.quoted_message) {
            quoteHtml = `
            <div style="background:rgba(255,255,255,0.1); padding:6px 10px; border-left:3px solid ${isAdmin?'var(--cream)':'var(--olive)'}; margin-bottom:8px; border-radius:4px; font-size:11px; color:${isAdmin?'var(--cream)':'var(--text-mid)'}; opacity:0.9;">
                <div style="font-weight:700; font-size:8.5px; text-transform:uppercase; margin-bottom:2px; opacity:0.7;">Quoted message</div>
                <div style="font-style:italic; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:200px;">${msg.quoted_message}</div>
            </div>`;
        }

        html += `
        <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:16px; align-items:${align};">
            <div style="font-size:8px; color:#fb8500; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; opacity:0.7;">${msg.topic}</div>
            <div style="display:flex; align-items:center; gap:8px;">
                <div class="msg-bubble ${bubbleClass}" style="margin:0; ${!isAdmin?'order:2;':''}">
                    ${quoteHtml}
                    <div style="font-size:9px; font-weight:700; margin-bottom:4px; text-transform:uppercase; opacity:0.8; letter-spacing:0.5px;">${label}</div>
                    <div style="white-space:pre-wrap;">${msg.message}</div>
                    <div class="msg-meta ${metaClass}">${msg.date}</div>
                </div>
                <button onclick="prepareReply('${msg.inquiryID}', '${msg.topic.replace(/'/g,"\\'")}', '${msg.responseID}', '${msg.message.substring(0,50).replace(/'/g,"\\'")}')" title="Reply to this" style="background:var(--sand); border:none; color:var(--dark-olive); width:24px; height:24px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all 0.2s; flex-shrink:0; ${!isAdmin?'order:1;':''}" onmouseover="this.style.background='var(--olive)'; this.style.color='var(--cream)';" onmouseout="this.style.background='var(--sand)'; this.style.color='var(--dark-olive)';">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg>
                </button>
            </div>
        </div>
        `;
    });

    // Final active session tracking
    const sortedByActivity = [...res.data].sort((a, b) => new Date(b.last_activity) - new Date(a.last_activity));
    lastInquiryID = sortedByActivity[0]?.inquiryID || null;
    lastTopic = sortedByActivity[0]?.inquiry_type || null;
    
    const activeIndicator = document.getElementById('active-session-indicator');
    const activeTopicSpan = document.getElementById('active-session-topic');
    if (activeIndicator && activeTopicSpan) {
        if (lastInquiryID && lastTopic) {
            activeTopicSpan.textContent = lastTopic;
            activeIndicator.classList.remove('hidden');
        } else {
            activeIndicator.classList.add('hidden');
        }
    }
    
    // Only update UI if messenger is open
    if (!document.getElementById('messenger-window').classList.contains('hidden')) {
        historyContainer.innerHTML = html;
        historyContainer.scrollTop = historyContainer.scrollHeight;
        localStorage.setItem('seenAdminResponses', totalAdminResponses);
        const dot = document.getElementById('messenger-dot');
        if (dot) dot.style.display = 'none';
    } else {
        const seenResponses = parseInt(localStorage.getItem('seenAdminResponses') || '0', 10);
        const dot = document.getElementById('messenger-dot');
        if (dot) dot.style.display = (totalAdminResponses > seenResponses) ? 'block' : 'none';
    }
}

function prepareReply(inquiryID, topic, parentID = '', messagePreview = '') {
    // Update active session tracking immediately when user interacts with a thread
    lastInquiryID = inquiryID;
    lastTopic = topic;
    
    // Update indicators
    const activeIndicator = document.getElementById('active-session-indicator');
    const activeTopicSpan = document.getElementById('active-session-topic');
    if (activeIndicator && activeTopicSpan) {
        activeTopicSpan.textContent = topic;
        activeIndicator.classList.remove('hidden');
    }

    document.getElementById('reply-to-id').value = inquiryID;
    document.getElementById('reply-parent-id').value = parentID;
    document.getElementById('reply-topic-name').textContent = topic;
    document.getElementById('reply-quote-preview').textContent = messagePreview ? `"${messagePreview}..."` : '';
    document.getElementById('reply-indicator').classList.remove('hidden');
    document.getElementById('msg-type-container').classList.add('hidden');
    document.getElementById('msg-type').required = false;
    const input = document.getElementById('msg-text');
    input.value = '';
    input.focus();
    
    // Scroll messenger body to bottom to see the reply indicator
    const body = document.getElementById('messenger-body');
    if (body) body.scrollTop = body.scrollHeight;
}

function cancelReply() {
    document.getElementById('reply-to-id').value = '';
    document.getElementById('reply-parent-id').value = '';
    document.getElementById('msg-text').value = '';
    document.getElementById('reply-indicator').classList.add('hidden');
    document.getElementById('msg-type-container').classList.remove('hidden');
    document.getElementById('msg-type').required = false; // Topic not strictly required if session exists
    document.getElementById('msg-type').value = '';
    
    // Restore active session indicator if lastInquiryID exists
    if (lastInquiryID && lastTopic) {
        const activeIndicator = document.getElementById('active-session-indicator');
        const activeTopicSpan = document.getElementById('active-session-topic');
        if (activeIndicator && activeTopicSpan) {
            activeTopicSpan.textContent = lastTopic;
            activeIndicator.classList.remove('hidden');
        }
    }
    
    const custom = document.getElementById('msg-type-custom');
    if (custom) {
        custom.value = '';
        custom.style.display = 'none';
    }
}

async function submitMessengerForm(e) {
    e.preventDefault();
    const replyToID = document.getElementById('reply-to-id').value;
    const parentID = document.getElementById('reply-parent-id').value;
    const msg = document.getElementById('msg-text').value;
    const btn = e.target.querySelector('button[type="submit"]');
    const type = document.getElementById('msg-type').value;

    console.log('Submit Attempt:', { replyToID, parentID, type, lastInquiryID, lastTopic });
    
    btn.textContent = 'Sending...';
    btn.disabled = true;
    
    let response;
    if (replyToID) {
        response = await apiCall('/api/inquiries/reply.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ inquiryID: replyToID, parentID: parentID, message: msg })
        });
    } else {
        // If no topic selected but there is a previous inquiry, auto-continue that session
        if (!type && lastInquiryID) {
            console.log('Auto-replying to session:', lastInquiryID);
            response = await apiCall('/api/inquiries/reply.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ inquiryID: lastInquiryID, message: msg })
            });
        } else {
            let finalType = type;
            if (finalType === 'Other') {
                finalType = document.getElementById('msg-type-custom').value.trim();
                if (!finalType) { showToast("Please specify your custom topic.", '!'); btn.textContent = 'Send Message'; btn.disabled = false; return; }
            } else if (!finalType) {
                showToast("Please select a topic.", '!'); btn.textContent = 'Send Message'; btn.disabled = false; return;
            }
            
            console.log('Creating new inquiry with type:', finalType);
            response = await apiCall('/api/inquiries/submit.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ inquiry_type: finalType, message: msg })
            });
        }
    }
    
    console.log('Server Response:', response);
    
    if (response?.success) {
        document.getElementById('msg-text').value = '';
        if (replyToID) cancelReply();
        else {
            document.getElementById('msg-type').value = '';
            document.getElementById('msg-type-custom').value = '';
            document.getElementById('msg-type-custom').style.display = 'none';
        }
        await loadMessengerHistory();
        if (typeof loadMyInquiries === 'function' && document.getElementById('page-account').classList.contains('active')) {
            loadMyInquiries(); 
        }
    } else {
        showToast(response?.message || response?.error || "Failed to send message.", '✗');
    }
    
    btn.textContent = replyToID ? 'Send Reply' : 'Send Message';
    btn.disabled = false;
}

// Add event listener for the messenger select dropdown
document.addEventListener('DOMContentLoaded', () => {
    const msgTypeSel = document.getElementById('msg-type');
    const msgTypeCustom = document.getElementById('msg-type-custom');
    if (msgTypeSel && msgTypeCustom) {
        msgTypeSel.addEventListener('change', () => {
            if (msgTypeSel.value !== '') {
                // If user selects a new topic, cancel any active "Reply to" state
                if (document.getElementById('reply-to-id').value !== '') {
                    cancelReply();
                }
                const activeInd = document.getElementById('active-session-indicator');
                if (activeInd) activeInd.classList.add('hidden');
            } else if (lastInquiryID) {
                const activeInd = document.getElementById('active-session-indicator');
                if (activeInd) activeInd.classList.remove('hidden');
            }

            if (msgTypeSel.value === 'Other') {
                msgTypeCustom.style.display = 'block';
                msgTypeCustom.focus();
            } else {
                msgTypeCustom.style.display = 'none';
            }
        });
    }
    
    // Check for new messenger responses on page load if logged in
    if (window.SOUVENIRIA && window.SOUVENIRIA.isLoggedIn) {
        loadMessengerHistory();
    }
});
