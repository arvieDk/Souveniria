const BASE = window.ADMIN?.baseUrl ?? '';
let currentAdminPage = 'dashboard';
let salesChart = null, categoryChart = null;
let heartbeatInterval = null;

/* ── API HELPER ── */
async function api(url, opts = {}) {
  try {
    const res = await fetch(BASE + url, opts);
    if (res.status === 401) { location.reload(); return null; }
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) return await res.json();
    return null;
  } catch (e) { console.error('API Error:', e); return null; }
}

/* ── GLOBAL SEARCH BRIDGE ── */
window.handleGlobalSearch = function(e) {
  if (e.key === 'Enter') {
    const q = e.target.value.trim();
    if (!q) return;
    if (currentAdminPage === 'products') {
      const sInput = document.getElementById('admin-product-search');
      if (sInput) {
        sInput.value = q;
        loadAdminProducts();
      }
    } else {
      go('orders');
      setTimeout(() => {
        const sInput = document.getElementById('orders-search');
        if (sInput) {
          sInput.value = q;
          loadOrders(true);
        }
      }, 150);
    }
  }
};

/* ── NAVIGATION ── */
function go(page) {
  const current = document.querySelector('.page.active');
  if (current && current.id !== 'p-' + page) {
    current.style.opacity = '0';
    setTimeout(() => {
      executePageSwitch(page);
    }, 150);
  } else {
    executePageSwitch(page);
  }
}

function executePageSwitch(page) {
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.style.opacity = '';
  });
  const el = document.getElementById('p-' + page);
  if (el) { 
    el.classList.add('active'); 
    currentAdminPage = page; 
    if (location.hash !== '#' + page) {
      history.pushState(null, null, '#' + page);
    }
  }

  // Update Navigation Active State
  document.querySelectorAll('.nav-main a').forEach(a => {
    a.classList.remove('active');
    if (a.getAttribute('onclick')?.includes(`go('${page}')`)) {
      a.classList.add('active');
    }
  });

  window.scrollTo(0, 0);
  switch (page) {
    case 'dashboard': loadDashboard(); break;
    case 'notifications': loadAdminNotificationsFull(); break;
    case 'orders': loadOrders(); break;
    case 'products': loadAdminProducts(); break;
    case 'customers': loadCustomers(); break;
    case 'vouchers': loadVouchers(); break;
    case 'inquiries': loadInquiries(); break;
    case 'banners': loadBanners(); break;
    case 'changelogs': loadChangelogs(); break;
    case 'reports': loadReports(); break;
    case 'reviews': loadReviews(); break;
    case 'settings': loadSettings(); break;
    case 'profile': loadAdminProfile(); break;
  }
}

// Step 7 Sync: Heartbeat to ensure 100% database synchronization for the merchant
function startHeartbeat() {
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  
  // Run once immediately
  updateAdminNotifications();
  updateChangelogBadge();
  if (currentAdminPage === 'dashboard') loadDashboard(true);
  
  heartbeatInterval = setInterval(() => {
    if (currentAdminPage === 'dashboard') {
      loadDashboard(true); // silent refresh
    } else if (currentAdminPage === 'orders') {
      loadOrders(); 
    }
    updateAdminNotifications();
    updateChangelogBadge();
  }, 10000); // 10s sync for instant reflection
}

let currentDashboardRange = 'month'; // 'day', 'week', 'month', 'year'
let currentDashboardYear = new Date().getFullYear();
let currentDashboardMonth = (new Date().getMonth() + 1).toString().padStart(2, '0');
let currentDashboardDay = new Date().toISOString().split('T')[0]; // 'YYYY-MM-DD'
let currentDashboardWeek = '';

function getISOWeekString(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
}
currentDashboardWeek = getISOWeekString(new Date());

function updateStatCards(s) {
    const cards = document.querySelectorAll('.stat-val');
    if (cards.length >= 7) {
      // Section 1: Orders (Filtered)
      if (cards[0]) cards[0].innerText = s.total_orders;
      if (cards[1]) cards[1].innerText = s.pending_orders;
      if (cards[2]) cards[2].innerText = '₱' + Number(s.revenue_filtered).toLocaleString();
      if (cards[3]) cards[3].innerText = s.returned_count;
      
      const labels = document.querySelectorAll('.stat-label');
      if (labels[3]) labels[3].innerText = `Returned Items (₱${Number(s.returned_total).toLocaleString()})`;
      
      // Update Trend Badges Dynamically as Interactive Tooltips
      const tOrders = document.getElementById('trend-total-orders');
      if (tOrders) {
        const val = s.total_orders_trend || 0;
        tOrders.setAttribute('data-tooltip', `Total Orders: ${val >= 0 ? '+' : ''}${val}% vs last period`);
      }
      const tPending = document.getElementById('trend-pending-orders');
      if (tPending) {
        const val = s.pending_orders_trend || 0;
        tPending.setAttribute('data-tooltip', `Pending Orders: ${val >= 0 ? '+' : ''}${val}% vs last period`);
      }
      const tSales = document.getElementById('trend-total-sales');
      if (tSales) {
        const val = s.revenue_trend || 0;
        tSales.setAttribute('data-tooltip', `Total Sales: ${val >= 0 ? '+' : ''}${val}% vs last period`);
      }
      const tReturned = document.getElementById('trend-returned-items');
      if (tReturned) {
        const val = s.returned_trend || 0;
        tReturned.setAttribute('data-tooltip', `Returned Items: ${val >= 0 ? '+' : ''}${val}% vs last period`);
      }
      
      // Section 2: Products (Independent)
      if (cards[4]) cards[4].innerText = s.active_products_count;
      if (cards[5]) cards[5].innerText = s.hidden_products_count;
      if (cards[6]) cards[6].innerText = s.deleted_products_count;
    }
}

/* ── DASHBOARD ── */
/* ── DASHBOARD ── */
window.renderMiniCalendar = function(year, month) {
  const today = new Date();
  const currentY = parseInt(year) || today.getFullYear();
  let currentM = today.getMonth();
  
  if (month !== undefined && month !== '') {
    currentM = parseInt(month) - 1;
  }
  
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const firstDayIdx = new Date(currentY, currentM, 1).getDay();
  const totalDays = new Date(currentY, currentM + 1, 0).getDate();
  
  let calendarHTML = `
    <div class="mini-calendar-card">
      <span style="font-size:10px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:var(--gold); display:block; margin-bottom:6px;">Calendar</span>
      <div class="calendar-header" style="margin-top:0;">
        <h3 id="cal-month-title" style="margin:0;">${monthNames[currentM]} ${currentY}</h3>
        <div class="calendar-month-nav">
          <button class="calendar-nav-btn" onclick="navigateMiniCalendar(-1)">&#8249;</button>
          <button class="calendar-nav-btn" onclick="navigateMiniCalendar(1)">&#8250;</button>
        </div>
      </div>
      <div class="calendar-grid">
        <div class="calendar-day-label">Su</div>
        <div class="calendar-day-label">Mo</div>
        <div class="calendar-day-label">Tu</div>
        <div class="calendar-day-label">We</div>
        <div class="calendar-day-label">Th</div>
        <div class="calendar-day-label">Fr</div>
        <div class="calendar-day-label">Sa</div>
  `;
  
  for (let i = 0; i < firstDayIdx; i++) {
    calendarHTML += `<div class="calendar-day empty"></div>`;
  }
  
  const activeDay = today.getDate();
  const isActiveMonth = today.getFullYear() === currentY && today.getMonth() === currentM;
  
  for (let d = 1; d <= totalDays; d++) {
    const isSelected = isActiveMonth && d === activeDay;
    const classes = isSelected ? 'calendar-day selected-today' : 'calendar-day';
    calendarHTML += `<div class="${classes}" onclick="selectCalendarDay(${d})">${d}</div>`;
  }
  
  calendarHTML += `
      </div>
    </div>
  `;
  return calendarHTML;
};

let calCurrentYear = new Date().getFullYear();
let calCurrentMonth = new Date().getMonth() + 1;

window.navigateMiniCalendar = function(dir) {
  calCurrentMonth += dir;
  if (calCurrentMonth > 12) {
    calCurrentMonth = 1;
    calCurrentYear += 1;
  } else if (calCurrentMonth < 1) {
    calCurrentMonth = 12;
    calCurrentYear -= 1;
  }
  const container = document.getElementById('mini-calendar-container');
  if (container) {
    container.innerHTML = renderMiniCalendar(calCurrentYear, calCurrentMonth.toString().padStart(2, '0'));
  }
};

window.selectCalendarDay = function(day) {
  document.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('selected-today'));
  event.target.classList.add('selected-today');
  console.log("Selected calendar day:", day);
};

window.setDashboardView = function(view) {
  currentDashboardRange = view;
  loadDashboard();
};

window.setDashboardDay = function(val) {
  currentDashboardDay = val;
  loadDashboard();
};

window.setDashboardWeek = function(val) {
  currentDashboardWeek = val;
  loadDashboard();
};

window.setDashboardMonth = function(val) {
  currentDashboardMonth = val;
  loadDashboard();
};

window.setDashboardYear = function(val) {
  currentDashboardYear = val;
  loadDashboard();
};

async function loadDashboard(silent = false) {
  let url = `/api/dashboard/stats.php?range=${currentDashboardRange}`;
  if (currentDashboardRange === 'day') {
    url += `&day=${currentDashboardDay}`;
  } else if (currentDashboardRange === 'week') {
    url += `&week=${currentDashboardWeek}`;
  } else if (currentDashboardRange === 'month') {
    url += `&year=${currentDashboardYear}&month=${currentDashboardMonth}`;
  } else if (currentDashboardRange === 'year') {
    url += `&year=${currentDashboardYear}`;
  }
  const res = await api(url);
  if (!res?.success) return;
  const s = res.data;

  const totalOrdersTrendVal = s.total_orders_trend || 0;
  const totalOrdersTrendHTML = `<div class="interactive-metric-icon" id="trend-total-orders" data-tooltip="Total Orders: ${totalOrdersTrendVal >= 0 ? '+' : ''}${totalOrdersTrendVal}% vs last period">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="metric-svg-icon"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
  </div>`;

  const pendingOrdersTrendVal = s.pending_orders_trend || 0;
  const pendingOrdersTrendHTML = `<div class="interactive-metric-icon pending-icon" id="trend-pending-orders" data-tooltip="Pending Orders: ${pendingOrdersTrendVal >= 0 ? '+' : ''}${pendingOrdersTrendVal}% vs last period">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="metric-svg-icon"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
  </div>`;

  const revenueTrendVal = s.revenue_trend || 0;
  const revenueTrendHTML = `<div class="interactive-metric-icon sales-icon" id="trend-total-sales" data-tooltip="Total Sales: ${revenueTrendVal >= 0 ? '+' : ''}${revenueTrendVal}% vs last period">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="metric-svg-icon"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
  </div>`;

  const returnedTrendVal = s.returned_trend || 0;
  const returnedTrendHTML = `<div class="interactive-metric-icon return-icon" id="trend-returned-items" data-tooltip="Returned Items: ${returnedTrendVal >= 0 ? '+' : ''}${returnedTrendVal}% vs last period">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="metric-svg-icon"><path d="M3 2v6h6"/><path d="M3 13a9 9 0 1 0 3-7.7L3 8"/></svg>
  </div>`;
  
  if (silent && currentAdminPage === 'dashboard') {
    return updateStatCards(s);
  }

  const el = document.getElementById('dashboard-content');
  if (!el) return;

  if (!silent) {
    el.style.opacity = '0.5';
    el.style.transition = 'opacity 0.2s';
  }

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const currentY = new Date().getFullYear();
  let yearOptions = '';
  for(let y = currentY - 2; y <= currentY + 1; y++) {
      yearOptions += `<option value="${y}" ${currentDashboardYear == y ? 'selected' : ''}>${y}</option>`;
  }

  let subFiltersHTML = '';
  if (currentDashboardRange === 'day') {
    subFiltersHTML = `<input type="date" class="filter-select-minimal" value="${currentDashboardDay}" onchange="setDashboardDay(this.value)" style="padding:8px 16px; border-radius:8px; border:1px solid var(--border); font-size:13px; font-weight:600; color:var(--text-dark); background:#fff; cursor:pointer;">`;
  } else if (currentDashboardRange === 'week') {
    subFiltersHTML = `<input type="week" class="filter-select-minimal" value="${currentDashboardWeek}" onchange="setDashboardWeek(this.value)" style="padding:8px 16px; border-radius:8px; border:1px solid var(--border); font-size:13px; font-weight:600; color:var(--text-dark); background:#fff; cursor:pointer;">`;
  } else if (currentDashboardRange === 'month') {
    let monthOptions = '';
    monthNames.forEach((m, idx) => {
      const val = (idx + 1).toString().padStart(2, '0');
      monthOptions += `<option value="${val}" ${currentDashboardMonth === val ? 'selected' : ''}>${m}</option>`;
    });
    subFiltersHTML = `
      <select class="filter-select-minimal" onchange="setDashboardMonth(this.value)" style="padding:8px 16px; border-radius:8px; border:1px solid var(--border); font-size:13px; font-weight:600; color:var(--text-dark); background:#fff; cursor:pointer;">
        ${monthOptions}
      </select>
      <select class="filter-select-minimal" onchange="setDashboardYear(this.value)" style="padding:8px 16px; border-radius:8px; border:1px solid var(--border); font-size:13px; font-weight:600; color:var(--text-dark); background:#fff; cursor:pointer;">
        ${yearOptions}
      </select>
    `;
  } else {
    subFiltersHTML = `
      <select class="filter-select-minimal" onchange="setDashboardYear(this.value)" style="padding:8px 16px; border-radius:8px; border:1px solid var(--border); font-size:13px; font-weight:600; color:var(--text-dark); background:#fff; cursor:pointer;">
        ${yearOptions}
      </select>
    `;
  }

  el.innerHTML = `
    <div style="padding:0;">
      <!-- Dashboard Top Header Row with Title and Role -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; border-bottom:1px solid var(--border); padding-bottom:10px;">
        <div>
          <h1 class="page-title-distinct" style="display:flex; align-items:center; gap:12px;">
            Analytics Dashboard
          </h1>
          <p style="font-size:13px; color:var(--text-light); margin:2px 0 0 0;">Premium artisan e-commerce SaaS overview and management.</p>
        </div>
        
        <!-- Advanced Filter Tab Component paired with dynamic sub-filters -->
        <div class="sleek-filter-tabs-wrap" style="display:flex; align-items:center; gap:16px;">
          <div class="sleek-filter-tabs">
            <button id="tab-day" class="sleek-filter-tab ${currentDashboardRange === 'day' ? 'active' : ''}" onclick="setDashboardView('day')">Day</button>
            <button id="tab-week" class="sleek-filter-tab ${currentDashboardRange === 'week' ? 'active' : ''}" onclick="setDashboardView('week')">Week</button>
            <button id="tab-month" class="sleek-filter-tab ${currentDashboardRange === 'month' ? 'active' : ''}" onclick="setDashboardView('month')">Month</button>
            <button id="tab-year" class="sleek-filter-tab ${currentDashboardRange === 'year' ? 'active' : ''}" onclick="setDashboardView('year')">Year</button>
          </div>
          
          ${subFiltersHTML}
        </div>
      </div>

      <!-- ── SECTION 1: ELEVATED ORDER ANALYTICS METRIC CARDS ── -->
      <div class="analytics-metric-grid">
        
        <!-- Total Orders Card -->
        <div class="metric-panel" onclick="viewOrderAnalyticsPopup('')" style="cursor:pointer;">
          <div class="metric-panel-header">
            <span class="metric-label">Total Orders</span>
            ${totalOrdersTrendHTML}
          </div>
          <div class="metric-panel-value stat-val">${s.total_orders}</div>
          <div class="stat-label" style="display:none;">Total Orders</div>
        </div>

        <!-- Pending Orders Card -->
        <div class="metric-panel" onclick="viewOrderAnalyticsPopup('Pending')" style="cursor:pointer;">
          <div class="metric-panel-header">
            <span class="metric-label">Pending Orders</span>
            ${pendingOrdersTrendHTML}
          </div>
          <div class="metric-panel-value stat-val">${s.pending_orders}</div>
          <div class="stat-label" style="display:none;">Pending Orders</div>
        </div>

        <!-- STAND-OUT Primary Card: Total Sales -->
        <div class="metric-panel primary-standout" onclick="viewDetailedSales()" style="cursor:pointer;">
          <div class="metric-panel-header">
            <span class="metric-label">Total Sales</span>
            ${revenueTrendHTML}
          </div>
          <div class="metric-panel-value stat-val">₱${Number(s.revenue_filtered).toLocaleString()}</div>
          <div class="stat-label" style="display:none;">Sales</div>
          
          <!-- Elegant Golden trend wave line graphic SVG -->
          <svg class="primary-trend-wave" viewBox="0 0 100 25" preserveAspectRatio="none">
            <path d="M0,25 C20,15 40,25 60,10 C80,-5 90,15 100,5 L100,25 L0,25 Z" fill="url(#gold-gradient)" opacity="0.15"></path>
            <path d="M0,25 C20,15 40,25 60,10 C80,-5 90,15 100,5" fill="none" stroke="#a8934a" stroke-width="1.5"></path>
            <defs>
              <linearGradient id="gold-gradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#a8934a"></stop>
                <stop offset="100%" stop-color="#faf8f2" stop-opacity="0"></linearGradient>
            </defs>
          </svg>
        </div>

        <!-- Returned Items Card -->
        <div class="metric-panel" onclick="viewOrderAnalyticsPopup('Returned')" style="cursor:pointer;">
          <div class="metric-panel-header">
            <span class="metric-label stat-label">Returned Items (₱${Number(s.returned_total).toLocaleString()})</span>
            ${returnedTrendHTML}
          </div>
          <div class="metric-panel-value stat-val">${s.returned_count}</div>
        </div>

      </div>

      <!-- Hidden independent cards to keep updateStatCards index-matching robust -->
      <div style="display:none;">
        <span class="stat-val">${s.active_products_count}</span>
        <span class="stat-val">${s.hidden_products_count}</span>
        <span class="stat-val">${s.deleted_products_count}</span>
      </div>

      <!-- ── SECTION 2: CHARTS & MINI CALENDAR WIDGETS ── -->
      <div class="dashboard-widgets-grid">
        <!-- Revenue Performance Column (Bar) Chart -->
        <div class="chart-widget-card">
          <div class="chart-header">
            <h3>Revenue Performance</h3>
            <span style="font-size:12px; color:var(--text-light);">${currentDashboardMonth ? monthNames[parseInt(currentDashboardMonth)-1] : 'Full Year'} ${currentDashboardYear}</span>
          </div>
          <canvas id="salesChart" height="120"></canvas>
        </div>

        <!-- Mini Calendar Widget -->
        <div id="mini-calendar-container">
          ${renderMiniCalendar(currentDashboardYear, currentDashboardMonth)}
        </div>
      </div>

      <!-- ── SECTION 3: PRODUCT INVENTORY & INSIGHTS ── -->
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:24px; margin-bottom:24px;">
        
        <!-- Inventory Value Chart Card -->
        <div class="chart-widget-card" style="display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <h3 style="font-size:16px; font-weight:600; color:var(--text-dark); margin:0 0 4px 0;">Potential Inventory Value by Category</h3>
            <p style="font-size:12px; color:var(--text-light); margin:0 0 20px 0;">Estimated value based on current stock and unit prices.</p>
          </div>
          <div style="max-width:320px; margin:0 auto; width:100%;">
            <canvas id="potentialChart" height="240"></canvas>
          </div>
        </div>

        <!-- Quick Insight Panel -->
        <div class="chart-widget-card" style="display:flex; flex-direction:column;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <h3 style="font-size:16px; font-weight:600; color:var(--text-dark); margin:0; display:flex; align-items:center; gap:8px;">
              Quick Insights
            </h3>
            <select id="insight-type-filter" class="filter-select" onchange="loadQuickInsight(this.value)" style="font-size:11px; padding:4px 8px; height:auto; min-width:120px;">
              <option value="hot">Hot Products</option>
              <option value="popular">Popular Items</option>
              <option value="sale">Sale Items</option>
              <option value="lowstock">Low Stock</option>
            </select>
          </div>
          <div id="insight-content" style="flex:1;">
            <div style="display:flex; justify-content:center; align-items:center; height:100%; color:var(--text-light); font-size:12px;">Loading insights...</div>
          </div>
          <div style="margin-top:15px; padding-top:15px; border-top:1px solid var(--border); display:flex; justify-content:flex-start;">
            <a href="#" onclick="window.tempProductFilter=document.getElementById('insight-type-filter').value; go('products'); return false;" style="font-size:11px; font-weight:700; color:var(--primary); text-decoration:none;">VIEW FULL LIST →</a>
          </div>
        </div>

      </div>

      <!-- ── SECTION 4: RECENT TRANSACTIONS DATA TABLE ── -->
      <div class="recent-transactions-card">
        <h3>Recent Transactions</h3>
        <table class="admin-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${(s.recent_orders || []).slice(0, 5).map(o => {
              const imgHTML = o.primary_image ? `<img src="${BASE}/${o.primary_image}" style="width:36px; height:36px; border-radius:6px; border:1px solid var(--border); margin-right:12px; object-fit:cover; vertical-align:middle;"/>` : `<div style="width:36px; height:36px; border-radius:6px; border:1px solid var(--border); margin-right:12px; background:var(--cream-soft); display:inline-block; vertical-align:middle;"></div>`;
              
              let statusClass = 'pill-pending';
              if (o.status.toLowerCase() === 'paid' || o.status.toLowerCase() === 'completed') statusClass = 'pill-paid';
              if (o.status.toLowerCase() === 'cancelled' || o.status.toLowerCase() === 'returned') statusClass = 'pill-failed';
              
              return `
                <tr>
                  <td>
                    <div style="display:flex; align-items:center;">
                      ${imgHTML}
                      <a href="#" onclick="viewAdminOrder('${o.orderID}');return false;" style="color:var(--primary);text-decoration:none;font-weight:600;">${o.reference_number || '—'}</a>
                    </div>
                  </td>
                  <td>
                    <div style="font-weight:500; color:var(--text-dark);">${o.customer_name}</div>
                  </td>
                  <td style="font-weight:700; color:var(--dark-olive);">₱${Number(o.item_amount_due).toLocaleString()}</td>
                  <td><span class="pill-badge ${statusClass}">${o.status}</span></td>
                  <td style="color:var(--text-light); font-size:12px;">${o.order_date}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

    </div>
  `;

  // Charts
  if (salesChart) salesChart.destroy();
  if (categoryChart) categoryChart.destroy();
  const salesCtx = document.getElementById('salesChart');
  if (salesCtx) {
    let chartLabels = [];
    let chartData = [];
    
    if (currentDashboardMonth) {
      const daysInMonth = new Date(currentDashboardYear, parseInt(currentDashboardMonth), 0).getDate();
      chartLabels = Array.from({length: daysInMonth}, (_, i) => (i + 1).toString());
      chartData = new Array(daysInMonth).fill(0);
      
      (s.daily_sales || []).forEach(d => {
        const dayIdx = parseInt(d.day) - 1;
        if (dayIdx >= 0 && dayIdx < daysInMonth) chartData[dayIdx] = parseFloat(d.revenue);
      });
    } else {
      chartLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      chartData = new Array(12).fill(0);
      
      (s.monthly_sales || []).forEach(m => {
        const monthParts = m.month.split('-');
        if (monthParts.length === 2) {
          const mIdx = parseInt(monthParts[1]) - 1;
          if (mIdx >= 0 && mIdx < 12) chartData[mIdx] = parseFloat(m.revenue);
        }
      });
    }

    salesChart = new Chart(salesCtx, {
      type: 'bar',
      data: {
        labels: chartLabels,
        datasets: [{
          label: 'Revenue',
          data: chartData,
          backgroundColor: function(context) {
            const chart = context.chart;
            const {ctx, chartArea} = chart;
            if (!chartArea) return null;
            const gradient = ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
            gradient.addColorStop(0, '#c17f6b'); 
            gradient.addColorStop(0.5, '#a8934a'); 
            gradient.addColorStop(1, '#8b7d4e'); 
            return gradient;
          },
          borderRadius: 8,
          hoverBackgroundColor: '#1e1911',
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1e1911',
            titleColor: '#faf8f2',
            bodyColor: '#faf8f2',
            borderColor: '#a8934a',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 8,
            displayColors: false
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#8b7d4e', font: { family: 'Inter', size: 11 } }
          },
          y: {
            grid: { color: 'rgba(0,0,0,0.04)', drawBorder: false },
            ticks: { color: '#8b7d4e', font: { family: 'Inter', size: 11 } },
            beginAtZero: true
          }
        }
      }
    });
  }
  // Potential Revenue Chart (Independent)
  const potCtx = document.getElementById('potentialChart');
  if (potCtx && s.potential_category_revenue?.length) {
    categoryChart = new Chart(potCtx, {
      type: 'doughnut',
      data: {
        labels: s.potential_category_revenue.map(c => c.product_type),
        datasets: [{
          data: s.potential_category_revenue.map(c => c.potential_revenue),
          backgroundColor: ['#a8934a', '#8b7d4e', '#c17f6b', '#5c4f3c', '#d8c89d', '#4b5563'],
          borderWidth: 2,
          borderColor: '#faf8f2',
          hoverBorderColor: '#faf8f2'
        }]
      },
      options: {
        responsive: true,
        cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: '#8b7d4e',
              font: { family: 'Inter', size: 11, weight: 600 },
              padding: 16,
              usePointStyle: true,
              pointStyle: 'circle'
            }
          },
          tooltip: {
            backgroundColor: '#1e1911',
            titleColor: '#faf8f2',
            bodyColor: '#faf8f2',
            borderColor: '#a8934a',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 8,
            callbacks: {
              label: function(context) {
                const val = context.raw || 0;
                return ` ₱${Number(val).toLocaleString()}`;
              }
            }
          }
        }
      }
    });
  }

  // Restore opacity after rendering
  el.style.opacity = '1';

  // Trigger initial Quick Insight load
  loadQuickInsight('hot');
}

async function loadQuickInsight(type) {
  const container = document.getElementById('insight-content');
  if (!container) return;
  
  const res = await api(`/api/dashboard/insights.php?type=${type}`);
  if (!res?.success) {
    container.innerHTML = '<div style="color:red; font-size:12px;">Failed to load.</div>';
    return;
  }
  
  let html = '<div style="display:flex; flex-direction:column; gap:10px;">';
  if (res.data.length === 0) {
    html += '<div style="text-align:center; color:var(--text-light); font-size:12px; padding:20px;">No products found for this category.</div>';
  } else {
    res.data.slice(0, 5).forEach(p => {
      let label = '';
      if (type === 'sale') {
          label = p.discount_percentage ? `${p.discount_percentage}% OFF` : 'On Sale';
      } else if (type === 'hot') {
          label = p.count; 
      } else if (type === 'popular') {
          label = `${p.count} views`;
      } else if (type === 'lowstock') {
          label = `${p.stock} left`;
      }

      // 1. Build product image HTML dynamically
      let imageHTML = '';
      if (p.primary_image) {
          const cleanPath = p.primary_image.startsWith('/') ? p.primary_image.slice(1) : p.primary_image;
          const imgUrl = BASE + '/' + cleanPath;
          imageHTML = `<img src="${imgUrl}" style="width:36px; height:36px; object-fit:cover; border-radius:6px; border:1px solid rgba(0,0,0,0.06); background:#faf8f2;">`;
      } else {
          imageHTML = `<div style="width:36px; height:36px; display:flex; align-items:center; justify-content:center; border-radius:6px; border:1px solid rgba(168,147,74,0.2); background:rgba(168,147,74,0.06); color:#a8934a;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px; height:16px;"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>`;
      }

      // 2. Build original & discounted price HTML dynamically for sale items
      let priceHTML = '';
      if (type === 'sale' && p.discount_percentage) {
          const originalPrice = parseFloat(p.price) || 0;
          const discountPct = parseFloat(p.discount_percentage) || 0;
          const discountedPrice = originalPrice - (originalPrice * (discountPct / 100));
          priceHTML = `<span style="text-decoration:line-through; font-size:10px; color:var(--text-light); margin-right:6px;">₱${Number(originalPrice).toLocaleString()}</span><span style="font-weight:700; color:var(--olive);">₱${Number(discountedPrice).toLocaleString()}</span>`;
      } else {
          priceHTML = `₱${Number(p.price).toLocaleString()}`;
      }

      html += `
        <div onclick="go('products'); window.tempProductFilter='search'; setTimeout(()=> { const s = document.getElementById('admin-product-search'); if(s){s.value='${(p.base_name || p.name).replace(/'/g, "\\'")}'; loadAdminProducts();} }, 100);" class="quick-insight-item" style="display:flex; justify-content:space-between; align-items:center; padding:10px; background:#fcfcfc; border-radius:8px; border:1px solid #f0f0f0; cursor:pointer;">
          <div style="display:flex; align-items:center; gap:12px;">
            ${imageHTML}
            <div style="display:flex; flex-direction:column;">
              <span style="font-size:12px; font-weight:700; color:var(--dark-olive);">${p.name}</span>
              <span style="font-size:10px; color:var(--text-light);">${priceHTML}</span>
            </div>
          </div>
          <span class="status-badge" style="background:rgba(139,125,78,0.1); color:var(--olive); font-size:10px;">${label}</span>
        </div>
      `;
    });
    if (res.data.length > 5) {
      html += `<div style="text-align:center; font-size:10px; color:var(--text-light);">+ ${res.data.length - 5} more items</div>`;
    }
  }
  html += '</div>';
  container.innerHTML = html;
}

function viewInventoryModal(type) {
  const titles = { 'active': 'Active Products', 'hidden': 'Hidden Products', 'deleted': 'Deleted Products' };
  const visibilityMap = { 'active': 'visible', 'hidden': 'hidden', 'deleted': 'deleted' };
  
  // Create modal-inventory if it doesn't exist
  let modal = document.getElementById('modal-inventory');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modal-inventory';
    modal.className = 'site-modal';
    modal.style.maxWidth = '450px';
    modal.innerHTML = `
      <div class="modal-header">
        <h3 id="modal-inventory-title">Product List</h3>
        <button onclick="closeModal()">&times;</button>
      </div>
      <div class="modal-body" id="modal-inventory-body"></div>
    `;
    document.body.appendChild(modal);
  }

  openAdminModal('modal-inventory');
  document.getElementById('modal-inventory-title').innerText = titles[type] || 'Product List';
  const body = document.getElementById('modal-inventory-body');
  body.innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-light); font-size:12px;">Loading products...</div>';

  api(`/api/dashboard/insights.php?type=${type}`).then(res => {
    if (!res?.success) {
      body.innerHTML = '<div style="color:var(--accent); padding:20px; font-size:12px; text-align:center;">Failed to fetch products.</div>';
      return;
    }

    let html = '<div style="display:flex; flex-direction:column; gap:10px; max-height:350px; overflow-y:auto; padding-right:5px;">';
    if (res.data.length === 0) {
      html += '<div style="text-align:center; color:var(--text-light); font-size:12px; padding:20px;">No products found in this category.</div>';
    } else {
      res.data.forEach(p => {
        html += `
          <div class="quick-insight-item" style="display:flex; justify-content:space-between; align-items:center; padding:12px; background:#fcfcfc; border:1px solid #eee; border-radius:8px; cursor:pointer;" onclick="closeModal(); go('products'); window.tempProductFilter='search'; setTimeout(()=> { const s = document.getElementById('admin-product-search'); if(s){s.value='${(p.base_name || p.name).replace(/'/g, "\\'")}'; loadAdminProducts();} }, 100);">
            <div style="display:flex; flex-direction:column;">
              <span style="font-size:13px; font-weight:700; color:var(--dark-olive);">${p.name}</span>
              <span style="font-size:11px; color:var(--text-light);">₱${Number(p.price).toLocaleString()}</span>
            </div>
            <span class="status-badge" style="background:rgba(139,125,78,0.1); color:var(--olive); font-size:10px;">${p.count}</span>
          </div>
        `;
      });
    }
    html += '</div>';

    html += `
      <div style="margin-top:20px; padding-top:15px; border-top:1px solid #eee; text-align:center;">
        <a href="#" onclick="closeModal(); window.tempVisibilityFilter='${visibilityMap[type]}'; go('products'); return false;" 
           style="color:var(--dark-olive); font-size:11px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:6px; letter-spacing:0.5px;">
           VIEW ALL DETAILS &rarr;
        </a>
      </div>
    `;
    body.innerHTML = html;
  });
}

async function viewInsightModal(type) {
  const res = await api(`/api/dashboard/insights.php?type=${type}`);
  if (!res?.success) return;

  const modalBody = document.getElementById('product-modal-body');
  const titles = { hot: 'Hot Products (Recent Sales)', popular: 'Most Popular Products (All Time)', sale: 'Items Currently on Sale', lowstock: 'Low Stock Alerts' };
  document.getElementById('product-modal-title').textContent = titles[type] || 'Product Insights';
  
  let html = `
    <div style="padding:10px;">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Product Name</th>
            <th>Stock</th>
            <th>Price</th>
            <th>Metric</th>
          </tr>
        </thead>
        <tbody>
  `;
  
  res.data.forEach(p => {
    let metric = type === 'sale' ? '<span style="color:var(--olive); font-weight:700;">SALE</span>' : `${p.count} Units`;
    if (type === 'lowstock') metric = `<span style="color:#c17f6b; font-weight:700;">ONLY ${p.stock} LEFT</span>`;

    html += `
      <tr>
        <td style="font-weight:600;">${p.name}</td>
        <td>${p.stock}</td>
        <td>₱${Number(p.price).toLocaleString()}</td>
        <td>${metric}</td>
      </tr>
    `;
  });
  
  html += `</tbody></table></div>`;
  modalBody.innerHTML = html;
  openAdminModal('modal-product');
}

async function viewOrderAnalyticsPopup(status = '') {
  const url = `/api/dashboard/order_summary.php?year=${currentDashboardYear}&month=${currentDashboardMonth}&status=${status}`;
  const res = await api(url);
  if (!res?.success) return;

  const modalBody = document.getElementById('product-modal-body');
  let title = 'Order Lifecycle Insights';
  if (status === 'Pending') title = 'Pending Order Insights';
  if (status === 'Returned') title = 'Returned Item Insights';
  document.getElementById('product-modal-title').textContent = title;
  
  let html = `
    <div style="padding:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; border-bottom:1px solid #eee; padding-bottom:10px;">
        <p style="font-size:12px; color:var(--text-light); margin:0;">Summary of transactions for the selected period.</p>
        <a href="#" onclick="window.tempOrderFilter='${status === 'Returned' ? 'Refunded' : status}'; go('orders'); closeModal(true); return false;" style="font-size:12px; font-weight:700; color:var(--primary); text-decoration:none;">View All Orders →</a>
      </div>
      <table class="admin-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Customer</th>
            <th>Status</th>
            <th>Amount</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
  `;
  
  if (res.data.length === 0) {
    html += `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-light);">No matching orders found.</td></tr>`;
  } else {
    res.data.forEach(o => {
      html += `
        <tr>
          <td style="font-size:11px; font-weight:600;">${o.reference_number}</td>
          <td style="font-size:11px;">${o.customer_name}</td>
          <td style="font-size:10px;"><span class="status-badge status-${o.status.toLowerCase()}">${o.status}</span></td>
          <td style="font-size:11px;">₱${Number(o.item_amount_due).toLocaleString()}</td>
          <td style="font-size:11px; color:var(--text-light);">${o.order_date}</td>
        </tr>
      `;
    });
  }
  
  html += `</tbody></table></div>`;
  modalBody.innerHTML = html;
  openAdminModal('modal-product');
}

async function viewDetailedSales() {
  const url = `/api/dashboard/detailed_sales.php?year=${currentDashboardYear}&month=${currentDashboardMonth}`;
  const res = await api(url);
  if (!res?.success) return;

  const modalBody = document.getElementById('product-modal-body');
  document.getElementById('product-modal-title').textContent = 'Detailed Sales Records';
  
  let html = `
    <div style="padding:10px;">
      <p style="font-size:12px; color:var(--text-light); margin-bottom:15px;">List of all individual products sold within the selected period.</p>
      <table class="admin-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Product</th>
            <th>Qty</th>
            <th>Price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
  `;
  
  if (res.data.length === 0) {
    html += `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-light);">No sales records found for this period.</td></tr>`;
  } else {
    res.data.forEach(s => {
      html += `
        <tr>
          <td style="font-size:11px; font-weight:600;">${s.reference_number}</td>
          <td style="font-size:11px;">${s.product_name}</td>
          <td style="font-size:11px;">${s.quantity}</td>
          <td style="font-size:11px;">₱${Number(s.price).toLocaleString()}</td>
          <td style="font-size:11px; font-weight:700;">₱${Number(s.total_price).toLocaleString()}</td>
        </tr>
      `;
    });
  }
  
  html += `</tbody></table></div>`;
  modalBody.innerHTML = html;
  openAdminModal('modal-product');
}

/* ── ORDERS ── */
let ordersPage = 1;
async function loadOrders(resetPage = false) {
  if (resetPage) ordersPage = 1;
  const search = document.querySelector('#orders-search')?.value || '';
  
  // Use temporary filter if set from dashboard, then clear it
  let status = document.querySelector('#orders-status-filter')?.value || '';
  if (window.tempOrderFilter) {
    status = window.tempOrderFilter;
    window.tempOrderFilter = null; // Clear after use
  }
  const sort = document.querySelector('#orders-sort')?.value || 'desc';
  const res = await api(`/api/orders/all_orders.php?page=${ordersPage}&search=${encodeURIComponent(search)}&status=${status}&sort=${sort}`);
  if (!res?.success) return;
  const el = document.getElementById('orders-content');
  el.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:16px;">
      <input id="orders-search" class="order-search" placeholder="Search by reference, customer or email..." value="${search}" onkeydown="if(event.key==='Enter')loadOrders(true)" style="flex:1;">
      <select id="orders-sort" class="filter-select" onchange="loadOrders(true)">
        <option value="desc" ${(!document.querySelector('#orders-sort') || document.querySelector('#orders-sort').value==='desc')?'selected':''}>Newest First</option>
        <option value="asc" ${document.querySelector('#orders-sort')?.value==='asc'?'selected':''}>Oldest First</option>
        <option value="price-hi" ${document.querySelector('#orders-sort')?.value==='price-hi'?'selected':''}>Price (High to Low)</option>
        <option value="price-lo" ${document.querySelector('#orders-sort')?.value==='price-lo'?'selected':''}>Price (Low to High)</option>
      </select>
      <select id="orders-status-filter" class="filter-select" onchange="loadOrders(true)">
        <option value="">All Status</option>
        <option value="Pending" ${status==='Pending'?'selected':''}>Pending</option>
        <option value="Processing" ${status==='Processing'?'selected':''}>Processing</option>
        <option value="Packed" ${status==='Packed'?'selected':''}>Packed</option>
        <option value="Ready to Ship" ${status==='Ready to Ship'?'selected':''}>Ready to Ship</option>
        <option value="Pickup by Trusted Courier" ${status==='Pickup by Trusted Courier'?'selected':''}>Pickup by Courier</option>
        <option value="In Transit" ${status==='In Transit'?'selected':''}>In Transit</option>
        <option value="Item Out for Delivery" ${status==='Item Out for Delivery'?'selected':''}>Out for Delivery</option>
        <option value="Delivered" ${status==='Delivered'?'selected':''}>Delivered</option>
        <option value="Item Not Claimed by Customer" ${status==='Item Not Claimed by Customer'?'selected':''}>Unclaimed</option>
        <option value="Returned to Shop" ${status==='Returned to Shop'?'selected':''}>Returned to Shop</option>
        <option value="Ready for Pickup" ${status==='Ready for Pickup'?'selected':''}>Ready for Pickup</option>
        <option value="Pickup" ${status==='Pickup'?'selected':''}>Pickup</option>
        <option value="Item Not Picked Up by Customer" ${status==='Item Not Picked Up by Customer'?'selected':''}>Not Picked Up</option>
        <option value="Completed" ${status==='Completed'?'selected':''}>Completed</option>
        <option value="Cancelled" ${status==='Cancelled'?'selected':''}>Cancelled</option>
        <option value="Refunded" ${status==='Refunded'?'selected':''}>Refunded</option>
      </select>
    </div>
    <div style="background:var(--white);border:1px solid var(--border);padding:16px 20px;">
      <table class="admin-table"><thead><tr><th>Reference</th><th>Customer</th><th>Order Items</th><th>Mode</th><th>Amount</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
      <tbody>${res.data.orders.map(o => `<tr>
        <td>
          <div style="display:flex; align-items:center;">
            ${o.primary_image ? `<img src="${BASE}/${o.primary_image}" style="width:36px; height:36px; border-radius:4px; border:1px solid var(--border); margin-right:8px; object-fit:cover; vertical-align:middle;"/>` : `<div style="width:36px; height:36px; border-radius:4px; border:1px solid var(--border); margin-right:8px; background:var(--card-bg); display:inline-block; vertical-align:middle;"></div>`}
            <span style="font-weight:600;">${o.reference_number||'—'}</span>
          </div>
        </td>
        <td>${o.customer_name}</td>
        <td>
          <div style="display:flex; flex-direction:column; gap:2px; max-width:280px; text-align:left;">
            ${o.items_details}
          </div>
        </td>
        <td>
          <span style="display:inline-block; padding:4px 10px; border-radius:12px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; ${o.order_mode === 'Pickup' ? 'background:#f1f3e9; color:var(--olive); border:1px solid rgba(130,138,91,0.3);' : 'background:#f7f5ec; color:var(--gold); border:1px solid rgba(179,161,103,0.3);'}">
            ${o.order_mode || 'Ship'}
          </span>
        </td>
        <td>₱${Number(o.item_amount_due).toLocaleString()}</td>
        <td>
          ${(o.status === "Completed" || o.status === "Cancel Requested" || o.status === "Return Requested" || o.status === "Cancelled" || o.status === "Refunded" || o.status === "Item Not Picked Up by Customer") ? `
            <span style="display:inline-block; padding:4px 8px; background:${o.status === 'Completed' ? '#ecfdf5' : o.status.includes('Request') ? '#fff5f0' : '#f8f9fa'}; color:${o.status === 'Completed' ? '#059669' : o.status.includes('Request') ? '#d97706' : '#64748b'}; border:1px solid ${o.status === 'Completed' ? '#10b981' : o.status.includes('Request') ? '#fcd34d' : '#cbd5e1'}; border-radius:4px; font-size:10px; font-weight:700; letter-spacing:0.5px; text-transform:uppercase;">
              ${o.status}
            </span>
          ` : (o.order_mode !== 'Pickup' && ['Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery', 'Delivered'].includes(o.status)) ? (() => {
              const cStatuses = ['Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery', 'Delivered'];
              const cIdx = cStatuses.indexOf(o.status);
              let miniMap = '<div style="display:flex; flex-direction:column; gap:6px; width:100%; max-width:200px;">';
              miniMap += '<div style="display:flex; align-items:center;">';
              cStatuses.forEach((cs, i) => {
                  const isDone = i <= cIdx;
                  const isCurrent = i === cIdx;
                  const color = isDone ? 'var(--olive)' : '#e2e8f0';
                  const circle = `<div style="width:8px; height:8px; border-radius:50%; background:${isCurrent ? 'var(--gold)' : color}; ${isCurrent ? 'box-shadow:0 0 0 2px var(--cream), 0 0 0 2px var(--gold);' : ''} z-index:1; flex-shrink:0;"></div>`;
                  miniMap += circle;
                  if (i < cStatuses.length - 1) {
                      const lineColor = (i < cIdx) ? 'var(--olive)' : '#e2e8f0';
                      miniMap += `<div style="flex:1; height:2px; background:${lineColor}; margin:0 -2px; z-index:0;"></div>`;
                  }
              });
              miniMap += '</div>';
              miniMap += `<div style="font-size:9.5px; font-weight:700; color:var(--dark-olive); text-transform:uppercase; letter-spacing:0.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${o.status}">${o.status === 'Pickup by Trusted Courier' ? 'Handed Over' : o.status}</div>`;
              miniMap += '</div>';
              return miniMap;
          })() : (o.order_mode !== 'Pickup' && (o.status === 'Pending' || o.status === 'Processing' || o.status === 'Ready to Ship' || o.status === 'Packed')) ? `
            ${o.status === 'Pending' ? `<button class="action-btn-sm btn-primary" onclick="updateOrderStatus('${o.orderID}','Processing')">Accept Order</button>` : ''}
            ${o.status === 'Processing' ? `<button class="action-btn-sm btn-primary" style="background:#4a8250;border-color:#4a8250;" onclick="updateOrderStatus('${o.orderID}','Ready to Ship')">Ready to Ship</button>` : ''}
            ${(o.status === 'Ready to Ship' || o.status === 'Packed') ? `<button class="action-btn-sm btn-primary" style="background:#d97706;border-color:#d97706;" onclick="updateOrderStatus('${o.orderID}','Pickup by Trusted Courier')">Handed Over</button>` : ''}
          ` : (o.order_mode === 'Pickup' && ['Pending', 'Processing', 'Packed', 'Ready for Pickup'].includes(o.status)) ? `
            ${o.status === 'Pending' ? `<button class="action-btn-sm btn-primary" onclick="updateOrderStatus('${o.orderID}','Processing')">Accept</button> <button class="action-btn-sm btn-primary" style="background:var(--accent);border-color:var(--accent);" onclick="if(confirm('Cancel order?')) updateOrderStatus('${o.orderID}','Cancelled')">Cancel</button>` : ''}
            ${(o.status === 'Processing' || o.status === 'Packed') ? `<button class="action-btn-sm btn-primary" style="background:#4a8250;border-color:#4a8250;" onclick="updateOrderStatus('${o.orderID}','Ready for Pickup')">Ready for Pickup</button>` : ''}
            ${o.status === 'Ready for Pickup' ? `<button class="action-btn-sm btn-primary" style="background:var(--olive);border-color:var(--olive);" onclick="updateOrderStatus('${o.orderID}','Completed')">Picked Up</button> <button class="action-btn-sm btn-primary" style="background:var(--accent);border-color:var(--accent);" onclick="if(confirm('Not picked up?')) updateOrderStatus('${o.orderID}','Item Not Picked Up by Customer')">No Show</button>` : ''}
          ` : `
            <select class="filter-select" onchange="updateOrderStatus('${o.orderID}',this.value)" style="font-size:11px;">
              ${(o.order_mode === 'Pickup'
                ? ['Pending', 'Processing', 'Packed', 'Ready for Pickup', 'Picked Up', 'Item Not Picked Up by Customer']
                : ['Pending', 'Processing', 'Packed', 'Ready to Ship', 'Pickup by Trusted Courier', 'In Transit', 'Item Out for Delivery', 'Delivered', 'Item Not Claimed by Customer', 'Returned to Shop']
              ).map(s => `<option ${s===o.status?'selected':''}>${s}</option>`).join('')}
            </select>
          `}
        </td>
        <td>${o.order_date}</td>
        <td><button class="action-btn-sm" onclick="viewAdminOrder('${o.orderID}')">View</button></td>
      </tr>`).join('')}</tbody></table>
    </div>
    <div class="pagination" style="margin-top:16px;">${renderAdminPagination(res.data.page, res.data.total_pages, 'ordersPage', 'loadOrders')}</div>`;
}

async function updateOrderStatus(orderID, status) {
  const modal = document.getElementById('modal-confirm');
  const msgEl = document.getElementById('modal-msg');
  const titleEl = document.getElementById('modal-title');
  const yesBtn = document.getElementById('modal-yes-btn');
  
  if (!modal || !msgEl || !yesBtn) return;

  titleEl.innerText = "Confirm Status Update";
  msgEl.innerText = `Are you sure you want to update this order's status to "${status}"?`;
  
  yesBtn.onclick = async () => {
    closeModal();
    const res = await api('/api/orders/update_status.php', {
      method:'POST', 
      headers:{'Content-Type':'application/json'}, 
      body:JSON.stringify({orderID, status})
    });
    
    if (res?.success) {
      showToast('Status updated','✓');
      if (typeof loadOrders === 'function') loadOrders();
      if (typeof loadDashboard === 'function') loadDashboard(true);
      
      const modalBadge = document.querySelector('.order-detail-grid .status-badge');
      if (modalBadge) {
        modalBadge.textContent = status;
        modalBadge.className = `status-badge status-${status.toLowerCase().replace(' ', '-')}`;
      }
    } else {
      showToast(res?.message||'Failed','✗');
    }
  };
  
  openAdminModal('modal-confirm');
}

async function processOrderRequest(requestID, action, orderID) {
  const reason = document.getElementById('req-rejection-reason')?.value || '';
  if (action === 'Reject' && !reason) {
    showToast("Please provide a reason for rejection", '⚠');
    return;
  }
  
  const modal = document.getElementById('modal-confirm');
  const msgEl = document.getElementById('modal-msg');
  const titleEl = document.getElementById('modal-title');
  const yesBtn = document.getElementById('modal-yes-btn');
  
  if (!modal || !yesBtn) {
    // Fallback if modal is missing
    return executeOrderRequest(requestID, action, reason);
  }

  titleEl.innerText = `Confirm ${action}`;
  msgEl.innerText = `Are you sure you want to ${action.toLowerCase()} this ${action === 'Reject' ? 'refund/cancellation' : 'request'}?`;
  
  yesBtn.onclick = async () => {
    closeModal();
    executeOrderRequest(requestID, action, reason);
  };
  
  openAdminModal('modal-confirm');
}

async function executeOrderRequest(requestID, action, reason) {
  const res = await api('/api/orders/process_request.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestID, action, rejectionReason: reason })
  });
  
  if (res?.success) {
    showToast(`Request ${action}ed`, '✓');
    // Ensure all modals are closed (including order detail)
    closeModal();
    loadOrders();
    if (typeof loadDashboard === 'function') loadDashboard(true);
  } else {
    showToast(res?.message || 'Action failed', '✗');
  }
}

async function viewAdminOrder(orderID) {
  try {
    const res = await api(`/api/orders/detail.php?id=${orderID}`);
    if (!res?.success) {
      alert("Error loading order: " + (res?.message || "Unknown error"));
      return;
    }
    const o = res.data;
    if (!o) {
      alert("No data returned for order #" + orderID);
      return;
    }

    const body = document.getElementById('order-detail-body');
    if (!body) return;

    body.innerHTML = `
      <div class="order-detail-grid">
        <!-- LEFT COLUMN: Logistics & Customer -->
        <div class="order-col-left">
          <!-- Status & Update Card -->
          <div class="order-info-card">
            <div class="order-info-card-hdr">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21V3h4.5a4.5 4.5 0 0 1 0 9H9"/><path d="M6 7h6"/><path d="M6 10h6"/></svg>
              Order Status
            </div>
            <div class="order-info-card-body">
              <div class="data-row">
                <span class="data-label">Current Status</span>
                <span class="status-badge status-${(o.status||'').toLowerCase()}">${o.status || 'Pending'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Order Date</span>
                <span class="data-val">${o.order_date || '—'}</span>
              </div>
              <div style="margin-top:15px; padding-top:15px; border-top:1px solid var(--border);">
                <label class="section-label" style="display:block; margin-bottom:8px;">Update Status</label>
                ${(o.status === "Completed" || o.status === "Cancel Requested" || o.status === "Return Requested" || o.status === "Cancelled" || o.status === "Refunded" || o.status === "Item Not Picked Up by Customer") ? `
                  <div style="background:var(--cream); padding:12px; border:1px solid var(--border); border-radius:4px; font-size:12px;">
                    <div style="font-weight:700; color:${o.status === 'Completed' ? '#059669' : o.status.includes('Request') ? '#d97706' : '#64748b'}; margin-bottom:8px; text-transform:uppercase;">${o.status}</div>
                    ${o.pending_request ? `
                      <div style="margin-bottom:12px; line-height:1.4;">
                        <strong>Reason:</strong> ${o.pending_request.reason}<br>
                        ${o.pending_request.description ? `<strong>Note:</strong> ${o.pending_request.description}` : ''}
                      </div>
                      <div style="margin-bottom:12px;">
                        <label style="font-size:11px; display:block; margin-bottom:4px; color:var(--text-mid);">Rejection Reason (if rejecting)</label>
                        <textarea id="req-rejection-reason" placeholder="e.g. Order is already packed for shipment" style="width:100%; font-size:11px; padding:6px; height:50px; border:1px solid var(--border);"></textarea>
                      </div>
                      <div style="display:flex; gap:8px;">
                        <button class="btn-primary" onclick="processOrderRequest('${o.pending_request.requestID}', 'Approve', '${o.orderID}')" style="flex:1; padding:8px; font-size:11px; background:#4a8250;">Accept Request</button>
                        <button class="btn-primary" onclick="processOrderRequest('${o.pending_request.requestID}', 'Reject', '${o.orderID}')" style="flex:1; padding:8px; font-size:11px; background:var(--accent);">Reject Request</button>
                      </div>
                    ` : `
                      <div style="color:var(--text-mid); font-style:italic;">This order is in a finalized or request state and manual status updates are disabled.</div>
                    `}
                  </div>
                ` : (o.order_mode !== 'Pickup' && ['Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery', 'Delivered'].includes(o.status)) ? (() => {
                  const cStatuses = ['Pickup by Trusted Courier', 'In Transit', 'Arrived at Local Delivery Hub', 'Item Out for Delivery', 'Delivered'];
                  const cIdx = cStatuses.indexOf(o.status);
                  
                  let tHTML = '<div style="background:#f8fafc; padding:15px; border:1px solid #e2e8f0; border-radius:6px;">';
                  tHTML += '<div style="font-weight:700; color:#1e293b; margin-bottom:15px; font-size:11px; text-transform:uppercase; letter-spacing:0.5px;">Courier Tracking Map</div>';
                  tHTML += '<div style="display:flex; flex-direction:column; gap:16px; position:relative;">';
                  
                  cStatuses.forEach((cs, i) => {
                      const isDone = i <= cIdx;
                      const isCurrent = i === cIdx;
                      const color = isDone ? 'var(--olive)' : '#cbd5e1';
                      const bg = isCurrent ? 'var(--gold)' : (isDone ? 'var(--cream)' : '#f8fafc');
                      const dot = isDone ? '✓' : '';
                      
                      const milestone = (o.milestones || []).findLast ? (o.milestones || []).findLast(m => m.snapshot_status === cs) : [...(o.milestones || [])].reverse().find(m => m.snapshot_status === cs);
                      const formatDt = (dtStr) => {
                          const d = new Date(dtStr);
                          return isNaN(d.getTime()) ? dtStr : d.toLocaleDateString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
                      };
                      const mDate = milestone && milestone.milestone_date ? formatDt(milestone.milestone_date) : '';
                      
                      tHTML += `
                        <div style="display:flex; align-items:start; gap:12px; position:relative; z-index:1;">
                          ${i !== cStatuses.length - 1 ? `<div style="position:absolute; top:20px; left:9px; bottom:-20px; width:2px; background:${isDone && i < cIdx ? 'var(--olive)' : '#e2e8f0'}; z-index:-1;"></div>` : ''}
                          <div style="width:20px; height:20px; border-radius:50%; background:${bg}; border:2px solid ${isCurrent ? 'var(--gold)' : color}; display:flex; align-items:center; justify-content:center; color:${isCurrent ? '#fff' : 'var(--olive)'}; font-size:10px; font-weight:bold; flex-shrink:0;">${isCurrent ? '●' : dot}</div>
                          <div style="flex:1; padding-top:2px;">
                            <div style="font-size:12px; font-weight:${isCurrent ? '700' : '600'}; color:${isCurrent ? 'var(--gold)' : (isDone ? 'var(--dark-olive)' : '#94a3b8')}; line-height:1;">${cs}</div>
                            ${mDate ? `<div style="font-size:9.5px; color:#64748b; margin-top:4px;">${mDate}</div>` : ''}
                          </div>
                        </div>
                      `;
                  });
                  
                  tHTML += '</div></div>';
                  return tHTML;
                })() : (o.order_mode !== 'Pickup' && (o.status === 'Pending' || o.status === 'Processing' || o.status === 'Ready to Ship' || o.status === 'Packed')) ? `
                  <div style="display:flex; flex-direction:column; gap:8px;">
                    ${o.status === 'Pending' ? `<button class="btn-primary" style="width:100%; padding:8px;" onclick="updateOrderStatus('${o.orderID}','Processing')">Accept Order</button>` : ''}
                    ${o.status === 'Processing' ? `<button class="btn-primary" style="width:100%; padding:8px; background:#4a8250; border-color:#4a8250;" onclick="updateOrderStatus('${o.orderID}','Ready to Ship')">Ready to Ship</button>` : ''}
                    ${(o.status === 'Ready to Ship' || o.status === 'Packed') ? `<button class="btn-primary" style="width:100%; padding:8px; background:#d97706; border-color:#d97706;" onclick="updateOrderStatus('${o.orderID}','Pickup by Trusted Courier')">Handed Over</button>` : ''}
                  </div>
                ` : (o.order_mode === 'Pickup' && ['Pending', 'Processing', 'Packed', 'Ready for Pickup'].includes(o.status)) ? `
                  <div style="display:flex; flex-direction:column; gap:8px;">
                    ${o.status === 'Pending' ? `
                       <button class="btn-primary" style="width:100%; padding:8px;" onclick="updateOrderStatus('${o.orderID}','Processing')">Accept Order</button>
                       <button class="btn-primary" style="width:100%; padding:8px; background:var(--accent); border-color:var(--accent);" onclick="if(confirm('Are you sure you want to cancel this order? Stock will be released.')) updateOrderStatus('${o.orderID}','Cancelled')">Cancel Order</button>
                    ` : ''}
                    ${(o.status === 'Processing' || o.status === 'Packed') ? `
                       <button class="btn-primary" style="width:100%; padding:8px; background:#4a8250; border-color:#4a8250;" onclick="updateOrderStatus('${o.orderID}','Ready for Pickup')">Ready for Pickup</button>
                    ` : ''}
                    ${o.status === 'Ready for Pickup' ? `
                       <button class="btn-primary" style="width:100%; padding:8px; background:var(--olive); border-color:var(--olive);" onclick="updateOrderStatus('${o.orderID}','Completed')">Mark as Picked Up</button>
                       <button class="btn-primary" style="width:100%; padding:8px; background:var(--accent); border-color:var(--accent);" onclick="if(confirm('Mark as not picked up? This will cancel the order and restock the items.')) updateOrderStatus('${o.orderID}','Item Not Picked Up by Customer')">Item Not Picked Up</button>
                    ` : ''}
                  </div>
                ` : `
                  <select class="filter-select" onchange="updateOrderStatus('${o.orderID}',this.value)" style="width:100%; border-radius:2px;">
                    ${(o.order_mode === 'Pickup'
                      ? ['Pending', 'Processing', 'Packed', 'Ready for Pickup', 'Picked Up', 'Item Not Picked Up by Customer']
                      : ['Pending', 'Processing', 'Packed', 'Ready to Ship', 'Pickup by Trusted Courier', 'In Transit', 'Item Out for Delivery', 'Delivered', 'Item Not Claimed by Customer', 'Returned to Shop']
                    ).map(s => `<option ${s===o.status?'selected':''}>${s}</option>`).join('')}
                  </select>
                `}
              </div>
            </div>
          </div>
  
          <!-- Customer Card -->
          <div class="order-info-card">
            <div class="order-info-card-hdr">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              Customer Profile
            </div>
            <div class="order-info-card-body">
              <div class="data-row">
                <span class="data-label">Account Name</span>
                <span class="data-val">${o.customer_name || 'Guest'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Email Address</span>
                <span class="data-val">${o.customer_email || '—'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Contact Number</span>
                <span class="data-val">${o.contact_number || '—'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Joined Since</span>
                <span class="data-val">${o.registration_date || '—'}</span>
              </div>
            </div>
          </div>
  
          <!-- Logistics Card -->
          <div class="order-info-card">
            <div class="order-info-card-hdr">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polyline points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
              Delivery & Customer Details
            </div>
            <div class="order-info-card-body" style="font-size:12.5px;">
              <div class="data-row">
                <span class="data-label">Service Type</span>
                <span class="data-val" style="text-transform:capitalize; font-weight:600; color:var(--primary);">${o.order_mode || 'Standard'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Courier Used</span>
                <span class="data-val">${o.shipping?.courier_name || (o.order_mode === 'Pickup' ? 'Store Pickup' : 'Standard Shipping')}</span>
              </div>

              <div class="data-row">
                <span class="data-label">Shipping Fee</span>
                <span class="data-val" style="font-weight:700; color:var(--accent);">₱${Number(o.shipping?.shipping_fee || 0).toLocaleString()}</span>
              </div>
 
              <!-- Unified Customer Contact Header -->
              <div style="margin-top:12px; padding-bottom:10px; border-bottom:1px dashed var(--border);">
                <div class="data-label" style="margin-bottom:6px;">Customer Information</div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:5px; margin-bottom:8px;">
                  <div><small style="color:var(--text-light); display:block;">First Name</small> <strong>${(o.shipping?.first_name || o.pickup?.b_first_name || '—')}</strong></div>
                  <div><small style="color:var(--text-light); display:block;">Last Name</small> <strong>${(o.shipping?.last_name || o.pickup?.b_last_name || '—')}</strong></div>
                </div>
                ${(o.shipping?.company || o.pickup?.b_company) ? `<div style="margin-bottom:8px;"><small style="color:var(--text-light); display:block;">Company</small> ${o.shipping?.company || o.pickup?.b_company}</div>` : ''}
                <div style="display:flex; gap:15px; flex-wrap:wrap;">
                  <span><small style="color:var(--text-light); display:block;">Order Email</small> ${o.shipping?.email || o.pickup?.b_email || o.customer_email || '—'}</span>
                  <span><small style="color:var(--text-light); display:block;">Phone Number</small> ${o.shipping?.phone || o.pickup?.b_phone || '—'}</span>
                </div>
              </div>
 
              <div style="margin-top:10px;">
                <div class="data-label" style="margin-bottom:4px;">Customer Address</div>
                <div style="background:var(--cream); padding:10px; border-radius:3px; color:var(--text-dark); border:1px solid var(--border); line-height:1.4;">
                  ${o.pickup?.b_home_address || '—'}<br>
                  <small style="color:var(--text-light);">Barangay:</small> ${o.pickup?.b_barangay || '—'}<br>
                  <small style="color:var(--text-light);">City/Province:</small> ${o.pickup?.b_city_municipality || ''}, ${o.pickup?.b_province || ''}<br>
                  <small style="color:var(--text-light);">Region/Postal:</small> ${o.pickup?.b_region || ''} ${o.pickup?.b_postal_code || ''}
                </div>
              </div>

              ${o.shipping ? `
                <div style="margin-top:10px;">
                  <div class="data-label" style="margin-bottom:4px;">Shipping Address</div>
                  <div style="background:var(--cream); padding:10px; border-radius:3px; color:var(--text-dark); border:1px solid var(--border); line-height:1.4;">
                    <small style="color:var(--text-light); display:block;">Address:</small>
                    ${o.shipping.home_address || '—'}<br>
                    <small style="color:var(--text-light);">Barangay:</small> ${o.shipping.barangay || '—'}<br>
                    <small style="color:var(--text-light);">City/Province:</small> ${o.shipping.city_municipality || ''}, ${o.shipping.province || ''}<br>
                    <small style="color:var(--text-light);">Region/Postal:</small> ${o.shipping.region || ''} ${o.shipping.postal_code || ''}
                  </div>
                </div>
              ` : ''}
 
              ${o.pickup ? `
                <div style="margin-top:10px;">
                  <div class="data-label" style="margin-bottom:4px;">Pickup Location</div>
                  <div style="background:var(--cream); padding:10px; border-radius:3px; color:var(--text-dark); border:1px solid var(--border);">
                    <div style="font-weight:700; color:var(--primary); font-size:14px;">${o.pickup.pickup_point || 'Ayala Malls Legazpi'}</div>
                    <small style="color:var(--text-mid); display:block; font-style:italic; margin-top:2px;">Store Pickup selected.</small>
                  </div>
                </div>
              ` : ''}
              ${!o.shipping && !o.pickup ? '<div class="nothing-follows">No logistics info available</div>' : ''}
            </div>
          </div>

          <!-- Customer Review Card -->
          ${o.review ? `
            <div class="order-info-card" style="border-left: 4px solid var(--gold);">
              <div class="order-info-card-hdr">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>
                Customer Review
              </div>
              <div class="order-info-card-body">
                <div style="color:var(--gold); font-size:16px; margin-bottom:8px;">
                  ${'★'.repeat(o.review.rating)}${'☆'.repeat(5 - o.review.rating)}
                </div>
                <div style="font-size:13px; font-style:italic; color:var(--text-dark); line-height:1.5;">
                  "${o.review.description || 'No comment provided.'}"
                </div>
                <div style="font-size:10px; color:var(--text-light); margin-top:8px;">
                  Submitted on ${o.review.date}
                </div>
              </div>
            </div>
          ` : ''}
        </div>
  
        <!-- RIGHT COLUMN: Items & Payment -->
        <div class="order-col-right">
          <!-- Payment Card -->
          <div class="order-info-card">
            <div class="order-info-card-hdr">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              Payment Information
            </div>
            <div class="order-info-card-body">
              <div class="data-row">
                <span class="data-label">Reference ID</span>
                <span class="data-val">#${o.reference_number || o.orderID}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Payment ID</span>
                <span class="data-val" style="font-family:monospace; color:var(--primary); font-weight:600;">${o.paymentID || '—'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Checkout ID</span>
                <span class="data-val" style="font-family:monospace; color:var(--primary); font-weight:600;">${o.checkoutID || '—'}</span>
              </div>
              <div class="data-row">
                <span class="data-label">Method</span>
                <span class="data-val">
                  ${o.payment_category === 'COD' 
                    ? (o.order_mode === 'Pickup' ? 'Cash on Pickup' : 'Cash on Delivery') 
                    : (o.payment_category || '—')}
                </span>
              </div>
              ${o.payment_detail?.proof_of_payment ? `
                <div style="margin-top:12px; padding:12px; background:var(--cream); border-radius:4px; border:1px solid var(--border);">
                  <div class="data-label" style="margin-bottom:8px;">PROOF OF PAYMENT</div>
                  ${o.payment_detail.payment_reference ? `<div style="font-size:12px; margin-bottom:8px;">Ref #: <code style="background:#fff; padding:2px 6px; border:1px solid var(--border); border-radius:3px;">${o.payment_detail.payment_reference}</code></div>` : ''}
                  <a href="${BASE}/${o.payment_detail.proof_of_payment}" target="_blank" style="display:block;">
                    <img src="${BASE}/${o.payment_detail.proof_of_payment}" style="width:100%; max-height:180px; object-fit:contain; border-radius:2px; border:1px solid var(--border);">
                  </a>
                  <div style="font-size:10px; color:var(--text-light); margin-top:4px; text-align:center;">Click to enlarge</div>
                </div>
              ` : ''}
            </div>
          </div>
  
          <!-- Order Items Card -->
          <div class="order-info-card">
            <div class="order-info-card-hdr">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
              Items Purchased
            </div>
            <div class="order-info-card-body">
              <table class="order-items-table">
                <thead><tr><th>Product</th><th style="text-align:right;">Total</th></tr></thead>
                <tbody>
                  ${(o.items||[]).map(i => {
                    const originalPrice = Number(i.current_price || 0);
                    const purchasePrice = Number(i.price_at_purchase || originalPrice);
                    const isSale = purchasePrice < originalPrice;

                    return `
                      <tr>
                        <td>
                          <div style="display:flex; gap:10px;">
                            <div style="width:36px; height:36px; background:var(--card-bg); flex-shrink:0; border-radius:2px; ${i.primary_image?'background:url('+BASE+'/'+i.primary_image+') center/cover;':''}"></div>
                            <div style="line-height:1.2;">
                              <div style="font-weight:600;">${i.name || 'Unknown Product'}</div>
                              <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
                                ${isSale ? `
                                  <span style="text-decoration:line-through; color:var(--text-light); font-size:11px;">₱${originalPrice.toLocaleString()}</span>
                                  <span style="color:var(--accent); font-weight:700; font-size:13px;">₱${purchasePrice.toLocaleString()}</span>
                                ` : `
                                  <span style="font-size:11px; color:var(--text-light);">₱${purchasePrice.toLocaleString()}</span>
                                `}
                                <span style="font-size:11px; color:var(--text-mid);">x ${i.quantity || 0}</span>
                              </div>
                              ${i.custom_text || i.custom_font || i.custom_color || i.custom_size || i.custom_design ? `
                                <div style="font-size:10.5px; background:rgba(0,0,0,0.03); padding:4px 6px; border-radius:3px; border-left:2px solid var(--primary); margin-top:4px;">
                                  ${i.custom_text ? `<div style="color:var(--text-dark);"><b>Text:</b> "${i.custom_text}"</div>` : ''}
                                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:2px; color:var(--text-mid); margin-top:2px;">
                                    ${i.custom_font ? `<span>Font: ${i.custom_font}</span>` : ''}
                                    ${i.custom_color ? `<span>Color: ${i.custom_color}</span>` : ''}
                                  </div>
                                </div>
                              ` : ''}
                            </div>
                          </div>
                        </td>
                        <td style="text-align:right; font-weight:600;">₱${Number(purchasePrice * (i.quantity || 0)).toLocaleString()}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>

              ${o.voucher ? `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-top:1px solid rgba(0,0,0,0.05);">
                  <div style="font-size:11px; color:var(--text-mid); text-transform:uppercase; letter-spacing:0.5px; font-weight:700;">${o.voucher.code} Discount</div>
                  <div style="font-size:12px; font-weight:700; color:var(--accent);">- ₱${(() => {
                    const sub = Number(o.subtotal || 0);
                    if (o.voucher.voucher_type.includes('Percentage')) {
                      return (sub * (Number(o.voucher.discount_value) / 100)).toLocaleString();
                    }
                    return Number(o.voucher.discount_value).toLocaleString();
                  })()}</div>
                </div>
              ` : ''}
              
              <div class="order-summary-row" style="margin-top:0; border-top:1px dashed var(--border); padding-top:15px;">
                <div class="summary-item">
                  <div class="summary-label">Amount Due</div>
                  <div class="summary-val" style="font-size:20px;">₱${Number(o.payment_total || o.item_amount_due || 0).toLocaleString()}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    openAdminModal('modal-order-detail');
  } catch (err) {
    console.error("ViewOrder Error:", err);
    alert("An error occurred while displaying order details. Check console for details.");
  }
}

/* ── PRODUCTS ── */
let productSearchTimer;
async function loadAdminProducts() {
  clearTimeout(productSearchTimer);
  productSearchTimer = setTimeout(async () => {
    const search = document.getElementById('admin-product-search')?.value || '';
    const cat = document.getElementById('admin-product-category')?.value || '';
    const stock = document.getElementById('admin-product-stock')?.value || '';
    // Check for temporary dashboard filters
    let insightFilter = '';
    if (window.tempProductFilter) {
      insightFilter = window.tempProductFilter;
      window.tempProductFilter = null;
    }
    
    if (window.tempVisibilityFilter) {
      const vSelect = document.getElementById('admin-product-visibility');
      if (vSelect) vSelect.value = window.tempVisibilityFilter;
      window.tempVisibilityFilter = null;
    }

    const visibility = document.getElementById('admin-product-visibility')?.value || '';

    const params = new URLSearchParams();
    params.append('limit', '100');
    if (search) params.append('search', search);
    if (cat) params.append('categoryId', cat);
    if (stock) params.append('stock_status', stock);
    if (visibility) params.append('visibility', visibility);
    if (insightFilter) params.append('filter', insightFilter);

    const res = await api(`/api/products/list.php?${params.toString()}`);
    if (!res?.success) return;
    document.getElementById('admin-products-content').innerHTML = `
      <div class="chart-container-glass">
        <table class="admin-table"><thead><tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Visible</th><th>Actions</th></tr></thead>
        <tbody>${res.data.products.map(p => `<tr>
          <td><div style="width:48px;height:48px;background:var(--card-bg);${p.primary_image?'background:url('+BASE+'/'+p.primary_image+') center/cover;':''}"></div></td>
          <td style="font-weight:500;">${p.name}</td>
          <td>${p.category_name||'—'}</td>
          <td>
            ${p.discount_percentage > 0 ? `
              <div style="text-decoration:line-through; color:var(--text-light); font-size:11px;">₱${Number(p.price).toLocaleString()}</div>
              <div style="color:var(--accent); font-weight:700;">₱${Number(p.price * (1 - p.discount_percentage/100)).toLocaleString()}</div>
              <div style="font-size:9px; color:var(--accent); font-weight:700;">${p.discount_percentage}% OFF</div>
            ` : `₱${Number(p.price).toLocaleString()}`}
          </td>
          <td>
            <div style="font-size:11px; margin-bottom:4px;">
              <span style="color:var(--text-light); margin-right:4px;">Overall stock:</span>
              <span style="${p.stock <= 0 ? 'color:var(--accent); font-weight:700;' : (p.stock <= 10 ? 'color:#b8860b; font-weight:600;' : 'color:var(--dark-olive); font-weight:600;')}">
                ${p.stock}
              </span>
            </div>
            ${p.variants && p.variants.length > 0 ? `
              <div style="font-size:10px; color:var(--text-light); border-top:1px dashed rgba(0,0,0,0.1); padding-top:4px;">
                ${p.variants.map(v => `
                  <div style="display:flex; justify-content:space-between; margin-bottom:2px; max-width:100px;">
                    <span style="color:var(--olive);">${v.variant_label}:</span>
                    <span style="${v.stock <= 0 ? 'color:var(--accent); font-weight:700;' : (v.stock <= 10 ? 'color:#b8860b; font-weight:600;' : 'color:var(--dark-olive); font-weight:600;')}">
                      ${v.stock}
                    </span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </td>
          <td>${p.is_deleted ? '<span style="color:#777; font-weight:700;">Deleted</span>' : (p.is_hidden ? '<span style="color:var(--accent);">Hidden</span>' : '<span style="color:#4a8250;">Visible</span>')}</td>
          <td style="white-space:nowrap;">
            ${p.is_deleted ? `
              <button class="action-btn-sm" style="border-color:var(--olive); color:var(--olive); font-weight:700;" onclick="viewProductArchive('${p.productID}')">View Archive</button>
            ` : `
              <button class="action-btn-sm" onclick="showEditProductForm('${p.productID}')">Edit</button>
              <button class="action-btn-sm" onclick="toggleProductVisibility('${p.productID}')">${p.is_hidden?'Show':'Hide'}</button>
              <button class="action-btn-sm" style="color:var(--accent);" onclick="deleteProduct('${p.productID}')">Delete</button>
            `}
          </td>
        </tr>`).join('')}</tbody></table>
        ${res.data.products.length === 0 ? '<div class="nothing-follows">No products found matching your filters.</div>' : ''}
      </div>`;
  }, 300); // 300ms debounce
}

function resetProductFilters() {
  const search = document.getElementById('admin-product-search');
  const cat = document.getElementById('admin-product-category');
  const stock = document.getElementById('admin-product-stock');
  const visibility = document.getElementById('admin-product-visibility');

  if (search) search.value = '';
  if (cat) cat.value = '';
  if (stock) stock.value = '';
  if (visibility) visibility.value = '';

  loadAdminProducts();
}

async function viewProductArchive(id) {
  const res = await api(`/api/products/archive_details.php?id=${id}`);
  if (!res?.success) return showToast(res?.message || 'Error loading archive', '✗');

  const p = res.data.product;
  const logs = res.data.logs;

  const body = `
    <div style="padding:10px;">
      <div style="display:flex; gap:20px; margin-bottom:24px; background:#f9f9f9; padding:15px; border-radius:8px; border:1px solid #eee;">
        <div style="width:120px; height:120px; background:var(--card-bg); border:1px solid var(--border); border-radius:4px; ${p.primary_image?'background:url('+BASE+'/'+p.primary_image+') center/cover;':''}"></div>
        <div style="flex:1;">
          <h2 style="font-family:'Georgia',serif; color:var(--dark-olive); margin:0 0 8px 0;">${p.name}</h2>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
            <div><b style="color:var(--text-light); text-transform:uppercase; font-size:10px;">ID:</b> <span style="font-family:monospace;">${p.productID}</span></div>
            <div><b style="color:var(--text-light); text-transform:uppercase; font-size:10px;">Category:</b> ${p.category_name}</div>
            <div><b style="color:var(--text-light); text-transform:uppercase; font-size:10px;">Final Price:</b> ₱${Number(p.price).toLocaleString()}</div>
            <div><b style="color:var(--text-light); text-transform:uppercase; font-size:10px;">Final Stock:</b> ${p.stock}</div>
          </div>
          <div style="margin-top:12px; font-size:12px; color:var(--text-mid);">
            <b style="color:var(--text-light); text-transform:uppercase; font-size:10px; display:block; margin-bottom:4px;">Description:</b>
            ${p.description || 'No description provided.'}
          </div>
        </div>
      </div>

      <div style="margin-top:20px;">
        <h4 style="font-family:'Georgia',serif; font-size:14px; color:var(--dark-olive); margin-bottom:12px; display:flex; align-items:center; gap:8px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="10"/></svg>
          Archival Audit Trail
        </h4>
        <div style="background:var(--white); border:1px solid var(--border); border-radius:8px; overflow:hidden;">
          ${logs.length === 0 ? `
            <div style="padding:20px; text-align:center; color:var(--text-light); font-size:12px;">No historical logs found for this item.</div>
          ` : `
            <div style="max-height:250px; overflow-y:auto;">
              ${logs.map(l => `
                <div style="padding:12px 16px; border-bottom:1px solid #f0f0f0; display:flex; gap:12px;">
                  <div style="width:3px; background:var(--olive); border-radius:3px; flex-shrink:0;"></div>
                  <div style="flex:1;">
                    <div style="font-size:12px; color:var(--text-dark); line-height:1.4;">${l.description}</div>
                    <div style="font-size:10px; color:var(--text-light); margin-top:6px; display:flex; justify-content:space-between;">
                      <span>By: ${l.admin_name || 'System'}</span>
                      <span>${l.created_date}</span>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      <div style="margin-top:24px; padding:12px; background:rgba(193,127,107,0.05); border:1px solid rgba(193,127,107,0.2); border-radius:6px; color:#c17f6b; font-size:11px; display:flex; align-items:center; gap:10px;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        <span>This product is archived and currently in **Read-Only** mode. Deleting a product is a permanent action for storefront visibility, but the record is kept for historical integrity.</span>
      </div>
    </div>
  `;

  document.getElementById('product-modal-body').innerHTML = body;
  document.getElementById('product-modal-title').textContent = 'Archived Product Record';
  openAdminModal('modal-product');
}

function markImageForDeletion(id) {
  const el = document.getElementById(`img-item-${id}`);
  if (!el) return;
  
  if (imagesToDelete.includes(id)) {
    imagesToDelete = imagesToDelete.filter(i => i !== id);
    el.style.opacity = '1';
    el.querySelector('button').innerHTML = '×';
    el.querySelector('button').style.background = 'var(--accent)';
  } else {
    imagesToDelete.push(id);
    el.style.opacity = '0.3';
    el.querySelector('button').innerHTML = '⟲';
    el.querySelector('button').style.background = '#4a8250';
  }
}

function showAddProductForm() {
  tempProductImages = []; // Reset
  const body = document.getElementById('product-modal-body');
  document.getElementById('product-modal-title').textContent = 'Add Product';
  body.innerHTML = `
    <form id="add-product-form" onsubmit="createProduct(event)" enctype="multipart/form-data">
      <div class="form-group"><label>Name <span style="color:red;">*</span></label><input type="text" id="ap-name" required></div>
      <div class="form-row">
        <div class="form-group"><label>Category <span style="color:red;">*</span></label><select id="ap-category"><option value="CAT-0001">Clothes</option><option value="CAT-0002">Bags</option><option value="CAT-0003">Hats</option><option value="CAT-0004">Mugs</option><option value="CAT-0005">Keychains</option></select></div>
        <div class="form-group"><label>Price (₱) <span style="color:red;">*</span></label><input type="number" id="ap-price" step="0.01" required></div>
        <div class="form-group"><label>Sale (%)</label><input type="number" id="ap-sale" min="0" max="100" value="0"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Overall Stock <span style="color:red;">*</span></label><input type="number" id="ap-stock" required></div>
        <div class="form-group"><label>Customizable</label><select id="ap-custom" onchange="toggleCustomizationSection()"><option value="false">No</option><option value="true">Yes</option></select></div>
      </div>
      <div class="form-group"><label>Manufactured Date <span style="color:red;">*</span></label><input type="date" id="ap-mfg-date" value="${new Date().toISOString().split('T')[0]}" required></div>

      <!-- VARIANT MANAGER -->
      <div style="background:var(--white); border:1px solid var(--border); padding:16px; margin-bottom:20px;">
        <h4 style="font-family:'Georgia',serif; color:var(--dark-olive); font-size:14px; margin-bottom:12px; letter-spacing:1px; text-transform:uppercase;">
          Variant Manager <span id="variant-asterisk" style="color:red; display:none;">*</span>
        </h4>
        <div style="display:flex; gap:12px; align-items:flex-end;">
          <div class="form-group" style="flex:1; margin-bottom:0;">
            <label>Variant Type</label>
            <select id="ap-variant-type" class="filter-select" style="width:100%;" onchange="syncOverallStock()">
              <option value="">No Variants</option>
              <option value="size">Size</option>
              <option value="color">Color</option>
              <option value="material">Material</option>
              <option value="style">Style</option>
            </select>
          </div>
          <button type="button" class="btn-outline" style="height:35px; padding:0 15px;" onclick="handleAddVariantClick()">+ Add Option</button>
        </div>
        <div id="variant-rows-container" style="margin-top:16px;"></div>
      </div>

      <div class="form-group"><label>Full Description <span style="color:red;">*</span></label><textarea id="ap-desc" rows="3" style="width:100%; border:1px solid var(--border); padding:9px; font-size:13px; font-family:'Segoe UI',Arial,sans-serif; resize:vertical;" required></textarea></div>
      
      <div class="form-group">
        <label>Images <span style="color:red;">*</span> <span id="ap-img-count" style="color:var(--accent); font-weight:600;">(3-4 Required)</span></label>
        <div id="ap-image-preview-container" style="display:flex; gap:10px; margin-bottom:12px; flex-wrap:wrap;"></div>
        <div style="position:relative;">
          <input type="file" id="ap-images-input" multiple accept="image/*" style="display:none;" onchange="handleProductImageAdd(this)">
          <button type="button" class="btn-outline" style="width:100%; border-style:dashed; padding:15px;" onclick="document.getElementById('ap-images-input').click()">+ Click to Add Images</button>
        </div>
        <p style="font-size:11px; color:var(--text-light); margin-top:8px; font-style:italic;">You can add images one by one. Max 4 images.</p>
      </div>
      <button type="submit" class="btn-primary" style="width:100%; margin-top:10px;">Create Product</button>
    </form>`;
  openAdminModal('modal-product');
  syncOverallStock();
  captureInitialProductState();
}

function handleProductImageAdd(input) {
  const files = Array.from(input.files);
  if (tempProductImages.length + files.length > 4) {
    showAdminAlert("Limit Reached", "You can only upload a maximum of <b>4 images</b> per product.");
    input.value = "";
    return;
  }
  
  tempProductImages = [...tempProductImages, ...files];
  input.value = ""; // Reset input so same file can be added if deleted
  renderImagePreviews();
}

function removeProductImage(index) {
  tempProductImages.splice(index, 1);
  renderImagePreviews();
}

function renderImagePreviews() {
  const container = document.getElementById('ap-image-preview-container');
  const countEl = document.getElementById('ap-img-count');
  container.innerHTML = '';
  
  if (tempProductImages.length > 0) {
    countEl.innerText = `(${tempProductImages.length} selected)`;
    if (tempProductImages.length < 3 || tempProductImages.length > 4) {
      countEl.style.color = 'var(--accent)';
      countEl.innerText += " — Need 3 or 4";
    } else {
      countEl.style.color = '#4a8250';
      countEl.innerText += " — Perfect!";
    }
    
    tempProductImages.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        container.insertAdjacentHTML('beforeend', `
          <div style="width:80px; height:80px; border:1px solid var(--border); background:url(${e.target.result}) center/cover; position:relative;">
            <button type="button" onclick="removeProductImage(${idx})" style="position:absolute; top:-8px; right:-8px; width:20px; height:20px; border-radius:50%; background:var(--accent); color:white; border:none; cursor:pointer; font-size:12px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 4px rgba(0,0,0,0.2);">×</button>
          </div>
        `);
      };
      reader.readAsDataURL(file);
    });
  } else {
    countEl.innerText = '(3-4 Required)';
    countEl.style.color = 'var(--accent)';
  }
}

// Variant Predefined Specs
const VARIANT_PRESETS = {
  size: ["Small (S)", "Medium (M)", "Large (L)", "XL", "XXL"],
  color: ["Red", "Blue", "Green", "Yellow", "Black", "White", "Brown", "Beige"],
  material: ["Abaca", "Cotton", "Wood", "Ceramic", "Metal"],
  style: ["Traditional", "Modern", "Minimalist", "Rustic"]
};

function renderVariantRowHtml(type, data = null) {
  const rowId = data ? 'vrow-' + data.variantID : 'vrow-' + Date.now();
  const options = VARIANT_PRESETS[type] || [];
  const isCustomLabel = data && !options.includes(data.variant_label);
  
  return `
    <div id="${rowId}" class="variant-row" data-variant-id="${data ? data.variantID : ''}" style="display:flex; flex-direction:column; padding:12px 0; border-top:1px solid rgba(200,185,155,0.3); animation:fadeIn 0.2s ease;">
      <div style="display:flex; gap:12px; align-items:center;">
        <div style="flex:1;">
          <label style="font-size:10px; color:var(--text-light); text-transform:uppercase; margin-bottom:4px; display:block;">${type}</label>
          <select class="v-spec-select filter-select" style="width:100%;" onchange="handleVariantSpecChange('${rowId}')">
            ${options.map(o => `<option value="${o}" ${data && data.variant_label === o ? 'selected' : ''}>${o}</option>`).join('')}
            <option value="CUSTOM" ${isCustomLabel ? 'selected' : ''}>Others (Custom...)</option>
          </select>
          <input type="text" class="v-spec-custom stg-input" style="${isCustomLabel ? 'display:block;' : 'display:none;'} margin-top:8px;" placeholder="Type custom ${type}..." value="${isCustomLabel ? data.variant_label : ''}">
        </div>
        <div style="width:100px;">
          <label style="font-size:10px; color:var(--text-light); text-transform:uppercase; margin-bottom:4px; display:block;">Stock</label>
          <input type="number" class="v-stock stg-input" value="${data ? data.stock : 0}" min="0" oninput="syncOverallStock()">
        </div>
        <button type="button" style="background:none; border:1px solid #ff000022; color:var(--accent); width:32px; height:32px; cursor:pointer; margin-top:18px;" onclick="removeVariantRow('${rowId}')">×</button>
      </div>
      
      <div class="v-custom-fields" style="display:${document.getElementById('ap-custom')?.value === 'true' || (data && data.custom_fonts) ? 'block' : 'none'}; margin-top:12px; padding:10px; background:rgba(0,0,0,0.02); border:1px dashed var(--border);">
        <p style="font-size:10px; font-weight:600; color:var(--dark-olive); margin-bottom:8px; text-transform:uppercase;">Personalization Rules for this Variant:</p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px;">
           <div class="form-group-sm"><label style="font-size:9px;">Fonts</label><div class="opt-grid-sm" id="grid-fonts-${rowId}">${renderOptChecks('fonts', rowId, data ? data.custom_fonts : '')}</div>${renderCustomAdder('fonts', rowId)}</div>
           <div class="form-group-sm"><label style="font-size:9px;">Colors</label><div class="opt-grid-sm" id="grid-colors-${rowId}">${renderOptChecks('colors', rowId, data ? data.custom_colors : '')}</div>${renderCustomAdder('colors', rowId)}</div>
        </div>
      </div>
    </div>
  `;
}

function addVariantRow() {
  const type = document.getElementById('ap-variant-type').value;
  if (!type) {
    showAdminAlert("Missing Variant Type", "Please select a <b>Variant Type</b> (e.g., Size, Color) from the dropdown before adding new options.");
    return;
  }
  
  const container = document.getElementById('variant-rows-container');
  container.insertAdjacentHTML('beforeend', renderVariantRowHtml(type));
  syncOverallStock();
  updateCustomizationVisibility();
}

function handleAddVariantClick() {
  addVariantRow();
}

function removeVariantRow(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
  syncOverallStock();
  updateCustomizationVisibility();
}

function syncOverallStock() {
  const stockInput = document.getElementById('ap-stock');
  const variantStocks = document.querySelectorAll('.v-stock');
  
  if (variantStocks.length > 0) {
    let total = 0;
    variantStocks.forEach(input => {
      total += parseInt(input.value) || 0;
    });
    stockInput.value = total;
    stockInput.readOnly = true;
    stockInput.style.background = '#f9f9f9';
    stockInput.style.cursor = 'not-allowed';
  } else {
    stockInput.readOnly = false;
    stockInput.style.background = '';
    stockInput.style.cursor = '';
  }
}

async function removeGlobalPreset(cat, val, el) {
  showAdminConfirm(
    "Delete Preset", 
    `Are you sure you want to delete "<b>${val}</b>" from the global ${cat} list? This will remove it as an option for all future products.`,
    async () => {
      const res = await api('/api/settings/manage_presets.php', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ action: 'delete', category: cat, value: val })
      });
      if (res?.success) {
        el.parentElement.remove();
        showToast("Preset removed", "✓");
        // Update local cache
        if (GLOBAL_CUSTOM_OPTS[cat]) {
          GLOBAL_CUSTOM_OPTS[cat] = GLOBAL_CUSTOM_OPTS[cat].filter(v => v !== val);
        }
      } else {
        showToast(res?.message || "Error", "✗");
      }
    }
  );
}

function updateCustomizationVisibility() {
  const isCustom = document.getElementById('ap-custom').value === 'true';
  const asterisk = document.getElementById('variant-asterisk');
  
  if (asterisk) {
    asterisk.style.display = isCustom ? 'inline' : 'none';
  }
  
  document.querySelectorAll('.v-custom-fields').forEach(f => {
    f.style.display = isCustom ? 'block' : 'none';
  });
}

function renderCustomAdder(cat, prefix) {
  return `
    <div style="display:flex; gap:5px; margin-top:5px;">
      <input type="text" id="custom-in-${cat}-${prefix}" class="stg-input" style="height:24px; font-size:10px; padding:2px 5px;" placeholder="Add custom ${cat}...">
      <button type="button" class="btn-primary" style="height:24px; width:24px; padding:0; display:flex; align-items:center; justify-content:center;" onclick="addManualCustomOpt('${cat}', '${prefix}')">+</button>
    </div>
  `;
}

async function addManualCustomOpt(cat, prefix) {
  const input = document.getElementById(`custom-in-${cat}-${prefix}`);
  const val = input.value.trim();
  if (!val) return;
  
  const grid = document.getElementById(prefix === 'def' ? `opts-def-${cat}` : `grid-${cat}-${prefix}`);
  if (!grid) return;
  
  // Persist to DB if added from Default section
  if (prefix === 'def') {
    const res = await api('/api/settings/manage_presets.php', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ action: 'add', category: cat, value: val })
    });
    if (!res?.success) {
      showToast(res?.message || "Failed to save preset", "✗");
      return;
    }
    // Update local cache
    if (!GLOBAL_CUSTOM_OPTS[cat]) GLOBAL_CUSTOM_OPTS[cat] = [];
    if (!GLOBAL_CUSTOM_OPTS[cat].includes(val)) GLOBAL_CUSTOM_OPTS[cat].push(val);
  }
  
  const checkHtml = `
    <div class="opt-item" style="display:flex; align-items:center; gap:8px; background:rgba(168,147,74,0.08); padding:5px 8px; border-radius:4px; animation:fadeIn 0.2s ease;">
      <label style="display:flex; align-items:center; gap:8px; font-size:11px; cursor:pointer; flex:1; margin:0; line-height:1.2;">
        <input type="checkbox" class="opt-check" data-cat="${cat}" data-prefix="${prefix}" value="${val}" checked>
        <span style="font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">${val}</span>
      </label>
      <button type="button" class="opt-remove-btn" onclick="${prefix === 'def' ? `removeGlobalPreset('${cat}', '${val}', this)` : 'this.parentElement.remove()'}" style="background:none; border:none; color:var(--accent); font-size:14px; cursor:pointer; padding:0 2px;">×</button>
    </div>
  `;
  grid.insertAdjacentHTML('beforeend', checkHtml);
  input.value = '';
}

let GLOBAL_CUSTOM_OPTS = {};

async function loadCustomPresets() {
  const res = await api('/api/settings/get_presets.php');
  if (res?.success) {
    GLOBAL_CUSTOM_OPTS = res.data.presets;
  }
}

function renderOptChecks(category, prefix, selectedValues = '') {
  const items = (GLOBAL_CUSTOM_OPTS[category] || []).filter(i => i && i.trim());
  const selectedArr = selectedValues.split(',').map(s => s.trim());
  
  return items.map(opt => `
    <div class="opt-item" style="display:flex; align-items:center; gap:8px; background:rgba(0,0,0,0.02); padding:5px 8px; border-radius:4px; position:relative;">
      <label style="display:flex; align-items:center; gap:8px; font-size:11px; cursor:pointer; flex:1; margin:0; line-height:1.2;">
        <input type="checkbox" class="opt-check" data-cat="${category}" data-prefix="${prefix}" value="${opt}" ${selectedArr.includes(opt) ? 'checked' : ''}>
        <span style="font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">${opt}</span>
      </label>
      <button type="button" class="opt-remove-btn" onclick="${prefix === 'def' ? `removeGlobalPreset('${category}', '${opt}', this)` : 'this.parentElement.remove()'}" style="background:none; border:none; color:var(--accent); font-size:14px; cursor:pointer; opacity:0.3; transition:opacity 0.2s; padding:0 2px;">×</button>
    </div>
  `).join('');
}

function toggleCustomizationSection() {
  updateCustomizationVisibility();
}

function handleVariantSpecChange(rowId) {
  const row = document.getElementById(rowId);
  if (!row) return;
  const select = row.querySelector('.v-spec-select');
  const customInput = row.querySelector('.v-spec-custom');
  if (select.value === 'CUSTOM') {
    customInput.style.display = 'block';
    customInput.required = true;
  } else {
    customInput.style.display = 'none';
    customInput.required = false;
  }
}

async function createProduct(e) {
  e.preventDefault();
  const fd = new FormData();
  const name = document.getElementById('ap-name').value;
  const description = document.getElementById('ap-desc').value;
  
  if (!name || !description) {
    showAdminAlert("Missing Information", "Please provide both a <b>Product Name</b> and a <b>Full Description</b> to continue.");
    return;
  }

  fd.append('name', name);
  fd.append('categoryID', document.getElementById('ap-category').value);
  fd.append('price', document.getElementById('ap-price').value);
  fd.append('discount_percentage', document.getElementById('ap-sale').value || 0);
  fd.append('stock', document.getElementById('ap-stock').value);
  fd.append('description', description);
  const isCustom = document.getElementById('ap-custom').value === 'true';
  fd.append('is_customizable', isCustom);
  fd.append('manufactured_date', document.getElementById('ap-mfg-date').value);
  
  // Collect Variants
  const type = document.getElementById('ap-variant-type').value;
  const variants = [];
  if (type) {
    document.querySelectorAll('.variant-row').forEach(row => {
      const select = row.querySelector('.v-spec-select');
      const customInput = row.querySelector('.v-spec-custom');
      const stockInput = row.querySelector('.v-stock');
      const label = select.value === 'CUSTOM' ? customInput.value : select.value;
      const rowId = row.id;
      
      if (label) {
        variants.push({
          variant_type: type,
          variant_label: label,
          stock: stockInput.value || 0,
          custom_fonts: getSelectedOpts('fonts', rowId),
          custom_colors: getSelectedOpts('colors', rowId)
        });
      }
    });
  }
  if (variants.length > 0) {
    fd.append('variants', JSON.stringify(variants));
  } else if (isCustom) {
    showAdminAlert("Variant Required", "Customizable products <b>must</b> have at least one variant (e.g., Size or Style) to house the personalization options.");
    return;
  }

  if (tempProductImages.length < 3 || tempProductImages.length > 4) {
    showAdminAlert("Invalid Image Count", `You have added <b>${tempProductImages.length}</b> images. Please provide exactly <b>3 or 4 images</b> to continue.`);
    return;
  }
  tempProductImages.forEach(file => fd.append('images[]', file));

  const res = await api('/api/products/create.php', {method:'POST', body:fd});
  if (res?.success) { 
    closeModal(true); 
    showToast('Product created!','✓'); 
    loadAdminProducts(); 
  }
  else showToast(res?.message||'Failed','✗');
}

async function toggleProductVisibility(id) {
  showAdminConfirm(
    "Product Visibility", 
    "Are you sure you want to change the visibility of this product? Hidden products won't be seen by customers.",
    async () => {
      const res = await api('/api/products/toggle_visibility.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productID: id })
      });
      if (res?.success) {
        showToast(res.message || 'Visibility updated', '✓');
        loadAdminProducts();
      } else {
        showToast(res?.message || 'Failed to update', '✗');
      }
    },
    "Yes, Proceed", "Cancel"
  );
}

async function deleteProduct(id) {
  showAdminConfirm(
    "Delete Product", 
    "This action cannot be undone. Are you sure you want to <b>permanently delete</b> this product and archive its history?",
    async () => {
      const res = await api('/api/products/delete.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productID: id })
      });
      if (res?.success) {
        showToast('Product removed & archived', '✓');
        loadAdminProducts();
      } else {
        showToast(res?.message || 'Failed to delete', '✗');
      }
    },
    "Yes, Delete", "Cancel"
  );
}

/* ── CUSTOMERS ── */
let customersPage = 1;
async function loadCustomers(resetPage = false) {
  if (resetPage) customersPage = 1;
  const search = document.querySelector('#customers-search')?.value || '';
  const sort = document.querySelector('#customers-sort')?.value || 'newest';
  const res = await api(`/api/customers/list.php?page=${customersPage}&search=${encodeURIComponent(search)}&sort=${sort}`);
  
  const el = document.getElementById('customers-content');
  if (!el) return;

  if (!res?.success) {
    el.innerHTML = `<div class="nothing-follows" style="color:var(--accent);">${res?.message || 'Failed to load customers'}</div>`;
    return;
  }

  el.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:16px;">
      <input id="customers-search" class="order-search" placeholder="Search by name, email or phone..." value="${search}" onkeydown="if(event.key==='Enter')loadCustomers(true)" style="flex:1;">
      <select id="customers-sort" class="filter-select" onchange="loadCustomers(true)">
        <option value="newest" ${(!document.querySelector('#customers-sort') || document.querySelector('#customers-sort').value==='newest')?'selected':''}>Recently Joined</option>
        <option value="oldest" ${document.querySelector('#customers-sort')?.value==='oldest'?'selected':''}>Oldest Customers</option>
        <option value="orders-desc" ${document.querySelector('#customers-sort')?.value==='orders-desc'?'selected':''}>Most Orders</option>
        <option value="orders-asc" ${document.querySelector('#customers-sort')?.value==='orders-asc'?'selected':''}>Least Orders</option>
      </select>
      <button class="btn-primary" onclick="loadCustomers(true)">Search</button>
    </div>
    <div style="background:var(--white);border:1px solid var(--border);padding:16px 20px;">
      <table class="admin-table">
        <thead><tr><th>Customer</th><th>Email</th><th>Contact</th><th>Type</th><th>Orders</th><th>Joined</th></tr></thead>
        <tbody>
          ${res.data.customers.map(c => `
            <tr>
              <td>
                <div style="display:flex; align-items:center; gap:10px;">
                  <div style="width:32px; height:32px; border-radius:50%; background:var(--sand); display:flex; align-items:center; justify-content:center; overflow:hidden;">
                    ${c.photo ? `<img src="${BASE}/${c.photo}" style="width:100%; height:100%; object-fit:cover;">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px; height:16px; color:var(--olive);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`}
                  </div>
                  <span style="font-weight:600;">${c.name}</span>
                </div>
              </td>
              <td>${c.email}</td>
              <td>${c.contact_number || '—'}</td>
              <td><span class="status-badge" style="background:var(--cream); color:var(--dark-olive); border:1px solid var(--border);">${c.customer_type || 'Customer'}</span></td>
              <td><strong>${c.order_count}</strong> orders</td>
              <td style="font-size:11px; color:var(--text-mid);">${c.created_date.split(' ')[0]}</td>
            </tr>
          `).join('') || '<tr><td colspan="6" class="nothing-follows">No customers found</td></tr>'}
        </tbody>
      </table>
    </div>
    <div class="pagination" style="margin-top:16px;">
      ${renderAdminPagination(res.data.page, res.data.total_pages, 'customersPage', 'loadCustomers')}
    </div>`;
}

/* ── VOUCHERS ── */
async function loadVouchers() {
  const container = document.getElementById('vouchers-content');
  if (!container) return;
  
  const res = await api('/api/vouchers/list.php?details=1');
  if (!res?.success) {
    container.innerHTML = `<div class="nothing-follows" style="color:var(--accent);">
      ${res?.message || 'Failed to sync with voucher database'}
    </div>`;
    return;
  }
  
  if (res.data.length === 0) {
    container.innerHTML = '<div class="nothing-follows">No vouchers created yet. Start by adding one!</div>';
    return;
  }

  container.innerHTML = `
    <div style="background:var(--white);border:1px solid var(--border);padding:16px 20px;">
      <table class="admin-table"><thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Value</th><th>Valid Until</th><th>Usage</th><th>Actions</th></tr></thead>
      <tbody>${res.data.map(v => `
        <tr>
          <td style="font-weight:600;letter-spacing:1px;">${v.code}</td>
          <td>${v.name}</td>
          <td>${v.voucher_type}</td>
          <td>${v.voucher_type.includes('Percentage')?v.discount_value+'%':'₱'+Number(v.discount_value).toLocaleString()}</td>
          <td>${v.expiration_date}</td>
          <td>
            <span class="status-badge ${Number(v.allocation_count) > 0 ? 'status-processing' : 'status-pending'}" 
                  style="cursor:pointer;" 
                  onclick="toggleVoucherAllocations('${v.voucherID}')">
              ${v.allocation_count} Granted
            </span>
          </td>
          <td><button class="action-btn-sm" style="color:var(--accent);" onclick="deleteVoucher('${v.voucherID}')">Delete</button></td>
        </tr>
        <tr id="alloc-row-${v.voucherID}" style="display:none; background:var(--cream);">
          <td colspan="7" style="padding:10px 20px;">
            <div style="font-size:11px; font-weight:600; color:var(--text-mid); margin-bottom:5px;">GRANT HISTORY:</div>
            ${v.allocations && v.allocations.length ? `
              <div style="display:flex; flex-wrap:wrap; gap:8px;">
                ${v.allocations.map(a => `
                  <div style="background:white; border:1px solid var(--border); padding:4px 8px; border-radius:4px; font-size:11px;">
                    <strong>${a.customer_name}</strong> <span style="color:var(--text-light);">on ${a.created_date.split(' ')[0]}</span>
                  </div>
                `).join('')}
              </div>
            ` : '<div style="font-size:11px; color:var(--text-light);">No allocations yet.</div>'}
          </td>
        </tr>
      `).join('')}</tbody></table>
    </div>`;
}

function toggleVoucherAllocations(id) {
  const row = document.getElementById('alloc-row-' + id);
  if (row) row.style.display = row.style.display === 'none' ? 'table-row' : 'none';
}

function showAddVoucherForm() {
  document.getElementById('voucher-modal-body').innerHTML = `
    <form onsubmit="createVoucher(event)">
      <div class="form-group"><label>Code</label><input type="text" id="vc-code" required placeholder="SUMMER2026"></div>
      <div class="form-group"><label>Name</label><input type="text" id="vc-name" required placeholder="Summer Sale"></div>
      <div class="form-row">
        <div class="form-group"><label>Type</label><select id="vc-type"><option>Item Percentage</option><option>Item Fixed Amount</option></select></div>
        <div class="form-group"><label>Value</label><input type="number" id="vc-value" step="0.01" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Start Date</label><input type="date" id="vc-start" required value="${new Date().toISOString().split('T')[0]}"></div>
        <div class="form-group"><label>Validity Period</label>
          <select id="vc-duration" onchange="setVoucherDuration(this.value)">
            <option value="custom">Custom Date</option>
            <option value="7">1 Week</option>
            <option value="30" selected>1 Month</option>
            <option value="180">6 Months</option>
            <option value="365">1 Year</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>Expiration Date</label><input type="date" id="vc-end" required></div>
      <button type="submit" class="btn-primary" style="width:100%;">Create Voucher</button>
    </form>`;
  openAdminModal('modal-voucher');
  setVoucherDuration('30'); // Default to 1 Month
}

function setVoucherDuration(days) {
  if (days === 'custom') return;
  const startVal = document.getElementById('vc-start').value;
  const start = startVal ? new Date(startVal) : new Date();
  const end = new Date(start);
  end.setDate(start.getDate() + parseInt(days));
  document.getElementById('vc-end').value = end.toISOString().split('T')[0];
}

async function createVoucher(e) {
  e.preventDefault();
  const res = await api('/api/vouchers/create.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
    code:document.getElementById('vc-code').value, name:document.getElementById('vc-name').value,
    voucher_type:document.getElementById('vc-type').value, discount_value:document.getElementById('vc-value').value,
    start_date:document.getElementById('vc-start').value, expiration_date:document.getElementById('vc-end').value
  })});
  if (res?.success) { closeModal(); showToast('Voucher created','✓'); loadVouchers(); }
  else showToast(res?.message||'Failed','✗');
}

async function deleteVoucher(id) {
  if (!confirm('Delete this voucher?')) return;
  await api('/api/vouchers/delete.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({voucherID:id})});
  loadVouchers();
}

/* ── INQUIRIES ── */
async function loadInquiries() {
  const res = await api('/api/inquiries/list.php');
  if (!res?.success) return;
  document.getElementById('inquiries-content').innerHTML = `
    <div style="background:var(--white);border:1px solid var(--border);padding:16px 20px;">
      <table class="admin-table"><thead><tr><th>Customer</th><th>Type</th><th>Message</th><th>Date</th><th>Responses</th><th>Actions</th></tr></thead>
      <tbody>${res.data.map(i => `<tr>
        <td>${i.customer_name}</td><td>${i.inquiry_type}</td>
        <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;">${i.message}</td>
        <td>${i.date}</td><td>${i.response_count}</td>
        <td><button class="action-btn-sm primary" onclick="respondInquiry('${i.inquiryID}','${i.customer_name}')">Respond</button></td>
      </tr>`).join('')}</tbody></table>
    </div>`;
}

async function respondInquiry(id, name) {
  const res = await api(`/api/inquiries/admin_detail.php?id=${id}`);
  if (!res?.success) return;
  const i = res.data;
  
  let historyHtml = `
    <div style="background:var(--card-bg); padding:12px; border-radius:8px; margin-bottom:16px; font-size:12.5px; border:1px solid var(--border); max-height:250px; overflow-y:auto;">
      <div style="margin-bottom:12px; border-bottom:1px solid var(--border); padding-bottom:8px; display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <span style="font-weight:700; color:var(--dark-olive);">${i.customer_name}:</span> ${i.message}
          <div style="font-size:9px; color:var(--text-light); margin-top:2px;">${i.date}</div>
        </div>
        <button onclick="prepareAdminReply('${i.inquiryID}', '${i.message.substring(0,50).replace(/'/g,"\\'")}')" style="background:none; border:none; color:var(--olive); cursor:pointer; padding:4px;" title="Reply to this message">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg>
        </button>
      </div>`;
      
  if (i.responses && i.responses.length > 0) {
    i.responses.forEach(r => {
      const isAdm = r.sender_type === 'Admin';
      const sender = isAdm ? (r.admin_name || 'Admin') : i.customer_name;
      let quoteHtml = '';
      if (r.quoted_message) {
        quoteHtml = `<div style="background:rgba(0,0,0,0.05); padding:4px 8px; border-left:2px solid var(--olive); font-size:11px; margin-bottom:4px; opacity:0.8; font-style:italic;">"${r.quoted_message}..."</div>`;
      }
      historyHtml += `
        <div style="margin-bottom:12px; border-bottom:1px solid var(--border); padding-bottom:8px; ${isAdm?'opacity:0.8;':''}; display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            ${quoteHtml}
            <span style="font-weight:700; color:${isAdm?'var(--olive)':'#2c3e50'};">${sender}:</span> ${r.message}
            <div style="font-size:9px; color:var(--text-light); margin-top:2px;">${r.date}</div>
          </div>
          <button onclick="prepareAdminReply('${r.responseID}', '${r.message.substring(0,50).replace(/'/g,"\\'")}')" style="background:none; border:none; color:var(--olive); cursor:pointer; padding:4px;" title="Reply to this message">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg>
          </button>
        </div>`;
    });
  }
  historyHtml += `</div>`;

  document.getElementById('inquiry-modal-body').innerHTML = `
    ${historyHtml}
    <div id="admin-reply-indicator" style="display:none; background:var(--sand); padding:8px 12px; border-radius:4px; margin-bottom:12px; border-left:4px solid var(--olive);">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:11px; font-weight:700; color:var(--dark-olive);">Replying to...</span>
        <button onclick="cancelAdminReply()" style="background:none; border:none; color:var(--accent); cursor:pointer; font-size:16px;">&times;</button>
      </div>
      <div id="admin-reply-quote" style="font-size:10.5px; font-style:italic; opacity:0.8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></div>
    </div>
    <input type="hidden" id="ir-parent-id" value="">
    <div class="form-group"><label>Response Type</label>
      <select id="ir-type" onchange="const c=document.getElementById('ir-type-custom'); c.style.display=this.value==='Custom'?'block':'none'; if(this.value==='Custom')c.focus();">
        <option>Resolution</option><option>Follow-up</option><option>Escalation</option><option>Custom</option>
      </select>
      <input type="text" id="ir-type-custom" placeholder="Specify custom type..." style="display:none; width:100%; margin-top:8px; border:1px solid var(--border); padding:8px; font-size:12.5px;">
    </div>
    <div class="form-group"><label>Message</label><textarea id="ir-message" rows="4" style="width:100%;border:1px solid var(--border);padding:9px;font-size:13px;font-family:'Segoe UI',Arial,sans-serif;resize:vertical;" required placeholder="Type your response here..."></textarea></div>
    <button class="btn-primary" style="width:100%;" onclick="sendInquiryResponse('${id}')">Send Response</button>`;
  openAdminModal('modal-inquiry');
}

function prepareAdminReply(parentID, msg) {
  document.getElementById('ir-parent-id').value = parentID;
  document.getElementById('admin-reply-quote').textContent = `"${msg}..."`;
  document.getElementById('admin-reply-indicator').style.display = 'block';
  document.getElementById('ir-message').focus();
}

function cancelAdminReply() {
  document.getElementById('ir-parent-id').value = '';
  document.getElementById('admin-reply-indicator').style.display = 'none';
}

async function sendInquiryResponse(id) {
  const parentID = document.getElementById('ir-parent-id').value;
  let type = document.getElementById('ir-type').value;
  if (type === 'Custom') {
    type = document.getElementById('ir-type-custom').value.trim();
    if (!type) { showToast('Please specify custom type', '!'); return; }
  }
  const res = await api('/api/inquiries/respond.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
    inquiryID:id, parentID:parentID, response_type:type, message:document.getElementById('ir-message').value
  })});
  if (res?.success) { closeModal(); showToast('Response sent','✓'); loadInquiries(); }
  else showToast(res?.message||'Failed','✗');
}

/* ── BANNERS ── */
let currentBanners = [];

async function loadBanners() {
  const res = await api('/api/banners/list.php?all=1');
  if (!res?.success) return;
  currentBanners = res.data;
  document.getElementById('banners-content').innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;">
      ${res.data.map(b => `<div style="background:var(--white);border:1px solid var(--border);overflow:hidden;display:flex;flex-direction:column;justify-content:between;">
        <div style="height:120px;background:var(--card-bg);${b.image_path?'background:url('+BASE+'/'+b.image_path+') center/cover;':''}"></div>
        <div style="padding:12px;display:flex;flex-direction:column;flex-grow:1;justify-content:space-between;">
          <div>
            <div style="font-weight:600;font-size:13px;">${b.bannerID}</div>
            <div style="font-size:11px;color:var(--text-light);margin-top:4px;">${b.display_location} · Order: ${b.display_order}</div>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="action-btn-sm" style="color:var(--dark-olive);border:1px solid var(--border);padding:4px 8px;border-radius:4px;cursor:pointer;" onclick="showEditBannerForm('${b.bannerID}')">Edit</button>
            <button class="action-btn-sm" style="color:var(--accent);border:1px solid var(--border);padding:4px 8px;border-radius:4px;cursor:pointer;" onclick="deleteBanner('${b.bannerID}')">Delete</button>
          </div>
        </div>
      </div>`).join('')}
    </div>`;
}

function showAddBannerForm() {
  document.getElementById('product-modal-title').textContent = 'Add Banner';
  document.getElementById('product-modal-body').innerHTML = `
    <form id="add-banner-form" onsubmit="createBanner(event)" enctype="multipart/form-data">
      <div class="form-group"><label>URL</label><input type="text" id="bn-url" placeholder="/souveniria/" required></div>
      <div class="form-row">
        <div class="form-group"><label>Location</label>
          <select id="bn-loc" class="filter-select" style="width:100%;">
            <option value="home_hero">Home Hero</option>
            <option value="home_mid">Home Mid</option>
            <option value="home_footer">Home Footer</option>
            <option value="category">Category</option>
          </select>
        </div>
        <div class="form-group"><label>Display Order</label><input type="number" id="bn-order" value="0" required></div>
      </div>
      <div class="form-group"><label>Image</label><input type="file" id="bn-image" accept="image/*" required></div>
      <button type="submit" class="btn-primary" style="width:100%;margin-top:10px;">Create Banner</button>
    </form>`;
  openAdminModal('modal-product');
}

async function createBanner(e) {
  e.preventDefault();
  const fd = new FormData();
  fd.append('banner_url', document.getElementById('bn-url').value);
  fd.append('display_location', document.getElementById('bn-loc').value);
  fd.append('display_order', document.getElementById('bn-order').value);
  fd.append('banner_image', document.getElementById('bn-image').files[0]);
  const res = await api('/api/banners/create.php', {method:'POST', body:fd});
  if (res?.success) { closeModal(true); showToast('Banner created','✓'); loadBanners(); }
  else showToast(res?.message||'Failed','✗');
}

function showEditBannerForm(id) {
  const b = currentBanners.find(x => x.bannerID === id);
  if (!b) return;
  document.getElementById('product-modal-title').textContent = 'Edit Banner';
  document.getElementById('product-modal-body').innerHTML = `
    <form id="edit-banner-form" onsubmit="updateBanner(event, '${id}')" enctype="multipart/form-data">
      <div class="form-group"><label>URL</label><input type="text" id="bn-url" value="${b.banner_url||''}" placeholder="/souveniria/" required></div>
      <div class="form-row">
        <div class="form-group"><label>Location</label>
          <select id="bn-loc" class="filter-select" style="width:100%;">
            <option value="home_hero" ${b.display_location==='home_hero'?'selected':''}>Home Hero</option>
            <option value="home_mid" ${b.display_location==='home_mid'?'selected':''}>Home Mid</option>
            <option value="home_footer" ${b.display_location==='home_footer'?'selected':''}>Home Footer</option>
            <option value="category" ${b.display_location==='category'?'selected':''}>Category</option>
          </select>
        </div>
        <div class="form-group"><label>Display Order</label><input type="number" id="bn-order" value="${b.display_order||0}" required></div>
      </div>
      <div class="form-group">
        <label>Current Image</label>
        <div style="height:100px;background:var(--card-bg);${b.image_path?'background:url('+BASE+'/'+b.image_path+') center/cover;':''}margin-bottom:10px;border:1px solid var(--border);"></div>
        <label>Upload New Image (Optional)</label>
        <input type="file" id="bn-image" accept="image/*">
      </div>
      <button type="submit" class="btn-primary" style="width:100%;margin-top:10px;">Update Banner</button>
    </form>`;
  openAdminModal('modal-product');
}

async function updateBanner(e, id) {
  e.preventDefault();
  const fd = new FormData();
  fd.append('bannerID', id);
  fd.append('banner_url', document.getElementById('bn-url').value);
  fd.append('display_location', document.getElementById('bn-loc').value);
  fd.append('display_order', document.getElementById('bn-order').value);
  
  const fileInput = document.getElementById('bn-image');
  if (fileInput.files.length > 0) {
    fd.append('banner_image', fileInput.files[0]);
  }
  
  const res = await api('/api/banners/update.php', {method:'POST', body:fd});
  if (res?.success) { closeModal(true); showToast('Banner updated','✓'); loadBanners(); }
  else showToast(res?.message||'Failed','✗');
}

async function deleteBanner(id) {
  showAdminConfirm(
    "Delete Banner",
    "Are you sure you want to <b>permanently delete</b> this banner and remove its image from the disk?",
    async () => {
      const res = await api('/api/banners/delete.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bannerID: id })
      });
      if (res?.success) {
        showToast('Banner deleted', '✓');
        loadBanners();
      } else {
        showToast(res?.message || 'Failed to delete', '✗');
      }
    },
    "Yes, Delete", "Cancel"
  );
}

/* ── CHANGELOGS ── */
let changelogsPage = 1;
let clSearchTimeout = null;

function debounceChangelogSearch() {
  if (clSearchTimeout) clearTimeout(clSearchTimeout);
  clSearchTimeout = setTimeout(() => {
    changelogsPage = 1;
    loadChangelogs();
  }, 300);
}

async function updateChangelogBadge() {
  try {
    const res = await api('/api/changelogs/list.php?page=1&limit=1');
    if (res?.success) {
      const count = parseInt(res.data.unread_count) || 0;
      const badge = document.getElementById('changelog-badge-counter');
      if (badge) {
        badge.innerText = count > 99 ? '99+' : count;
        badge.style.display = count > 0 ? 'inline-block' : 'none';
      }
    }
  } catch (err) {
    console.error('Failed to update changelog badge:', err);
  }
}

async function markChangelogRead(logID) {
  const res = await api('/api/changelogs/mark_read.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ logID })
  });
  if (res?.success) {
    showToast('Changelog marked as read', '✓');
    updateChangelogBadge();
    loadChangelogs();
  } else {
    showToast(res?.message || 'Failed', '✗');
  }
}

async function markAllChangelogsRead() {
  const res = await api('/api/changelogs/mark_read.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  if (res?.success) {
    showToast('All changelogs marked as read', '✓');
    updateChangelogBadge();
    loadChangelogs();
  } else {
    showToast(res?.message || 'Failed', '✗');
  }
}

async function loadChangelogs() {
  const searchVal = document.getElementById('cl-search')?.value || '';
  const filterVal = document.getElementById('cl-filter')?.value || 'all';
  const sortVal = document.getElementById('cl-sort')?.value || 'date_desc';

  const res = await api(`/api/changelogs/list.php?page=${changelogsPage}&search=${encodeURIComponent(searchVal)}&read_status=${filterVal}&sort=${sortVal}`);
  if (!res?.success) return;

  document.getElementById('changelogs-content').innerHTML = `
    <!-- Control Panel -->
    <div style="display:flex; flex-wrap:wrap; gap:16px; align-items:center; justify-content:space-between; margin-bottom:20px; background:var(--white); border:1px solid var(--border); padding:16px 20px; border-radius:6px;">
      <div style="display:flex; flex-wrap:wrap; gap:12px; align-items:center; flex:1;">
        <!-- Search -->
        <div style="position:relative; min-width:240px;">
          <input type="text" id="cl-search" placeholder="Search logs by description or admin..." value="${searchVal}" oninput="debounceChangelogSearch()" style="width:100%; padding:10px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; box-sizing:border-box;">
        </div>
        
        <!-- Filter Read Status -->
        <select id="cl-filter" onchange="changelogsPage=1;loadChangelogs()" style="padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; background:#fff; cursor:pointer;">
          <option value="all" ${filterVal === 'all' ? 'selected' : ''}>All Entries</option>
          <option value="unread" ${filterVal === 'unread' ? 'selected' : ''}>Unread Only</option>
          <option value="read" ${filterVal === 'read' ? 'selected' : ''}>Read Only</option>
        </select>
        
        <!-- Sort Order -->
        <select id="cl-sort" onchange="changelogsPage=1;loadChangelogs()" style="padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; background:#fff; cursor:pointer;">
          <option value="date_desc" ${sortVal === 'date_desc' ? 'selected' : ''}>Newest First</option>
          <option value="date_asc" ${sortVal === 'date_asc' ? 'selected' : ''}>Oldest First</option>
          <option value="read_asc" ${sortVal === 'read_asc' ? 'selected' : ''}>Unread First</option>
          <option value="read_desc" ${sortVal === 'read_desc' ? 'selected' : ''}>Read First</option>
        </select>
      </div>

      <div>
        <button class="btn-outline" onclick="markAllChangelogsRead()" style="padding:10px 16px; font-size:12.5px; font-weight:600; display:flex; align-items:center; gap:6px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><polyline points="20 6 9 17 4 12"/></svg>
          Mark All as Read
        </button>
      </div>
    </div>

    <!-- Table Container -->
    <div style="background:var(--white); border:1px solid var(--border); padding:16px 20px; border-radius:6px; box-shadow:0 2px 10px rgba(90,79,47,0.02); overflow-x:auto;">
      <table class="admin-table" style="width:100%; border-collapse:collapse;">
        <thead>
          <tr style="border-bottom:2px solid var(--border); text-align:left;">
            <th style="padding:12px 8px; font-size:12.5px; font-weight:700; color:var(--text-mid); width:150px;">Date & Time</th>
            <th style="padding:12px 8px; font-size:12.5px; font-weight:700; color:var(--text-mid); width:120px;">Admin User</th>
            <th style="padding:12px 8px; font-size:12.5px; font-weight:700; color:var(--text-mid); width:100px;">Category</th>
            <th style="padding:12px 8px; font-size:12.5px; font-weight:700; color:var(--text-mid);">Changelog Details</th>
            <th style="padding:12px 8px; font-size:12.5px; font-weight:700; color:var(--text-mid); text-align:right; width:120px;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${res.data.logs.length === 0 
            ? `<tr><td colspan="5" style="padding:32px; text-align:center; color:var(--text-light); font-style:italic;">No changelogs found matching the criteria.</td></tr>`
            : res.data.logs.map(l => {
                const isUnread = !l.is_read;
                const rowBg = isUnread ? 'rgba(235,94,85,0.02)' : 'transparent';
                const dateFormatted = new Date(l.created_date).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                return `
                  <tr style="border-bottom:1px solid var(--border); background:${rowBg}; transition:background 0.2s;" onmouseover="this.style.background='rgba(90,79,47,0.02)'" onmouseout="this.style.background='${rowBg}'">
                    <td style="padding:14px 8px; font-size:12.5px; color:var(--text-mid); font-family:monospace; font-weight:600;">${dateFormatted}</td>
                    <td style="padding:14px 8px; font-size:13px; font-weight:600; color:var(--text-dark);">${l.admin_name || '<span style="color:var(--text-light);font-style:italic;">System</span>'}</td>
                    <td style="padding:14px 8px;"><span class="status-badge" style="font-size:11px; padding:3px 8px; border-radius:4px; font-weight:600; background:var(--sand); color:var(--dark-olive);">${l.update_type || 'System'}</span></td>
                    <td style="padding:14px 8px; font-size:13px; color:var(--text-dark); line-height:1.45;">
                      <div style="display:flex; align-items:center; gap:8px;">
                        ${isUnread ? '<span style="background:rgba(235,94,85,0.08); color:var(--accent); font-size:9px; font-weight:700; padding:2px 6px; border-radius:4px; text-transform:uppercase; letter-spacing:0.5px; flex-shrink:0; border:1px solid rgba(235,94,85,0.2);">Unread</span>' : ''}
                        <span style="${isUnread ? 'font-weight:600;' : ''}">${l.description}</span>
                      </div>
                    </td>
                    <td style="padding:14px 8px; text-align:right;">
                      ${isUnread 
                        ? `<button class="btn-primary" onclick="markChangelogRead('${l.logID}')" style="padding:6px 12px; font-size:11px; border-radius:4px; letter-spacing:0.5px; text-transform:uppercase; font-weight:600;">Mark Read</button>` 
                        : `<span style="font-size:12px; color:var(--text-light); font-weight:600; padding-right:8px; display:inline-block;">✓ Opened</span>`
                      }
                    </td>
                  </tr>
                `;
              }).join('')
          }
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div class="pagination" style="margin-top:20px; display:flex; justify-content:center;">
      ${renderAdminPagination(res.data.page, res.data.total_pages, 'changelogsPage', 'loadChangelogs')}
    </div>
  `;

  const searchInput = document.getElementById('cl-search');
  if (searchInput && searchVal) {
    searchInput.focus();
    searchInput.setSelectionRange(searchVal.length, searchVal.length);
  }

  updateChangelogBadge();
}

/* ── REPORTS ── */
function loadReports() {
  document.getElementById('reports-content').innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:16px;">
      <div style="background:var(--white);border:1px solid var(--border);padding:20px;">
        <h3 style="font-family:'Georgia',serif;font-size:16px;color:var(--dark-olive);margin-bottom:12px;">Sales Report</h3>
        <p style="font-size:12px;color:var(--text-light);margin-bottom:16px;">Download sales data as CSV</p>
        <a href="${BASE}/api/reports/export.php?type=sales" class="btn-primary" style="text-decoration:none;">Download Sales CSV</a>
      </div>
      <div style="background:var(--white);border:1px solid var(--border);padding:20px;">
        <h3 style="font-family:'Georgia',serif;font-size:16px;color:var(--dark-olive);margin-bottom:12px;">Revenue Report</h3>
        <p style="font-size:12px;color:var(--text-light);margin-bottom:16px;">Monthly revenue breakdown</p>
        <a href="${BASE}/api/reports/export.php?type=revenue" class="btn-primary" style="text-decoration:none;">Download Revenue CSV</a>
      </div>
      <div style="background:var(--white);border:1px solid var(--border);padding:20px;">
        <h3 style="font-family:'Georgia',serif;font-size:16px;color:var(--dark-olive);margin-bottom:12px;">Bestsellers</h3>
        <p style="font-size:12px;color:var(--text-light);margin-bottom:16px;">Top-selling products</p>
        <a href="${BASE}/api/reports/export.php?type=bestsellers" class="btn-primary" style="text-decoration:none;">Download Bestsellers CSV</a>
      </div>
      <div style="background:var(--white);border:1px solid var(--border);padding:20px;">
        <h3 style="font-family:'Georgia',serif;font-size:16px;color:var(--dark-olive);margin-bottom:12px;">Customer Report</h3>
        <p style="font-size:12px;color:var(--text-light);margin-bottom:16px;">Customer data and spending</p>
        <a href="${BASE}/api/reports/export.php?type=customers" class="btn-primary" style="text-decoration:none;">Download Customer CSV</a>
      </div>
    </div>`;
}

/* ── SETTINGS ── */
let activeSettingsTab = 'store';

async function loadSettings() {
  const res = await api('/api/settings/get.php');
  if (!res?.success) return;
  const s = res.data;
  
  const paymentMethodsList = s.payment || [];
  const adminsList = s.admins || [];
  
  document.getElementById('settings-content').innerHTML = `
    <div style="max-width:1100px; margin:0 auto; display:grid; grid-template-columns:250px 1fr; gap:30px; align-items:start;">
      <!-- Sidebar Tabs Navigation -->
      <div style="background:var(--white); border:1px solid var(--border); border-radius:8px; padding:16px; box-shadow:0 4px 12px rgba(90,79,47,0.03);">
        <h4 style="font-family:'Georgia',serif; font-size:14px; color:var(--dark-olive); margin:0 0 16px 8px; text-transform:uppercase; letter-spacing:1px; font-weight:700;">System Settings</h4>
        <div style="display:flex; flex-direction:column; gap:8px;">
          <!-- Tab 1 -->
          <div onclick="switchSettingsTab('store')" id="tab-store" style="display:flex; align-items:center; gap:12px; padding:12px 16px; border-radius:6px; cursor:pointer; font-weight:600; font-size:13.5px; transition:all 0.2s; ${activeSettingsTab === 'store' ? 'background:var(--olive); color:var(--cream);' : 'color:var(--text-dark);'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px; height:18px;"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            Store Profile
          </div>
          <!-- Tab 2 -->
          <div onclick="switchSettingsTab('payment')" id="tab-payment" style="display:flex; align-items:center; gap:12px; padding:12px 16px; border-radius:6px; cursor:pointer; font-weight:600; font-size:13.5px; transition:all 0.2s; ${activeSettingsTab === 'payment' ? 'background:var(--olive); color:var(--cream);' : 'color:var(--text-dark);'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px; height:18px;"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            Payment Methods
            <span style="font-size:10px; background:${paymentMethodsList.filter(p=>p.is_enabled).length > 0 ? '#4a8250' : '#777'}; color:#fff; padding:2px 6px; border-radius:10px; margin-left:auto; font-weight:700;">
              ${paymentMethodsList.filter(p=>p.is_enabled).length}
            </span>
          </div>
          <!-- Tab 3 -->
          <div onclick="switchSettingsTab('admins')" id="tab-admins" style="display:flex; align-items:center; gap:12px; padding:12px 16px; border-radius:6px; cursor:pointer; font-weight:600; font-size:13.5px; transition:all 0.2s; ${activeSettingsTab === 'admins' ? 'background:var(--olive); color:var(--cream);' : 'color:var(--text-dark);'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px; height:18px;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Access Accounts
            <span style="font-size:10px; background:var(--olive); color:var(--cream); padding:2px 6px; border-radius:10px; margin-left:auto; font-weight:700;">
              ${adminsList.length}
            </span>
          </div>
        </div>
      </div>

      <!-- Main Config Pane -->
      <div style="background:var(--white); border:1px solid var(--border); border-radius:8px; box-shadow:0 4px 20px rgba(90,79,47,0.04); overflow:hidden;">
        
        <!-- SECTION: STORE PROFILE -->
        <div id="sect-store" style="display: ${activeSettingsTab === 'store' ? 'block' : 'none'}; padding:40px;">
          <h3 style="font-family:'Georgia',serif; font-size:20px; color:var(--dark-olive); margin:0 0 6px 0; font-weight:700;">Store Information</h3>
          <p style="font-size:12.5px; color:var(--text-light); margin:0 0 30px 0;">Customize the public metadata of your storefront such as titles, email, and phone contact channels.</p>
          
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px 24px; margin-bottom:30px;">
            <div class="form-group" style="grid-column: span 1;">
              <label style="font-weight:700; color:var(--text-mid); font-size:11.5px; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; display:block;">Store Name</label>
              <input type="text" id="set-name" value="${s.store?.store_name||''}" style="width:100%; padding:11px 14px; border:1px solid var(--border); border-radius:5px; font-size:13.5px; box-sizing:border-box; transition:border-color 0.2s;" onfocus="this.style.borderColor='var(--olive)'" onblur="this.style.borderColor='var(--border)'">
            </div>
            <div class="form-group" style="grid-column: span 1;">
              <label style="font-weight:700; color:var(--text-mid); font-size:11.5px; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; display:block;">Store Tagline</label>
              <input type="text" id="set-tagline" value="${s.store?.store_tagline||''}" style="width:100%; padding:11px 14px; border:1px solid var(--border); border-radius:5px; font-size:13.5px; box-sizing:border-box; transition:border-color 0.2s;" onfocus="this.style.borderColor='var(--olive)'" onblur="this.style.borderColor='var(--border)'">
            </div>
            <div class="form-group" style="grid-column: span 1;">
              <label style="font-weight:700; color:var(--text-mid); font-size:11.5px; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; display:block;">Contact Email</label>
              <input type="email" id="set-email" value="${s.store?.contact_email||''}" style="width:100%; padding:11px 14px; border:1px solid var(--border); border-radius:5px; font-size:13.5px; box-sizing:border-box; transition:border-color 0.2s;" onfocus="this.style.borderColor='var(--olive)'" onblur="this.style.borderColor='var(--border)'">
            </div>
            <div class="form-group" style="grid-column: span 1;">
              <label style="font-weight:700; color:var(--text-mid); font-size:11.5px; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; display:block;">Contact Phone</label>
              <input type="text" id="set-phone" value="${s.store?.contact_phone||''}" style="width:100%; padding:11px 14px; border:1px solid var(--border); border-radius:5px; font-size:13.5px; box-sizing:border-box; transition:border-color 0.2s;" onfocus="this.style.borderColor='var(--olive)'" onblur="this.style.borderColor='var(--border)'">
            </div>
          </div>
          
          <button class="btn-primary" onclick="saveSettings('store')" style="padding:12px 28px; font-weight:600; font-size:12.5px; letter-spacing:0.5px; text-transform:uppercase;">Save Store Settings</button>
        </div>

        <!-- SECTION: PAYMENT METHODS -->
        <div id="sect-payment" style="display: ${activeSettingsTab === 'payment' ? 'block' : 'none'}; padding:40px;">
          <h3 style="font-family:'Georgia',serif; font-size:20px; color:var(--dark-olive); margin:0 0 6px 0; font-weight:700;">Payment Gateways</h3>
          <p style="font-size:12.5px; color:var(--text-light); margin:0 0 30px 0;">Configure and toggle the check-out payment processors available on the customer shop interface.</p>
          
          <div style="display:flex; flex-direction:column; gap:20px; margin-bottom:35px;">
            ${paymentMethodsList.map(p => {
              const statusText = p.is_enabled ? 'Active' : 'Disabled';
              const statusColor = p.is_enabled ? '#4a8250' : '#777';
              const statusBg = p.is_enabled ? 'rgba(74,130,80,0.08)' : 'rgba(119,119,119,0.08)';
              return `
                <div style="display:flex; align-items:center; justify-content:space-between; padding:20px; background:#faf9f5; border:1px solid var(--border); border-radius:8px; transition:box-shadow 0.2s;" onmouseover="this.style.boxShadow='0 4px 12px rgba(0,0,0,0.03)'" onmouseout="this.style.boxShadow='none'">
                  <div style="display:flex; align-items:center; gap:16px;">
                    <div style="width:42px; height:42px; border-radius:50%; background:var(--sand); display:flex; align-items:center; justify-content:center;">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px; height:20px; color:var(--olive);"><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10"/></svg>
                    </div>
                    <div>
                      <h4 style="font-size:14.5px; font-weight:700; color:var(--text-dark); margin:0 0 4px 0;">${p.payment_method} Gateway</h4>
                      <span id="badge-status-${p.paymentSettingID}" style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:4px; text-transform:uppercase; color:${statusColor}; background:${statusBg}; display:inline-block;">
                        ${statusText}
                      </span>
                    </div>
                  </div>
                  
                  <!-- Switch Toggle -->
                  <label style="position:relative; display:inline-block; width:52px; height:28px; cursor:pointer;">
                    <input type="checkbox" id="pay-${p.paymentSettingID}" ${p.is_enabled ? 'checked' : ''} onchange="togglePaymentLabel('${p.paymentSettingID}')" style="opacity:0; width:0; height:0;">
                    <span style="position:absolute; top:0; left:0; right:0; bottom:0; border-radius:34px; transition:0.3s; background-color:${p.is_enabled ? 'var(--olive)' : '#ccc'};"></span>
                    <span style="position:absolute; height:20px; width:20px; left:4px; bottom:4px; background-color:white; border-radius:50%; transition:0.3s; transform:${p.is_enabled ? 'translateX(24px)' : 'translateX(0)'};"></span>
                  </label>
                </div>
              `;
            }).join('')}
          </div>

          <button class="btn-primary" onclick="savePaymentSettings([${paymentMethodsList.map(p=>`'${p.paymentSettingID}'`).join(',')}])" style="padding:12px 28px; font-weight:600; font-size:12.5px; letter-spacing:0.5px; text-transform:uppercase;">Save Payment Settings</button>
        </div>

        <!-- SECTION: ADMINISTRATIVE USERS -->
        <div id="sect-admins" style="display: ${activeSettingsTab === 'admins' ? 'block' : 'none'}; padding:40px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px;">
            <div>
              <h3 style="font-family:'Georgia',serif; font-size:20px; color:var(--dark-olive); margin:0 0 6px 0; font-weight:700;">Access Accounts</h3>
              <p style="font-size:12.5px; color:var(--text-light); margin:0;">View active personnel and create new administrative credentials with full privileges.</p>
            </div>
            <button class="btn-primary" onclick="toggleAddAdminForm()" style="padding:10px 16px; font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">
              <span id="btn-add-admin-text">+ Add Admin</span>
            </button>
          </div>

          <!-- Add Admin Sliding Form Panel -->
          <div id="add-admin-form-panel" style="display:none; background:#faf9f5; border:1px solid var(--border); border-radius:8px; padding:28px; margin-bottom:30px; box-sizing:border-box;">
            <h4 style="font-family:'Georgia',serif; font-size:16px; color:var(--dark-olive); margin:0 0 20px 0; font-weight:700;">Create Administrative User</h4>
            
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px 20px; margin-bottom:24px;">
              <!-- Left Column: Account Details -->
              <div style="display:flex; flex-direction:column; gap:16px;">
                <h5 style="font-size:12px; font-weight:700; color:var(--dark-olive); text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid var(--border); padding-bottom:6px; margin:0;">Account Information</h5>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Full Name</label>
                  <input type="text" id="na-name" placeholder="John Doe" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; box-sizing:border-box;">
                </div>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Email Address</label>
                  <input type="email" id="na-email" placeholder="john@example.com" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; box-sizing:border-box;">
                </div>

                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Contact Number</label>
                  <input type="text" id="na-contact" placeholder="09123456789" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; box-sizing:border-box;">
                </div>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Access Password</label>
                  <div style="position:relative;">
                    <input type="password" id="na-password" placeholder="Create strong password" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; padding-right:40px; box-sizing:border-box;">
                    <svg class="eye-blink" onclick="const input=document.getElementById('na-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:16px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
                  </div>
                </div>

                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Confirm Password</label>
                  <div style="position:relative;">
                    <input type="password" id="na-confirm-password" placeholder="Confirm your password" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; padding-right:40px; box-sizing:border-box;">
                    <svg class="eye-blink" onclick="const input=document.getElementById('na-confirm-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:16px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
                  </div>
                </div>
              </div>

              <!-- Right Column: Address Details -->
              <div style="display:flex; flex-direction:column; gap:16px;">
                <h5 style="font-size:12px; font-weight:700; color:var(--dark-olive); text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid var(--border); padding-bottom:6px; margin:0;">Address Information</h5>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Region</label>
                  <select id="na-region" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; background:#fff; cursor:pointer; box-sizing:border-box;">
                    <option value="">Select Region</option>
                  </select>
                </div>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Province</label>
                  <select id="na-province" disabled style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; background:#fff; cursor:pointer; box-sizing:border-box;">
                    <option value="">Select Province</option>
                  </select>
                </div>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">City / Municipality</label>
                  <select id="na-city" disabled style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; background:#fff; cursor:pointer; box-sizing:border-box;">
                    <option value="">Select City/Municipality</option>
                  </select>
                </div>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Barangay</label>
                  <select id="na-barangay" disabled style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; background:#fff; cursor:pointer; box-sizing:border-box;">
                    <option value="">Select Barangay</option>
                  </select>
                </div>
              </div>
            </div>
            
            <div style="display:flex; gap:10px; justify-content:flex-end;">
              <button class="btn-outline" onclick="toggleAddAdminForm()" style="padding:8px 16px; font-size:12px;">Cancel</button>
              <button class="btn-primary" onclick="addAdmin()" style="padding:8px 24px; font-size:12px;">Add Account</button>
            </div>
          </div>

          <!-- Admins List Grid -->
          <div style="display:grid; grid-template-columns:1fr; gap:12px;">
            ${adminsList.map(ad => {
              const dateText = ad.created_date ? new Date(ad.created_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A';
              const nameInitial = (ad.name || 'A')[0].toUpperCase();
              return `
                <div style="display:flex; align-items:center; gap:16px; padding:16px; border:1px solid var(--border); border-radius:6px; background:#fff; transition:all 0.2s;" onmouseover="this.style.borderColor='var(--olive)';" onmouseout="this.style.borderColor='var(--border)';">
                  <div style="width:40px; height:40px; background:var(--sand); border-radius:50%; display:flex; align-items:center; justify-content:center; font-family:'Georgia',serif; font-size:16px; font-weight:700; color:var(--dark-olive); flex-shrink:0;">
                    ${nameInitial}
                  </div>
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:13.5px; font-weight:700; color:var(--text-dark); margin-bottom:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${ad.name}</div>
                    <div style="font-size:12px; color:var(--text-light); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${ad.email}</div>
                  </div>
                  <div style="text-align:right; flex-shrink:0;">
                    <span style="font-size:10.5px; font-weight:700; background:rgba(74,130,80,0.08); color:var(--olive); padding:3px 8px; border-radius:4px; display:inline-block; text-transform:uppercase; margin-bottom:4px;">Full Access</span>
                    <div style="font-size:11px; color:var(--text-light);">Added ${dateText}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

      </div>
    </div>
  `;
}

function switchSettingsTab(tabName) {
  activeSettingsTab = tabName;
  
  document.getElementById('sect-store').style.display = 'none';
  document.getElementById('sect-payment').style.display = 'none';
  document.getElementById('sect-admins').style.display = 'none';
  
  const tabs = ['store', 'payment', 'admins'];
  tabs.forEach(t => {
    const el = document.getElementById(`tab-${t}`);
    if (el) {
      el.style.background = 'transparent';
      el.style.color = 'var(--text-dark)';
    }
  });

  document.getElementById(`sect-${tabName}`).style.display = 'block';
  const activeEl = document.getElementById(`tab-${tabName}`);
  if (activeEl) {
    activeEl.style.background = 'var(--olive)';
    activeEl.style.color = 'var(--cream)';
  }
}

function togglePaymentLabel(paymentID) {
  const input = document.getElementById(`pay-${paymentID}`);
  const slider = input.nextElementSibling;
  const knob = slider.nextElementSibling;
  const badge = document.getElementById(`badge-status-${paymentID}`);

  if (input.checked) {
    slider.style.backgroundColor = 'var(--olive)';
    knob.style.transform = 'translateX(24px)';
    badge.innerText = 'Active';
    badge.style.color = '#4a8250';
    badge.style.backgroundColor = 'rgba(74,130,80,0.08)';
  } else {
    slider.style.backgroundColor = '#ccc';
    knob.style.transform = 'translateX(0)';
    badge.innerText = 'Disabled';
    badge.style.color = '#777';
    badge.style.backgroundColor = 'rgba(119,119,119,0.08)';
  }
}

function toggleAddAdminForm() {
  const panel = document.getElementById('add-admin-form-panel');
  const btnText = document.getElementById('btn-add-admin-text');
  
  if (panel.style.display === 'none') {
    panel.style.display = 'block';
    btnText.innerText = '✕ Close Form';
    initializeAdminAddressCascades();
  } else {
    panel.style.display = 'none';
    btnText.innerText = '+ Add Admin';
  }
}

async function initializeAdminAddressCascades() {
  const regSel = document.getElementById('na-region');
  const provSel = document.getElementById('na-province');
  const citySel = document.getElementById('na-city');
  const brgySel = document.getElementById('na-barangay');
  
  if (!regSel || !provSel || !citySel || !brgySel) return;

  const resetSel = (sel, text) => { sel.innerHTML = `<option value="">${text}</option>`; sel.disabled = true; };
  const addOpt = (sel, val, text, code) => { 
    const opt = document.createElement('option');
    opt.value = val; opt.textContent = text; opt.dataset.code = code;
    sel.appendChild(opt); 
  };

  resetSel(provSel, 'Select Province');
  resetSel(citySel, 'Select City/Municipality');
  resetSel(brgySel, 'Select Barangay');

  try {
    const res = await fetch('https://psgc.gitlab.io/api/regions/');
    let regions = await res.json();
    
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
  } catch(e) {
    console.error('PSGC API Error', e);
  }
}

async function saveSettings(section) {
  const res = await api('/api/settings/update.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
    section, store_name:document.getElementById('set-name')?.value,
    store_tagline:document.getElementById('set-tagline')?.value,
    store_description:'', contact_email:document.getElementById('set-email')?.value,
    contact_phone:document.getElementById('set-phone')?.value
  })});
  if (res?.success) {
    showToast('Settings saved','✓');
    loadSettings();
  } else {
    showToast(res?.message || 'Failed to save settings', '✗');
  }
}

async function savePaymentSettings(ids) {
  const methods = ids.map(id => ({paymentSettingID:id, is_enabled:document.getElementById('pay-'+id)?.checked}));
  const res = await api('/api/settings/update.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({section:'payment', methods})});
  if (res?.success) {
    showToast('Payment settings saved','✓');
    loadSettings();
  } else {
    showToast(res?.message || 'Failed to save payment settings', '✗');
  }
}

async function addAdmin() {
  const name = document.getElementById('na-name')?.value.trim() || '';
  const email = document.getElementById('na-email')?.value.trim() || '';
  const contact = document.getElementById('na-contact')?.value.trim() || '';
  const password = document.getElementById('na-password')?.value || '';
  const confirmPassword = document.getElementById('na-confirm-password')?.value || '';
  const region = document.getElementById('na-region')?.value.trim() || '';
  const province = document.getElementById('na-province')?.value.trim() || '';
  const city = document.getElementById('na-city')?.value.trim() || '';
  const barangay = document.getElementById('na-barangay')?.value.trim() || '';

  if (!name || !email || !password || !confirmPassword || !region || !province || !city) {
    showToast('Please fill in all required fields', '✗');
    return;
  }

  if (password !== confirmPassword) {
    showToast('Passwords do not match', '✗');
    return;
  }

  const res = await api('/api/settings/update.php', {
    method: 'POST', 
    headers: { 'Content-Type': 'application/json' }, 
    body: JSON.stringify({
      section: 'add_admin', 
      name, 
      email, 
      contact_number: contact, 
      password,
      region,
      province,
      city_municipality: city,
      barangay
    })
  });

  if (res?.success) {
    showToast('Admin added successfully', '✓');
    // Clear state tab will load fresh listing
    loadSettings();
  } else {
    showToast(res?.message || 'Failed to add admin', '✗');
  }
}

/* ── HELPER: PAGINATION ── */
function renderAdminPagination(current, total, pageVar, fn) {
  if (total <= 1) return '';
  let html = '';
  for (let i = 1; i <= Math.min(total, 10); i++) {
    html += `<button class="${i===current?'active':''}" onclick="${pageVar}=${i};${fn}()">${i}</button>`;
  }
  return html;
}

/* ── MODALS ── */
function openAdminModal(id) {
  document.getElementById('modal-overlay').style.display = 'block';
  document.getElementById(id).style.display = 'block';
}

let initialProductState = null;

function captureInitialProductState() {
  initialProductState = {
    name: document.getElementById('ap-name')?.value || '',
    desc: document.getElementById('ap-desc')?.value || '',
    cat: document.getElementById('ap-category')?.value || '',
    price: document.getElementById('ap-price')?.value || '',
    sale: document.getElementById('ap-sale')?.value || '0',
    stock: document.getElementById('ap-stock')?.value || '',
    custom: document.getElementById('ap-custom')?.value || 'false',
    variantType: document.getElementById('ap-variant-type')?.value || '',
    variantCount: document.querySelectorAll('.variant-row').length,
    newImages: tempProductImages.length,
    deletedImages: imagesToDelete.length
  };
}

function isProductFormDirty() {
  const productModal = document.getElementById('modal-product');
  if (!productModal || productModal.style.display !== 'block') return false;
  if (!initialProductState) return false;

  const current = {
    name: document.getElementById('ap-name')?.value || '',
    desc: document.getElementById('ap-desc')?.value || '',
    cat: document.getElementById('ap-category')?.value || '',
    price: document.getElementById('ap-price')?.value || '',
    sale: document.getElementById('ap-sale')?.value || '0',
    stock: document.getElementById('ap-stock')?.value || '',
    custom: document.getElementById('ap-custom')?.value || 'false',
    variantType: document.getElementById('ap-variant-type')?.value || '',
    variantCount: document.querySelectorAll('.variant-row').length,
    newImages: tempProductImages.length,
    deletedImages: imagesToDelete.length
  };

  return JSON.stringify(current) !== JSON.stringify(initialProductState);
}

function closeModal(force = false) {
  const confirmModal = document.getElementById('modal-confirm');
  if (confirmModal && confirmModal.style.display === 'block') {
    confirmModal.style.display = 'none';
    const openModals = Array.from(document.querySelectorAll('.site-modal')).filter(m => m.style.display === 'block');
    if (openModals.length === 0) document.getElementById('modal-overlay').style.display = 'none';
    return;
  }

  const productModal = document.getElementById('modal-product');
  const voucherModal = document.getElementById('modal-voucher');
  
  const needsConfirm = !force && (
    (productModal && productModal.style.display === 'block' && isProductFormDirty()) || 
    (voucherModal && voucherModal.style.display === 'block')
  );

  if (needsConfirm) {
    showAdminConfirm(
      "Unsaved Changes", 
      "Wait! You have unsaved changes. Are you sure you want to close this form? Any details entered will be lost.",
      () => {
        document.querySelectorAll('.site-modal').forEach(m => m.style.display = 'none');
        document.getElementById('modal-overlay').style.display = 'none';
      }
    );
    return;
  }
  
  document.querySelectorAll('.site-modal').forEach(m => m.style.display = 'none');
  document.getElementById('modal-overlay').style.display = 'none';
}

function toggleProfileMenu() {
  const p = document.getElementById('profilePanel');
  if (!p) return;
  
  const isOpening = !p.classList.contains('active');
  p.classList.toggle('active');
  
  if (isOpening) {
    const n = document.getElementById('notifPanel');
    if (n) n.classList.remove('active');
  }
}

async function toggleNotifPanel() {
  const panel = document.getElementById('notifPanel');
  if (!panel) return;
  
  const isOpening = !panel.classList.contains('active');
  panel.classList.toggle('active');
  
  if (isOpening) {
    // Close profile panel if open
    const profile = document.getElementById('profilePanel');
    if (profile) profile.classList.remove('active');
    
    const res = await api('/api/notifications/admin.php?status=unread&limit=10');
    if (res?.success && res.data) {
      renderAdminNotifs(res.data.notifications, 'pop-up');
      
      const badge = document.getElementById('notif-count-badge');
      if (badge) {
        badge.innerText = res.data.unread_count;
        badge.style.display = res.data.unread_count > 0 ? 'inline-block' : 'none';
      }

      const dot = document.getElementById('notif-dot');
      if (dot) dot.style.display = 'none';
    }
  }
}

async function updateAdminNotifications() {
  try {
    const res = await api('/api/notifications/admin.php?status=unread&limit=10');
    if (res?.success && res.data) {
      const count = parseInt(res.data.unread_count) || 0;
      
      const dot = document.getElementById('notif-dot');
      if (dot) {
        dot.innerText = count > 99 ? '99+' : count;
        if (count > 0) {
          dot.style.setProperty('display', 'flex', 'important');
        } else {
          dot.style.setProperty('display', 'none', 'important');
        }
      }
      
      const badge = document.getElementById('notif-count-badge');
      if (badge) {
        badge.innerText = count;
        badge.style.display = count > 0 ? 'inline-block' : 'none';
      }

      if (document.getElementById('notifPanel')?.classList.contains('active')) {
          renderAdminNotifs(res.data.notifications, 'pop-up');
      }
    }
  } catch (err) {
    console.error('Failed to update notifications:', err);
  }
}

/* ── NOTIFICATIONS FEED RENDERER ── */
let notifSearchTimeout = null;

function setNotifStatus(status, el) {
  document.getElementById('admin-notif-status').value = status;
  document.querySelectorAll('.notif-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  loadAdminNotificationsFull();
}

function toggleBulkActionBtn() {
  const toggle = document.getElementById('bulk-action-toggle');
  const btn = document.getElementById('mark-all-read-btn');
  if (!toggle || !btn) return;
  
  btn.disabled = !toggle.checked;
  if (toggle.checked) {
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
  } else {
    btn.style.opacity = '0.5';
    btn.style.cursor = 'not-allowed';
  }
}

function renderNotifIcon(n) {
  if (n.images && n.images.length > 0) {
    if (n.images.length === 1) {
      return `<img src="${n.images[0]}" class="notif-img-single" alt="Item">`;
    } else {
      const displayImgs = n.images.slice(0, 4);
      return `
        <div class="notif-img-grid">
          ${displayImgs.map(img => `<img src="${img}" alt="Item">`).join('')}
        </div>
      `;
    }
  }

  // Fallback Icons
  let svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
  if (n.type === 'Order') svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
  else if (n.type === 'Request') svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';
  else if (n.type === 'Inquiry') svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  else if (n.type === 'Review') svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';

  return svg;
}

async function loadAdminNotificationsFull() {
  const status = document.getElementById('admin-notif-status').value;
  const type = document.getElementById('admin-notif-type').value;
  const search = document.getElementById('notif-search').value;
  
  const res = await api(`/api/notifications/admin.php?status=${status}&type=${type}&search=${encodeURIComponent(search)}`);
  if (!res?.success) return showToast('Failed to load notifications', '✗');
  console.log('Admin Notifs Loaded:', res.data.notifications);
  
  const container = document.getElementById('notifications-content');
  if (!container) return;

  const notifs = res.data.notifications;

  if (!notifs.length) {
    container.innerHTML = `
      <div class="nothing-follows" style="padding: 100px 0;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" style="width:60px; height:60px; opacity:0.1; margin-bottom:15px;">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        <p>No notifications match your filters or search.</p>
      </div>`;
    return;
  }

  // Group by Date
  const groups = {};
  notifs.forEach(n => {
    const d = new Date(n.created_at);
    const today = new Date();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    
    let label = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    if (d.toDateString() === today.toDateString()) label = 'Today';
    else if (d.toDateString() === yesterday.toDateString()) label = 'Yesterday';
    
    if (!groups[label]) groups[label] = [];
    groups[label].push(n);
  });

  let html = '<div class="notif-feed">';
  for (const label in groups) {
    html += `<div class="notif-date-header">${label}</div>`;
    groups[label].forEach(n => {
        const timeStr = new Date(n.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

        html += `
          <div class="notif-card ${n.is_read ? 'read' : 'unread'}" 
               onclick="handleNotifClick('${n.notifID}', '${n.type}', '${n.sourceID}', '${n.associated_order_id || ''}')">
            ${!n.is_read ? '<div class="notif-status-dot"></div>' : ''}
            <div class="notif-icon-wrap">${renderNotifIcon(n)}</div>
            <div class="notif-details">
              <div class="notif-header">
                <div class="notif-title">${n.title}</div>
                <div class="notif-time-ago">${timeStr}</div>
              </div>
              <div class="notif-desc">${n.description}</div>
              <div class="notif-meta">
                <span class="notif-type-tag">${n.type}</span>
                <span>ID: ${n.sourceID}</span>
                ${!n.is_read ? `<button class="btn-notif-action" onclick="event.stopPropagation(); markNotifRead('${n.notifID}')">Mark as Read</button>` : ''}
              </div>
            </div>
          </div>
        `;
    });
  }
  html += '</div>';
  container.innerHTML = html;
}

async function handleNotifClick(notifID, type, sourceID, associatedID = '') {
  // 1. Mark as Read
  await api('/api/notifications/admin_read.php', { method: 'POST', body: JSON.stringify({ id: notifID }) });
  updateAdminNotifications();
  
  // 2. Redirect and Open Modal based on type
  if (type === 'Order' || type === 'Request' || type === 'Review') {
    const targetID = (type === 'Order') ? sourceID : (associatedID || sourceID);
    if (!targetID) return;
    
    go('orders');
    // Open the detail modal directly after a small delay to ensure page is ready
    setTimeout(() => {
      if (typeof viewAdminOrder === 'function') viewAdminOrder(targetID);
    }, 300);
  } else if (type === 'Inquiry') {
    go('inquiries');
    setTimeout(() => {
      if (typeof respondInquiry === 'function') respondInquiry(sourceID, 'Customer');
    }, 300);
  }
}

function resetNotifFilters() {
  document.getElementById('admin-notif-status').value = '';
  document.getElementById('admin-notif-type').value = '';
  loadAdminNotificationsFull();
}

function renderAdminNotifs(notifs, view = 'pop-up') {
  const container = document.getElementById('notif-items-container');
  if (!container) return;
  
  const footer = `<div style="padding:10px; text-align:center; border-top:1px solid var(--border); background:rgba(232, 223, 196, 0.2);"><a href="#" onclick="go('notifications');toggleNotifPanel();return false;" style="font-size:11px; color:var(--olive); font-weight:700; text-decoration:none;">View All Notifications →</a></div>`;

  if (!notifs || !notifs.length) {
    container.innerHTML = '<div class="nothing-follows">No new notifications</div>' + footer;
    return;
  }

  container.innerHTML = notifs.map(n => {
    let color = 'var(--olive)';
    if (n.type === 'Order') { color = '#4a8250'; }
    if (n.type === 'Request') { color = 'var(--accent)'; }
    if (n.type === 'Inquiry') { color = '#5a7a8a'; }
    if (n.type === 'Review') { color = 'var(--gold)'; }

    return `
      <div class="admin-notif-item ${n.is_read ? '' : 'unread'}" style="border-left: 3px solid ${color};" 
           onclick="handleNotifClick('${n.notifID}', '${n.type}', '${n.sourceID}', '${n.associated_order_id || ''}')">
        <div style="display:flex; gap:12px; align-items:flex-start;">
          <div class="notif-icon-wrap-sm">${renderNotifIcon(n)}</div>
          <div style="flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:2px;">
              <div style="font-size:10px; font-weight:700; color:${color}; text-transform:uppercase;">${n.type}</div>
              ${!n.is_read ? '<div class="notif-dot-mini"></div>' : ''}
            </div>
            <div style="font-size:12px; font-weight:600; color:var(--text-dark); line-height:1.3;">${n.title}</div>
            <div style="font-size:11px; color:var(--text-mid); margin-top:3px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${n.description}</div>
            <div style="font-size:9px; color:var(--text-light); margin-top:8px; display:flex; justify-content:space-between;">
              <span>Ref: ${n.sourceID}</span>
              <span>${new Date(n.created_at).toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('') + footer;
}

async function markNotifRead(id, isFullPage = false) {
  await api('/api/notifications/admin_read.php', { method: 'POST', body: JSON.stringify({ id }) });
  updateAdminNotifications();
  if (isFullPage) loadAdminNotificationsFull();
}

/* ── TOAST ── */
function showToast(msg, icon) {
  const t = document.getElementById('toast');
  t.textContent = (icon ? icon + ' ' : '') + msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

/* ── ADMIN DIALOGS (Noticeable & No Localhost) ── */
function showAdminAlert(title, message) {
  const modal = document.getElementById('modal-confirm');
  const titleEl = document.getElementById('modal-title');
  const msgEl = document.getElementById('modal-msg');
  const yesBtn = document.getElementById('modal-yes-btn');
  const noBtn = modal.querySelector('.btn-outline');

  if (!modal || !yesBtn) return alert(message);

  titleEl.innerText = title;
  msgEl.innerHTML = message;
  yesBtn.innerText = "OK";
  if (noBtn) noBtn.style.display = 'none'; 
  
  yesBtn.onclick = () => {
    document.getElementById('modal-confirm').style.display = 'none';
    const openModals = Array.from(document.querySelectorAll('.site-modal')).filter(m => m.style.display === 'block');
    if (openModals.length === 0) document.getElementById('modal-overlay').style.display = 'none';
  };
  
  openAdminModal('modal-confirm');
}

function showAdminConfirm(title, message, onYes, yesText = "Yes", noText = "No") {
  const modal = document.getElementById('modal-confirm');
  const titleEl = document.getElementById('modal-title');
  const msgEl = document.getElementById('modal-msg');
  const yesBtn = document.getElementById('modal-yes-btn');
  const noBtn = modal.querySelector('.btn-outline');

  if (!modal || !yesBtn) return confirm(message) ? onYes() : null;

  titleEl.innerText = title;
  msgEl.innerHTML = message;
  yesBtn.innerText = yesText;
  if (noBtn) {
    noBtn.style.display = '';
    noBtn.innerText = noText;
    noBtn.onclick = () => {
      document.getElementById('modal-confirm').style.display = 'none';
      const openModals = Array.from(document.querySelectorAll('.site-modal')).filter(m => m.style.display === 'block');
      if (openModals.length === 0) document.getElementById('modal-overlay').style.display = 'none';
    };
  }
  
  yesBtn.onclick = async () => {
    document.getElementById('modal-confirm').style.display = 'none';
    await onYes();
    const openModals = Array.from(document.querySelectorAll('.site-modal')).filter(m => m.style.display === 'block');
    if (openModals.length === 0) document.getElementById('modal-overlay').style.display = 'none';
  };
  
  openAdminModal('modal-confirm');
}

/* ── LOGOUT ── */
async function adminLogout() {
  const modal = document.getElementById('modal-confirm');
  const msgEl = document.getElementById('modal-msg');
  const titleEl = document.getElementById('modal-title');
  const yesBtn = document.getElementById('modal-yes-btn');
  
  if (!modal || !yesBtn) {
    await api('/api/auth/logout.php');
    location.href = window.ADMIN.baseUrl + '/';
    return;
  }

  titleEl.innerText = "Confirm Logout";
  msgEl.innerText = "Are you sure you want to log out from the admin panel?";
  
  yesBtn.onclick = async () => {
    await api('/api/auth/logout.php');
    location.href = window.ADMIN.baseUrl + '/';
  };
  
  openAdminModal('modal-confirm');
}

async function showEditProductForm(id) {
  tempProductImages = []; 
  imagesToDelete = []; // Reset state for new edit
  const res = await api(`/api/products/detail.php?id=${id}`);
  if (!res?.success) return;
  const p = res.data;
  const body = document.getElementById('product-modal-body');
  document.getElementById('product-modal-title').textContent = 'Edit Product';
  body.innerHTML = `
    <form id="edit-product-form" onsubmit="updateProduct(event, '${id}')" enctype="multipart/form-data">
      <div class="form-group"><label>Name</label><input type="text" id="ap-name" value="${p.name}" required></div>
      <div class="form-row">
        <div class="form-group"><label>Category</label><select id="ap-category">
          <option value="CAT-0001" ${p.categoryID=='CAT-0001'?'selected':''}>Clothes</option>
          <option value="CAT-0002" ${p.categoryID=='CAT-0002'?'selected':''}>Bags</option>
          <option value="CAT-0003" ${p.categoryID=='CAT-0003'?'selected':''}>Hats</option>
          <option value="CAT-0004" ${p.categoryID=='CAT-0004'?'selected':''}>Mugs</option>
          <option value="CAT-0005" ${p.categoryID=='CAT-0005'?'selected':''}>Keychains</option>
        </select></div>
        <div class="form-group"><label>Price (₱)</label><input type="number" id="ap-price" value="${p.price}" step="0.01" required></div>
        <div class="form-group"><label>Sale (%)</label><input type="number" id="ap-sale" value="${p.discount_percentage||0}" min="0" max="100"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Stock</label><input type="number" id="ap-stock" value="${p.stock}" required></div>
        <div class="form-group"><label>Customizable</label><select id="ap-custom" onchange="updateCustomizationVisibility()">
          <option value="false" ${!p.is_customizable?'selected':''}>No</option>
          <option value="true" ${p.is_customizable?'selected':''}>Yes</option>
        </select></div>
      </div>
      <div class="form-group"><label>Manufactured Date</label><input type="date" id="ap-mfg-date" value="${p.manufactured_date ? p.manufactured_date.split(' ')[0] : ''}" required></div>
      
      <!-- VARIANT MANAGER (Edit mode handles existing variants via updateCustomizationVisibility) -->
      <div style="background:var(--white); border:1px solid var(--border); padding:16px; margin-bottom:20px;">
        <h4 style="font-family:'Georgia',serif; color:var(--dark-olive); font-size:14px; margin-bottom:12px; letter-spacing:1px; text-transform:uppercase;">
          Variant Manager <span id="variant-asterisk" style="color:red; ${p.is_customizable?'display:inline':'display:none'}">*</span>
        </h4>
        <div style="display:flex; gap:12px; align-items:flex-end;">
          <div class="form-group" style="flex:1; margin-bottom:0;">
            <label>Variant Type</label>
            <select id="ap-variant-type" class="filter-select" style="width:100%;" onchange="syncOverallStock()">
              <option value="">No Variants</option>
              <option value="size" ${p.variants?.length && p.variants[0].variant_type==='size'?'selected':''}>Size</option>
              <option value="color" ${p.variants?.length && p.variants[0].variant_type==='color'?'selected':''}>Color</option>
              <option value="material" ${p.variants?.length && p.variants[0].variant_type==='material'?'selected':''}>Material</option>
              <option value="style" ${p.variants?.length && p.variants[0].variant_type==='style'?'selected':''}>Style</option>
            </select>
          </div>
          <button type="button" class="btn-outline" style="height:35px; padding:0 15px;" onclick="handleAddVariantClick()">+ Add Option</button>
        </div>
        <div id="variant-rows-container" style="margin-top:16px;">
          ${p.variants?.map(v => renderVariantRowHtml(v.variant_type, v)).join('') || ''}
        </div>
      </div>
      <div class="form-group"><label>Description</label><textarea id="ap-desc" rows="3" style="width:100%;border:1px solid var(--border);padding:9px;font-size:13px;font-family:'Segoe UI',Arial,sans-serif;resize:vertical;">${p.description||''}</textarea></div>
      
      <div class="form-group">
        <label>Current Images (Total: <span id="current-img-count">${p.images?.length || 0}</span>)</label>
        <div id="existing-images-container" style="display:flex; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
          ${(p.images||[]).map(img => `
            <div id="img-item-${img.imageID}" style="width:80px; height:80px; border:1px solid var(--border); background:url(${BASE}/${img.image_path}) center/cover; position:relative;">
              <button type="button" onclick="markImageForDeletion('${img.imageID}')" style="position:absolute; top:-8px; right:-8px; width:20px; height:20px; border-radius:50%; background:var(--accent); color:white; border:none; cursor:pointer; font-size:12px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 4px rgba(0,0,0,0.2);" title="Delete this image">×</button>
            </div>
          `).join('')}
        </div>
        <label>Add More Images</label>
        <div id="ap-image-preview-container" style="display:flex; gap:10px; margin-bottom:12px; flex-wrap:wrap;"></div>
        <div style="position:relative;">
          <input type="file" id="ap-images-input" multiple accept="image/*" style="display:none;" onchange="handleProductImageAdd(this)">
          <button type="button" class="btn-outline" style="width:100%; border-style:dashed; padding:15px;" onclick="document.getElementById('ap-images-input').click()">+ Click to Add New Images</button>
        </div>
        <p style="font-size:11px; color:var(--text-light); margin-top:8px; font-style:italic;">Maintain a total of 3-4 images for optimal product display.</p>
      </div>
      <button type="submit" class="btn-primary" style="width:100%;">Update Product</button>
    </form>`;
  openAdminModal('modal-product');
  syncOverallStock();
  captureInitialProductState();
}

async function updateProduct(e, id) {
  e.preventDefault();
  const fd = new FormData();
  fd.append('productID', id);
  fd.append('name', document.getElementById('ap-name').value);
  fd.append('categoryID', document.getElementById('ap-category').value);
  fd.append('price', document.getElementById('ap-price').value);
  fd.append('discount_percentage', document.getElementById('ap-sale').value || 0);
  fd.append('stock', document.getElementById('ap-stock').value);
  fd.append('description', document.getElementById('ap-desc').value);
  const isCustom = document.getElementById('ap-custom').value === 'true';
  fd.append('is_customizable', isCustom);
  fd.append('manufactured_date', document.getElementById('ap-mfg-date').value);
  
  // Use tempProductImages if any were added
  if (tempProductImages.length > 0) {
    tempProductImages.forEach(file => fd.append('images[]', file));
  }
  
  if (imagesToDelete.length > 0) {
    fd.append('delete_images', JSON.stringify(imagesToDelete));
  }

  // Collect Variants
  const type = document.getElementById('ap-variant-type').value;
  const variants = [];
  if (type) {
    document.querySelectorAll('.variant-row').forEach(row => {
      const select = row.querySelector('.v-spec-select');
      const customInput = row.querySelector('.v-spec-custom');
      const stockInput = row.querySelector('.v-stock');
      const rowId = row.id;
      const vID = row.dataset.variantId || '';
      const label = select.value === 'CUSTOM' ? customInput.value : select.value;
      if (label) {
        variants.push({
          variantID: vID,
          variant_type: type,
          variant_label: label,
          stock: stockInput.value || 0,
          custom_fonts: getSelectedOpts('fonts', rowId),
          custom_colors: getSelectedOpts('colors', rowId)
        });
      }
    });
  }
  
  if (variants.length > 0) {
    fd.append('variants', JSON.stringify(variants));
  } else if (isCustom) {
    showAdminAlert("Variant Required", "Customizable products <b>must</b> have at least one variant.");
    return;
  }

  const res = await api('/api/products/update.php', {method:'POST', body:fd});
  if (res?.success) { closeModal(true); showToast('Product updated!','✓'); loadAdminProducts(); }
  else showToast(res?.message||'Failed','✗');
}

/* ── REVIEWS ── */
async function loadReviews() {
  const container = document.getElementById('reviews-content');
  if (!container) return;

  const res = await api('/api/reviews/list.php');
  if (!res?.success) {
    container.innerHTML = `<div class="nothing-follows" style="color:var(--accent);">
      ${res?.message || 'Failed to sync with review database'}
    </div>`;
    return;
  }

  if (res.data.length === 0) {
    container.innerHTML = '<div class="nothing-follows">No reviews yet.</div>';
    return;
  }

  container.innerHTML = `
    <div style="background:var(--white);border:1px solid var(--border);padding:16px 20px;">
      <h3 style="margin-bottom:15px; font-family:'Georgia', serif; color:var(--dark-olive);">Product Reviews (v2)</h3>
      <table class="admin-table"><thead><tr><th>Date</th><th>Customer</th><th>Product</th><th>Rating</th><th>Comment</th><th>Reward Status</th><th>Actions</th></tr></thead>
      <tbody>${res.data.map(r => `
        <tr>
          <td>${r.date}</td>
          <td>${r.customer_name}</td>
          <td>${r.product_name||'Order #'+r.orderID}</td>
          <td><span style="color:var(--gold);">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span></td>
          <td style="max-width:250px;overflow:hidden;text-overflow:ellipsis;" title="${r.description||'' }">${r.description||'—'}</td>
          <td style="text-align:center;">
             ${Number(r.is_rewarded) > 0 ? `
               <span class="status-badge status-delivered" style="background:#4a8250; color:white;">Rewarded</span>
             ` : (r.requestID ? `
               <span class="status-badge status-pending">Requested</span>
             ` : '<span style="color:var(--text-mid); font-size:11px;">—</span>')}
          </td>
          <td>
            <div style="display:flex; gap:5px;">
              <button class="action-btn-sm" style="color:var(--accent);" onclick="deleteReview('${r.reviewID}')">Delete</button>
              ${Number(r.is_rewarded) === 0 ? `
                <button class="action-btn-sm primary" style="background:var(--olive); color:white;" onclick="grantReviewVoucherPortal({requestID:'${r.requestID||''}', reviewID:'${r.reviewID}'})">Grant Voucher</button>
              ` : ''}
            </div>
          </td>
        </tr>`).join('')}</tbody></table>
    </div>`;
}

async function grantReviewVoucherPortal(ids) {
    const vouchersRes = await api('/api/vouchers/list.php');
    if (!vouchersRes?.success || !vouchersRes.data.length) {
        return showToast('No vouchers available. Create one first.', '⚠');
    }

    let options = vouchersRes.data.map(v => `<option value="${v.voucherID}">${v.code} (${v.name})</option>`).join('');
    
    const body = `
      <div class="form-group"><label>Select Voucher to Grant</label><select id="grant-voucher-id" class="filter-select" style="width:100%">${options}</select></div>
      <p style="font-size:11px; color:var(--text-mid); margin-top:10px;">The customer will be notified and receive this voucher in their wallet.</p>
      <button class="btn-primary" style="width:100%; margin-top:15px;" id="confirm-grant-btn">Confirm Grant</button>
    `;

    document.getElementById('voucher-modal-body').innerHTML = body;
    document.querySelector('#modal-voucher h3').textContent = 'Grant Review Reward';
    openAdminModal('modal-voucher');

    document.getElementById('confirm-grant-btn').onclick = async () => {
        const voucherID = document.getElementById('grant-voucher-id').value;
        const res = await api('/api/vouchers/grant_review_voucher.php', {
            method: 'POST',
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify({ ...ids, voucherID })
        });
        if (res?.success) {
            closeModal(true);
            showToast('Voucher granted!', '✓');
            loadReviews();
        } else {
            showToast(res?.message || 'Failed to grant voucher', '✗');
        }
    };
}

async function deleteReview(id) {
  if (!confirm('Delete this review?')) return;
  const res = await api('/api/reviews/delete.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({reviewID:id})});
  if (res?.success) { showToast('Review deleted','✓'); loadReviews(); }
  else showToast(res?.message||'Failed','✗');
}

function getSelectedOpts(category, prefix) {
  const checks = document.querySelectorAll(`.opt-check[data-cat="${category}"][data-prefix="${prefix}"]:checked`);
  return Array.from(checks).map(c => c.value).join(', ');
}

/* ── ADMIN PROFILE PAGE ── */
window.adminProfileEditMode = false;
window.activeAdminProfileData = null;

async function loadAdminProfile(forceFetch = true) {
  if (forceFetch || !window.activeAdminProfileData) {
    const res = await api('/api/admin/profile_get.php');
    if (!res?.success) {
      showToast('Failed to load profile', '✗');
      return;
    }
    window.activeAdminProfileData = res.data;
  }
  
  const ad = window.activeAdminProfileData;
  const createdDate = ad.created_date ? new Date(ad.created_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A';
  
  const formattedAddress = [ad.region, ad.province, ad.city_municipality, ad.barangay]
    .filter(Boolean)
    .join(', ') || 'Not Configured';

  // Synchronize Top Header Avatar bubble dynamically
  const headerAvatar = document.getElementById('header-profile-avatar-container');
  if (headerAvatar) {
    if (ad.photo_base64) {
      headerAvatar.innerHTML = `<img src="${ad.photo_base64}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
    } else {
      headerAvatar.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:18px;height:18px;color:var(--olive);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    }
  }

  // Synchronize Main Header Trigger Avatar bubble dynamically
  const triggerAvatar = document.getElementById('header-profile-trigger-avatar');
  if (triggerAvatar) {
    if (ad.photo_base64) {
      triggerAvatar.innerHTML = `<img src="${ad.photo_base64}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
    } else {
      triggerAvatar.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px;color:#a8934a;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    }
  }

  if (!window.adminProfileEditMode) {
    // ── READ-ONLY STATE ──
    document.getElementById('profile-content').innerHTML = `
      <div style="max-width:800px; margin: 0 auto; background:var(--white); border:1px solid var(--border); border-radius:8px; overflow:hidden; box-shadow:0 4px 20px rgba(90,79,47,0.05);">
        <!-- Header Banner -->
        <div style="background: linear-gradient(135deg, var(--dark-olive) 0%, var(--olive) 100%); padding: 40px; color: var(--cream); display:flex; align-items:center; gap:24px; position:relative;">
          <div style="width:80px; height:80px; border-radius:50%; display:flex; align-items:center; justify-content:center; border:2px solid rgba(255,255,255,0.3); font-size:32px; font-weight:bold; font-family:'Georgia',serif; flex-shrink:0; overflow:hidden; background:rgba(255,255,255,0.15);">
            ${ad.photo_base64 ? `<img src="${ad.photo_base64}" style="width:100%; height:100%; object-fit:cover;">` : (ad.name || 'A')[0].toUpperCase()}
          </div>
          <div>
            <h2 style="font-family:'Georgia',serif; font-size:24px; margin:0 0 6px; font-weight:700; letter-spacing:0.5px; color:var(--cream);">${ad.name}</h2>
            <div style="font-size:13px; opacity:0.9; text-transform:uppercase; letter-spacing:1px; font-weight:600; display:flex; align-items:center; gap:6px;">
              <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#4a8250;"></span>
              ${ad.role} &middot; Active
            </div>
          </div>
          <button onclick="toggleProfileEdit(true)" class="btn-primary" style="position:absolute; right:40px; top:50%; transform:translateY(-50%); padding:10px 20px; font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; background:rgba(255,255,255,0.2); border:1px solid rgba(255,255,255,0.4); color:var(--cream); cursor:pointer; transition:all 0.2s; display:flex; align-items:center; gap:6px;" onmouseover="this.style.background='var(--cream)'; this.style.color='var(--dark-olive)';" onmouseout="this.style.background='rgba(255,255,255,0.2)'; this.style.color='var(--cream)';">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px; height:14px; display:inline-block;"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            Edit Profile
          </button>
        </div>

        <!-- Read Only Content -->
        <div style="padding:40px;">
          <h3 style="font-family:'Georgia',serif; font-size:18px; color:var(--dark-olive); margin-bottom:24px; padding-bottom:12px; border-bottom:1px solid var(--border);">Profile Details & Account Settings</h3>
          
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-bottom:30px;">
            <div>
              <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; letter-spacing:1px; display:block; margin-bottom:4px;">Full Name</label>
              <div style="font-size:14.5px; color:var(--text-dark); font-weight:600;">${ad.name || 'N/A'}</div>
            </div>
            <div>
              <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; letter-spacing:1px; display:block; margin-bottom:4px;">Email Address</label>
              <div style="font-size:14.5px; color:var(--text-dark); font-weight:600;">${ad.email || 'N/A'}</div>
            </div>
            <div>
              <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; letter-spacing:1px; display:block; margin-bottom:4px;">Contact Number</label>
              <div style="font-size:14.5px; color:var(--text-dark); font-weight:600;">${ad.contact_number || 'N/A'}</div>
            </div>
            <div>
              <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; letter-spacing:1px; display:block; margin-bottom:4px;">Access Level Role</label>
              <div style="font-size:14.5px; color:var(--text-dark); font-weight:600;">${ad.role}</div>
            </div>
            <div style="grid-column: span 2;">
              <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; letter-spacing:1px; display:block; margin-bottom:4px;">Registered Address</label>
              <div style="font-size:14.5px; color:var(--text-dark); font-weight:600;">${formattedAddress}</div>
            </div>
            <div style="grid-column: span 2; padding:16px; background:#faf9f5; border:1px solid var(--border); border-radius:6px; box-sizing:border-box; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <label style="font-weight:700; color:var(--dark-olive); font-size:11.5px; text-transform:uppercase; letter-spacing:1px; display:block; margin-bottom:4px;">Security Account Password</label>
                <div style="font-size:13px; color:var(--text-mid);">•••••••••••• (Encrypted)</div>
              </div>
              <button onclick="toggleProfileEdit(true)" class="btn-outline" style="padding:6px 14px; font-size:11px;">Change Password</button>
            </div>
          </div>

          <div style="border-top:1px solid var(--border); padding-top:20px; font-size:11.5px; color:var(--text-light);">
            Account Created: <strong>${createdDate}</strong>
          </div>
        </div>
      </div>
    `;
  } else {
    // ── EDIT STATE ──
    document.getElementById('profile-content').innerHTML = `
      <div style="max-width:800px; margin: 0 auto; background:var(--white); border:1px solid var(--border); border-radius:8px; overflow:hidden; box-shadow:0 4px 20px rgba(90,79,47,0.05);">
        <!-- Header Banner -->
        <div style="background: linear-gradient(135deg, var(--dark-olive) 0%, var(--olive) 100%); padding: 40px; color: var(--cream); display:flex; align-items:center; gap:24px;">
          <!-- Clickable Avatar with Camera Icon Overlay -->
          <div style="position:relative; width:80px; height:80px; border-radius:50%; border:2px solid rgba(255,255,255,0.3); flex-shrink:0; overflow:hidden; background:rgba(255,255,255,0.15); cursor:pointer;" onclick="document.getElementById('prof-photo-input').click();" title="Click to upload profile photo">
            <div id="prof-image-preview" style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; font-size:32px; font-weight:bold; font-family:'Georgia',serif;">
               ${ad.photo_base64 ? `<img src="${ad.photo_base64}" style="width:100%; height:100%; object-fit:cover;">` : (ad.name || 'A')[0].toUpperCase()}
            </div>
            <div style="position:absolute; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; opacity:0; transition:opacity 0.2s;" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0'">
               <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:20px; height:20px;"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
            </div>
          </div>
          <input type="file" id="prof-photo-input" accept="image/*" style="display:none;" onchange="previewProfilePhoto(this)">
          <div>
            <h2 style="font-family:'Georgia',serif; font-size:24px; margin:0 0 6px; font-weight:700; letter-spacing:0.5px; color:var(--cream);">Editing Profile</h2>
            <div style="font-size:13px; opacity:0.9; text-transform:uppercase; letter-spacing:1px; font-weight:600; display:flex; align-items:center; gap:6px;">
              <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#e6a15c;"></span>
              Unsaved changes pending
            </div>
          </div>
        </div>

        <!-- Edit Form -->
        <div style="padding:40px;">
          <h3 style="font-family:'Georgia',serif; font-size:18px; color:var(--dark-olive); margin-bottom:24px; padding-bottom:12px; border-bottom:1px solid var(--border);">Edit Profile Details</h3>
          
          <form id="admin-profile-form" onsubmit="saveAdminProfile(event)" style="display:grid; grid-template-columns:1fr 1fr; gap:20px 24px;">
            <div class="form-group">
              <label style="font-weight:600; color:var(--text-mid); font-size:12px; text-transform:uppercase; letter-spacing:1px; margin-bottom:8px; display:block;">Full Name</label>
              <input type="text" id="prof-name" value="${ad.name || ''}" required style="width:100%; padding:10px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.5px; box-sizing:border-box;">
            </div>
            
            <div class="form-group">
              <label style="font-weight:600; color:var(--text-mid); font-size:12px; text-transform:uppercase; letter-spacing:1px; margin-bottom:8px; display:block;">Email Address</label>
              <input type="email" id="prof-email" value="${ad.email || ''}" required style="width:100%; padding:10px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.5px; box-sizing:border-box;">
            </div>

            <div class="form-group">
              <label style="font-weight:600; color:var(--text-mid); font-size:12px; text-transform:uppercase; letter-spacing:1px; margin-bottom:8px; display:block;">Contact Number</label>
              <input type="text" id="prof-contact" value="${ad.contact_number || ''}" style="width:100%; padding:10px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.5px; box-sizing:border-box;">
            </div>

            <div class="form-group">
              <label style="font-weight:600; color:var(--text-mid); font-size:12px; text-transform:uppercase; letter-spacing:1px; margin-bottom:8px; display:block;">Access Role</label>
              <input type="text" value="${ad.role}" disabled style="width:100%; padding:10px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.5px; background:#f5f5f5; color:#777; cursor:not-allowed; box-sizing:border-box;">
            </div>

            <!-- Address Cascades -->
            <div style="grid-column: span 2; display:grid; grid-template-columns:1fr 1fr; gap:16px 20px; padding:20px; border:1px solid var(--border); border-radius:6px; box-sizing:border-box; background:#faf9f5;">
              <h4 style="grid-column: span 2; font-family:'Georgia',serif; font-size:14px; color:var(--dark-olive); margin:0 0 4px 0; font-weight:700;">Address Details</h4>
              
              <div class="form-group">
                <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Region</label>
                <select id="prof-region" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.0px; background:#fff; cursor:pointer; box-sizing:border-box;">
                  <option value="">Select Region</option>
                </select>
              </div>
              
              <div class="form-group">
                <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Province</label>
                <select id="prof-province" disabled style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.0px; background:#fff; cursor:pointer; box-sizing:border-box;">
                  <option value="">Select Province</option>
                </select>
              </div>
              
              <div class="form-group">
                <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">City / Municipality</label>
                <select id="prof-city" disabled style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.0px; background:#fff; cursor:pointer; box-sizing:border-box;">
                  <option value="">Select City/Municipality</option>
                </select>
              </div>
              
              <div class="form-group">
                <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Barangay</label>
                <select id="prof-barangay" disabled style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13.0px; background:#fff; cursor:pointer; box-sizing:border-box;">
                  <option value="">Select Barangay</option>
                </select>
              </div>
            </div>

            <!-- Password Change Section -->
            <div style="grid-column: span 2; padding:20px; background:#fff; border:1px dashed var(--border); border-radius:6px; box-sizing:border-box;">
              <h4 style="font-family:'Georgia',serif; font-size:14px; color:var(--dark-olive); margin:0 0 4px 0; font-weight:700;">Change Security Password (Optional)</h4>
              <p style="font-size:11.5px; color:var(--text-light); margin:0 0 16px 0;">To change your password, enter the new password and confirm it below.</p>
              
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">New Password</label>
                  <div style="position:relative;">
                    <input type="password" id="prof-password" placeholder="Enter new password" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; padding-right:40px; box-sizing:border-box;">
                    <svg class="eye-blink" onclick="const input=document.getElementById('prof-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:16px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
                  </div>
                </div>
                
                <div class="form-group">
                  <label style="font-weight:700; color:var(--text-mid); font-size:11px; text-transform:uppercase; margin-bottom:6px; display:block;">Confirm New Password</label>
                  <div style="position:relative;">
                    <input type="password" id="prof-confirm-password" placeholder="Confirm new password" style="width:100%; padding:9px 12px; border:1px solid var(--border); border-radius:4px; font-size:13px; padding-right:40px; box-sizing:border-box;">
                    <svg class="eye-blink" onclick="const input=document.getElementById('prof-confirm-password'); const path=this.querySelector('path'); if(input.type==='password'){ input.type='text'; path.setAttribute('d','M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'); }else{ input.type='password'; path.setAttribute('d','M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22'); }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); width:16px; cursor:pointer; color:#777;"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/><circle cx="12" cy="12" r="3"/></svg>
                  </div>
                </div>
              </div>
            </div>

            <div style="grid-column: span 2; display:flex; justify-content:space-between; align-items:center; margin-top:20px; border-top:1px solid var(--border); padding-top:24px;">
              <button type="button" onclick="toggleProfileEdit(false)" class="btn-outline" style="padding:12px 32px; font-weight:600; text-transform:uppercase; letter-spacing:1px; font-size:12px;">Cancel</button>
              <button type="submit" class="btn-primary" style="padding:12px 32px; font-weight:600; text-transform:uppercase; letter-spacing:1px; font-size:12px;">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;

    // Populate address cascades with defaults
    initializeProfileAddressCascades({
      region: ad.region,
      province: ad.province,
      city: ad.city_municipality,
      barangay: ad.barangay
    });
  }
}

function previewProfilePhoto(input) {
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      document.getElementById('prof-image-preview').innerHTML = `<img src="${e.target.result}" style="width:100%; height:100%; object-fit:cover;">`;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function toggleProfileEdit(editState) {
  window.adminProfileEditMode = editState;
  loadAdminProfile(false);
}

async function saveAdminProfile(e) {
  e.preventDefault();
  const name = document.getElementById('prof-name').value.trim();
  const email = document.getElementById('prof-email').value.trim();
  const contact_number = document.getElementById('prof-contact').value.trim();
  const password = document.getElementById('prof-password').value;
  const confirmPassword = document.getElementById('prof-confirm-password').value;

  const region = document.getElementById('prof-region')?.value.trim() || '';
  const province = document.getElementById('prof-province')?.value.trim() || '';
  const city_municipality = document.getElementById('prof-city')?.value.trim() || '';
  const barangay = document.getElementById('prof-barangay')?.value.trim() || '';

  if (!name || !email) {
    showToast('Name and email are required fields', '✗');
    return;
  }

  // Require confirm password checks if password update is entered!
  if (password) {
    if (password !== confirmPassword) {
      showToast('Passwords do not match', '✗');
      return;
    }
  }

  // Trigger custom confirmation dialog step before saving!
  showAdminConfirm(
    "Confirm Profile Changes",
    "Are you sure you want to save these changes to your administrator profile?",
    async () => {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('email', email);
      fd.append('contact_number', contact_number);
      fd.append('password', password);
      fd.append('region', region);
      fd.append('province', province);
      fd.append('city_municipality', city_municipality);
      fd.append('barangay', barangay);

      const photoFile = document.getElementById('prof-photo-input')?.files[0];
      if (photoFile) {
        fd.append('photo', photoFile);
      }

      const res = await api('/api/admin/profile_update.php', {
        method: 'POST',
        body: fd
      });

      if (res?.success) {
        showToast('Profile changes saved successfully', '✓');
        window.adminProfileEditMode = false;
        
        if (window.ADMIN) {
          window.ADMIN.name = name;
        }
        const nameEl = document.querySelector('#profilePanel div[style*="font-weight:600"]');
        if (nameEl) {
          nameEl.textContent = name;
        }
        loadAdminProfile(true);
      } else {
        showToast(res?.message || 'Failed to update profile', '✗');
      }
    }
  );
}

async function initializeProfileAddressCascades(defaults = {}) {
  const regSel = document.getElementById('prof-region');
  const provSel = document.getElementById('prof-province');
  const citySel = document.getElementById('prof-city');
  const brgySel = document.getElementById('prof-barangay');
  
  if (!regSel || !provSel || !citySel || !brgySel) return;

  const resetSel = (sel, text) => { sel.innerHTML = `<option value="">${text}</option>`; sel.disabled = true; };
  const addOpt = (sel, val, text, code) => { 
    const opt = document.createElement('option');
    opt.value = val; opt.textContent = text; opt.dataset.code = code;
    sel.appendChild(opt); 
  };
  const setSelVal = (sel, val) => {
    if (!val) return false;
    for(let i=0; i<sel.options.length; i++) {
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

async function fetchAdminHeaderProfile() {
  try {
    const res = await api('/api/admin/profile_get.php');
    if (res?.success) {
      window.activeAdminProfileData = res.data;
      const ad = res.data;
      
      // Synchronize Top Header Avatar bubble dynamically
      const headerAvatar = document.getElementById('header-profile-avatar-container');
      if (headerAvatar) {
        if (ad.photo_base64) {
          headerAvatar.innerHTML = `<img src="${ad.photo_base64}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
        } else {
          headerAvatar.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:18px;height:18px;color:var(--olive);"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
        }
      }

      // Synchronize Main Header Trigger Avatar bubble dynamically
      const triggerAvatar = document.getElementById('header-profile-trigger-avatar');
      if (triggerAvatar) {
        if (ad.photo_base64) {
          triggerAvatar.innerHTML = `<img src="${ad.photo_base64}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
        } else {
          triggerAvatar.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px;color:#a8934a;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
        }
      }
    }
  } catch(e) {
    console.error('Failed to fetch header profile image', e);
  }
}

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', async () => {
  await fetchAdminHeaderProfile();
  await loadCustomPresets();
  
  const initialPage = location.hash.replace('#', '') || 'dashboard';
  go(initialPage);
  
  startHeartbeat();

  // Close panels when clicking outside
  document.addEventListener('click', (e) => {
    const notifWrap = document.getElementById('notifWrap');
    const notifPanel = document.getElementById('notifPanel');
    if (notifWrap && notifPanel && !notifWrap.contains(e.target)) {
      notifPanel.classList.remove('active');
    }
    
    const profileWrap = document.getElementById('profileWrap');
    const profilePanel = document.getElementById('profilePanel');
    if (profileWrap && profilePanel && !profileWrap.contains(e.target)) {
      profilePanel.classList.remove('active');
    }
  });
});

window.addEventListener('hashchange', () => {
  const page = location.hash.replace('#', '') || 'dashboard';
  if (page !== currentAdminPage) go(page);
});
