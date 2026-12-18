import { MENU_ITEMS, MENU_BY_ID, calculateCartPricing } from './menu.js';

const STORAGE_KEYS = {
  STAFF: 'popcafe_staff_v1',
  BILLS: 'popcafe_bills_v1',
  SYNC_CFG: 'popcafe_firebase_cfg_v1',
  STALL_ID: 'popcafe_stall_id_v1',
};

const state = {
  staff: localStorage.getItem(STORAGE_KEYS.STAFF) || 'Shivam',
  activeTab: 'pos',
  activeCategory: 'All',
  cart: {}, // { itemId: qty }
  payMode: 'cash', // 'cash' | 'online' | 'split'
  bills: loadLocalBills(),
  stallId: localStorage.getItem(STORAGE_KEYS.STALL_ID) || 'pop-cafe-stall',
  firebaseConfig: loadLocalSyncConfig(),
  db: null,
  unsubscribeBills: null,
};

// --- DOM Elements ---
const staffBtns = document.querySelectorAll('.staff-btn');
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');
const catBtns = document.querySelectorAll('.cat-btn');
const menuGrid = document.getElementById('menuGrid');
const offersGuide = document.getElementById('offersGuide');
const stickyCartBar = document.getElementById('stickyCartBar');
const stickyItemCount = document.getElementById('stickyItemCount');
const stickyDiscountBadge = document.getElementById('stickyDiscountBadge');
const stickyTotal = document.getElementById('stickyTotal');
const billsCountBadge = document.getElementById('billsCountBadge');

const checkoutModal = document.getElementById('checkoutModal');
const modalCartItems = document.getElementById('modalCartItems');
const modalCombosBox = document.getElementById('modalCombosBox');
const modalSubtotal = document.getElementById('modalSubtotal');
const modalDiscountRow = document.getElementById('modalDiscountRow');
const modalDiscount = document.getElementById('modalDiscount');
const modalFinalTotal = document.getElementById('modalFinalTotal');
const payModeBtns = document.querySelectorAll('.pay-mode-btn');
const splitBox = document.getElementById('splitBox');
const splitCashInput = document.getElementById('splitCashInput');
const splitOnlineInput = document.getElementById('splitOnlineInput');
const splitError = document.getElementById('splitError');
const orderNoteInput = document.getElementById('orderNoteInput');
const confirmOrderBtn = document.getElementById('confirmOrderBtn');

const billsList = document.getElementById('billsList');
const filterStaff = document.getElementById('filterStaff');
const filterPayment = document.getElementById('filterPayment');

const syncBadge = document.getElementById('syncBadge');
const syncText = document.getElementById('syncText');
const syncStatusPill = document.getElementById('syncStatusPill');
const stallIdInput = document.getElementById('stallIdInput');
const firebaseConfigInput = document.getElementById('firebaseConfigInput');
const syncFeedback = document.getElementById('syncFeedback');

// --- Storage Helpers ---
function loadLocalBills() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BILLS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalBills() {
  localStorage.setItem(STORAGE_KEYS.BILLS, JSON.stringify(state.bills));
}

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBvqMf6pmQlQFfH1tXy89DXUw0YSCxLL-0",
  authDomain: "pop-cafe-pos.firebaseapp.com",
  projectId: "pop-cafe-pos",
  storageBucket: "pop-cafe-pos.firebasestorage.app",
  messagingSenderId: "321408102057",
  appId: "1:321408102057:web:9a688b204e0fceafc943b8",
  measurementId: "G-YHKC2MFPCZ"
};

function loadLocalSyncConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SYNC_CFG);
    return raw ? JSON.parse(raw) : DEFAULT_FIREBASE_CONFIG;
  } catch {
    return DEFAULT_FIREBASE_CONFIG;
  }
}

// --- Toast ---
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

// --- Staff Switch ---
function renderStaff() {
  staffBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.staff === state.staff);
  });
}

staffBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.staff = btn.dataset.staff;
    localStorage.setItem(STORAGE_KEYS.STAFF, state.staff);
    renderStaff();
    showToast(`Active staff: ${state.staff}`);
  });
});

// --- Tabs ---
tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeTab = btn.dataset.tab;
    tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${state.activeTab}`));
    if (state.activeTab === 'bills') renderBills();
    if (state.activeTab === 'accounts') renderAccounts();
  });
});

// --- Categories ---
catBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeCategory = btn.dataset.cat;
    catBtns.forEach((b) => b.classList.toggle('active', b === btn));
    renderMenu();
  });
});

// --- Cart Actions ---
function updateCartQty(itemId, delta) {
  const next = Math.max(0, (state.cart[itemId] || 0) + delta);
  if (next === 0) {
    delete state.cart[itemId];
  } else {
    state.cart[itemId] = next;
  }
  renderMenu();
  renderStickyCart();
  if (!checkoutModal.classList.contains('hidden')) {
    renderCheckoutModal();
  }
}

function renderMenu() {
  if (state.activeCategory === 'Offers') {
    menuGrid.classList.add('hidden');
    offersGuide.classList.remove('hidden');
    return;
  }

  menuGrid.classList.remove('hidden');
  offersGuide.classList.add('hidden');

  const items =
    state.activeCategory === 'All'
      ? MENU_ITEMS
      : MENU_ITEMS.filter((i) => i.category === state.activeCategory);

  menuGrid.innerHTML = items
    .map((item) => {
      const qty = state.cart[item.id] || 0;
      return `
        <div class="menu-card ${qty > 0 ? 'in-cart' : ''}">
          <div>
            <div class="menu-cat-tag">${item.category}</div>
            <div class="menu-name">${item.name}</div>
            <div class="menu-meta">${item.size}</div>
          </div>
          <div class="menu-bottom">
            <span class="menu-price">₹${item.price}</span>
            <div class="qty-controls">
              ${qty > 0 ? `<button type="button" class="qty-btn" data-action="dec" data-id="${item.id}">−</button>` : ''}
              ${qty > 0 ? `<span class="qty-num">${qty}</span>` : ''}
              <button type="button" class="qty-btn add" data-action="inc" data-id="${item.id}">+</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

menuGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;
  updateCartQty(id, action === 'inc' ? 1 : -1);
});

function renderStickyCart() {
  const pricing = calculateCartPricing(state.cart);
  if (pricing.totalItems === 0 || state.activeTab !== 'pos') {
    stickyCartBar.classList.add('hidden');
    return;
  }
  stickyCartBar.classList.remove('hidden');
  stickyItemCount.textContent = `${pricing.totalItems} ${pricing.totalItems === 1 ? 'item' : 'items'}`;
  stickyTotal.textContent = `₹${pricing.finalTotal}`;

  if (pricing.discount > 0) {
    stickyDiscountBadge.textContent = `Saved ₹${pricing.discount}!`;
    stickyDiscountBadge.classList.remove('hidden');
  } else {
    stickyDiscountBadge.classList.add('hidden');
  }
}

// --- Checkout Modal ---
document.getElementById('openCheckoutBtn').addEventListener('click', () => {
  setPayMode('cash');
  renderCheckoutModal();
  checkoutModal.classList.remove('hidden');
});

document.getElementById('closeCheckoutBtn').addEventListener('click', () => {
  checkoutModal.classList.add('hidden');
});

document.getElementById('clearCartBtn').addEventListener('click', () => {
  state.cart = {};
  orderNoteInput.value = '';
  checkoutModal.classList.add('hidden');
  renderMenu();
  renderStickyCart();
});

function renderCheckoutModal() {
  const pricing = calculateCartPricing(state.cart);
  if (pricing.totalItems === 0) {
    checkoutModal.classList.add('hidden');
    return;
  }

  const lines = Object.entries(state.cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = MENU_BY_ID[id];
      return `
        <div class="cart-line">
          <div>
            <div class="cart-line-name">${item.name}</div>
            <div class="cart-line-sub">₹${item.price} × ${qty} = ₹${item.price * qty}</div>
          </div>
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-modal-action="dec" data-id="${id}">−</button>
            <span class="qty-num">${qty}</span>
            <button type="button" class="qty-btn add" data-modal-action="inc" data-id="${id}">+</button>
          </div>
        </div>
      `;
    })
    .join('');

  modalCartItems.innerHTML = lines;

  if (pricing.appliedCombos.length > 0) {
    modalCombosBox.classList.remove('hidden');
    modalCombosBox.innerHTML = pricing.appliedCombos
      .map((c) => `<div>🎁 ${c.count > 1 ? `${c.count}× ` : ''}${c.name} applied (−₹${c.discount})</div>`)
      .join('');
  } else {
    modalCombosBox.classList.add('hidden');
  }

  modalSubtotal.textContent = `₹${pricing.rawSubtotal}`;
  if (pricing.discount > 0) {
    modalDiscountRow.classList.remove('hidden');
    modalDiscount.textContent = `−₹${pricing.discount}`;
  } else {
    modalDiscountRow.classList.add('hidden');
  }
  modalFinalTotal.textContent = `₹${pricing.finalTotal}`;
  confirmOrderBtn.textContent = `Confirm Bill • ₹${pricing.finalTotal}`;

  if (state.payMode === 'split') {
    applyHalfSplit(pricing.finalTotal);
  }
}

modalCartItems.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-modal-action]');
  if (!btn) return;
  const { modalAction, id } = btn.dataset;
  updateCartQty(id, modalAction === 'inc' ? 1 : -1);
});

function setPayMode(mode) {
  state.payMode = mode;
  payModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  splitError.classList.add('hidden');

  if (mode === 'split') {
    splitBox.classList.remove('hidden');
    const pricing = calculateCartPricing(state.cart);
    applyHalfSplit(pricing.finalTotal);
  } else {
    splitBox.classList.add('hidden');
  }
}

payModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => setPayMode(btn.dataset.mode));
});

function applyHalfSplit(total) {
  const cashHalf = Math.ceil(total / 2);
  const onlineHalf = total - cashHalf;
  splitCashInput.value = cashHalf;
  splitOnlineInput.value = onlineHalf;
  splitError.classList.add('hidden');
}

document.getElementById('halfSplitBtn').addEventListener('click', () => {
  const pricing = calculateCartPricing(state.cart);
  applyHalfSplit(pricing.finalTotal);
});

splitCashInput.addEventListener('input', () => {
  const total = calculateCartPricing(state.cart).finalTotal;
  const cash = Number(splitCashInput.value || 0);
  if (cash >= 0 && cash <= total) {
    splitOnlineInput.value = total - cash;
    splitError.classList.add('hidden');
  } else {
    splitError.textContent = `Cash must be between ₹0 and ₹${total}`;
    splitError.classList.remove('hidden');
  }
});

splitOnlineInput.addEventListener('input', () => {
  const total = calculateCartPricing(state.cart).finalTotal;
  const online = Number(splitOnlineInput.value || 0);
  if (online >= 0 && online <= total) {
    splitCashInput.value = total - online;
    splitError.classList.add('hidden');
  } else {
    splitError.textContent = `Online must be between ₹0 and ₹${total}`;
    splitError.classList.remove('hidden');
  }
});

// --- Confirm & Save Bill ---
confirmOrderBtn.addEventListener('click', async () => {
  const pricing = calculateCartPricing(state.cart);
  if (pricing.totalItems === 0) return;

  let cashAmount = 0;
  let onlineAmount = 0;

  if (state.payMode === 'cash') {
    cashAmount = pricing.finalTotal;
  } else if (state.payMode === 'online') {
    onlineAmount = pricing.finalTotal;
  } else {
    cashAmount = Number(splitCashInput.value || 0);
    onlineAmount = Number(splitOnlineInput.value || 0);
    if (cashAmount < 0 || onlineAmount < 0 || cashAmount + onlineAmount !== pricing.finalTotal) {
      splitError.textContent = `Cash + Online must equal ₹${pricing.finalTotal}`;
      splitError.classList.remove('hidden');
      return;
    }
  }

  const now = new Date();
  const nextNum = state.bills.length + 1;
  const bill = {
    id: `${now.getTime()}_${state.staff}_${Math.random().toString(36).slice(2, 6)}`,
    billNumber: nextNum,
    createdAt: now.getTime(),
    staff: state.staff,
    items: Object.entries(state.cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => ({
        id,
        name: MENU_BY_ID[id].name,
        price: MENU_BY_ID[id].price,
        qty,
      })),
    rawSubtotal: pricing.rawSubtotal,
    discount: pricing.discount,
    appliedCombos: pricing.appliedCombos,
    finalTotal: pricing.finalTotal,
    paymentMode: state.payMode,
    cashAmount,
    onlineAmount,
    note: orderNoteInput.value.trim(),
    voided: false,
    voidReason: '',
  };

  // Save locally immediately (optimistic)
  state.bills.unshift(bill);
  saveLocalBills();

  // Clear cart & close modal
  state.cart = {};
  orderNoteInput.value = '';
  checkoutModal.classList.add('hidden');
  renderMenu();
  renderStickyCart();
  updateBillsBadge();
  showToast(`Bill #${String(bill.billNumber).padStart(3, '0')} saved (₹${bill.finalTotal})`);

  // Sync to Firestore if connected
  if (state.db) {
    try {
      await state.db
        .collection('stalls')
        .doc(state.stallId)
        .collection('bills')
        .doc(bill.id)
        .set(bill);
    } catch (err) {
      console.error('Firestore write error:', err);
      showToast('Saved locally (will sync when online)');
    }
  }
});

// --- Bills List & Void ---
function updateBillsBadge() {
  const validCount = state.bills.filter((b) => !b.voided).length;
  billsCountBadge.textContent = validCount;
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderBills() {
  const staffFilter = filterStaff.value;
  const payFilter = filterPayment.value;

  const filtered = state.bills.filter((b) => {
    if (staffFilter !== 'All' && b.staff !== staffFilter) return false;
    if (payFilter !== 'All' && b.paymentMode !== payFilter) return false;
    return true;
  });

  if (filtered.length === 0) {
    billsList.innerHTML = `<div class="panel-card" style="text-align:center;color:var(--muted);">No bills recorded yet.</div>`;
    return;
  }

  billsList.innerHTML = filtered
    .map((b, idx) => {
      const displayNum = String(b.billNumber || filtered.length - idx).padStart(3, '0');
      const itemsText = b.items.map((i) => `${i.qty}× ${i.name}`).join(', ');
      const payLabel =
        b.paymentMode === 'cash'
          ? `💵 Cash ₹${b.cashAmount}`
          : b.paymentMode === 'online'
            ? `📱 GPay ₹${b.onlineAmount}`
            : `⚖️ Cash ₹${b.cashAmount} + GPay ₹${b.onlineAmount}`;

      return `
        <div class="bill-card ${b.voided ? 'voided' : ''}">
          <div class="bill-top">
            <div>
              <span class="bill-num">#${displayNum}</span>
              <span class="bill-meta"> • ${formatTime(b.createdAt)} • <strong>${b.staff}</strong></span>
            </div>
            <strong>₹${b.finalTotal}</strong>
          </div>
          <div class="bill-items-text">${itemsText}</div>
          ${b.discount > 0 ? `<div class="bill-meta" style="color:var(--green)">🎁 Combo saved ₹${b.discount}</div>` : ''}
          ${b.note ? `<div class="bill-meta">📝 ${b.note}</div>` : ''}
          ${b.voided ? `<div class="bill-meta" style="color:var(--red)">❌ VOIDED${b.voidReason ? `: ${b.voidReason}` : ''}</div>` : ''}
          <div class="bill-bottom">
            <span class="pay-tag">${payLabel}</span>
            ${!b.voided ? `<button type="button" class="void-btn" data-void-id="${b.id}">Void</button>` : ''}
          </div>
        </div>
      `;
    })
    .join('');
}

filterStaff.addEventListener('change', renderBills);
filterPayment.addEventListener('change', renderBills);

billsList.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-void-id]');
  if (!btn) return;
  const id = btn.dataset.voidId;
  const reason = prompt('Reason for voiding this bill? (e.g. Wrong order)') ?? '';
  if (reason === null) return;

  const bill = state.bills.find((b) => b.id === id);
  if (!bill) return;
  bill.voided = true;
  bill.voidReason = reason.trim();
  saveLocalBills();
  updateBillsBadge();
  renderBills();
  showToast('Bill voided');

  if (state.db) {
    try {
      await state.db
        .collection('stalls')
        .doc(state.stallId)
        .collection('bills')
        .doc(id)
        .update({ voided: true, voidReason: bill.voidReason });
    } catch (err) {
      console.error('Void sync error:', err);
    }
  }
});

// --- Accounts Dashboard ---
function renderAccounts() {
  const validBills = state.bills.filter((b) => !b.voided);
  let totalSales = 0;
  let cashTotal = 0;
  let onlineTotal = 0;
  let discountTotal = 0;

  const staffTotals = { Shivam: { bills: 0, sales: 0 }, Tulsi: { bills: 0, sales: 0 } };
  const itemCounts = Object.fromEntries(MENU_ITEMS.map((m) => [m.id, 0]));

  for (const b of validBills) {
    totalSales += b.finalTotal;
    cashTotal += b.cashAmount;
    onlineTotal += b.onlineAmount;
    discountTotal += b.discount || 0;

    if (!staffTotals[b.staff]) staffTotals[b.staff] = { bills: 0, sales: 0 };
    staffTotals[b.staff].bills += 1;
    staffTotals[b.staff].sales += b.finalTotal;

    for (const item of b.items) {
      itemCounts[item.id] = (itemCounts[item.id] || 0) + item.qty;
    }
  }

  document.getElementById('statTotalSales').textContent = `₹${totalSales}`;
  document.getElementById('statBillCount').textContent = `${validBills.length} valid bills`;
  document.getElementById('statCashTotal').textContent = `₹${cashTotal}`;
  document.getElementById('statOnlineTotal').textContent = `₹${onlineTotal}`;
  document.getElementById('statDiscountTotal').textContent = `₹${discountTotal}`;

  document.getElementById('staffBreakdown').innerHTML = Object.entries(staffTotals)
    .map(
      ([name, info]) => `
      <div class="breakdown-row">
        <span><strong>${name}</strong> (${info.bills} bills)</span>
        <strong>₹${info.sales}</strong>
      </div>
    `
    )
    .join('');

  document.getElementById('itemBreakdown').innerHTML = MENU_ITEMS.map(
    (m) => `
      <div class="breakdown-row">
        <span>${m.name}</span>
        <strong>${itemCounts[m.id] || 0} cups</strong>
      </div>
    `
  ).join('');
}

// --- CSV Export ---
function exportCsv() {
  const headers = [
    'BillNumber',
    'Timestamp',
    'Staff',
    'Items',
    'Subtotal',
    'Discount',
    'FinalTotal',
    'PaymentMode',
    'CashAmount',
    'OnlineAmount',
    'Note',
    'Voided',
    'VoidReason',
  ];

  const rows = state.bills
    .slice()
    .reverse()
    .map((b, i) => {
      const itemsStr = b.items.map((x) => `${x.qty}x ${x.name}`).join(' | ');
      return [
        b.billNumber || i + 1,
        new Date(b.createdAt).toISOString(),
        b.staff,
        `"${itemsStr.replace(/"/g, '""')}"`,
        b.rawSubtotal,
        b.discount,
        b.finalTotal,
        b.paymentMode,
        b.cashAmount,
        b.onlineAmount,
        `"${(b.note || '').replace(/"/g, '""')}"`,
        b.voided ? 'YES' : 'NO',
        `"${(b.voidReason || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pop-cafe-bills-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported!');
}

document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
document.getElementById('exportCsvBtnTop').addEventListener('click', exportCsv);

// --- Firebase Real-Time Sync ---
function setSyncUI(status, text) {
  syncBadge.className = `sync-badge ${status}`;
  syncText.textContent = text;
  if (status === 'live') {
    syncStatusPill.textContent = 'Live Synced';
    syncStatusPill.classList.add('live');
  } else {
    syncStatusPill.textContent = text;
    syncStatusPill.classList.remove('live');
  }
}

async function initFirebaseSync(config, stallId) {
  if (!config || !config.projectId || typeof window.firebase === 'undefined') {
    setSyncUI('local', 'Local Mode');
    return;
  }

  try {
    setSyncUI('local', 'Connecting...');
    if (state.unsubscribeBills) {
      state.unsubscribeBills();
      state.unsubscribeBills = null;
    }

    const app = window.firebase.apps.length
      ? window.firebase.app()
      : window.firebase.initializeApp(config);

    const db = window.firebase.firestore(app);
    try {
      await db.enablePersistence({ synchronizeTabs: true });
    } catch {
      // Ignore if already enabled or unsupported in private browsing
    }

    state.db = db;
    const billsRef = db.collection('stalls').doc(stallId).collection('bills');

    state.unsubscribeBills = billsRef
      .orderBy('createdAt', 'desc')
      .onSnapshot(
        (snapshot) => {
          const remoteBills = [];
          snapshot.forEach((doc) => remoteBills.push(doc.data()));

          // Merge any unsynced local bills
          const remoteIds = new Set(remoteBills.map((b) => b.id));
          const localOnly = state.bills.filter((b) => !remoteIds.has(b.id));
          for (const b of localOnly) {
            billsRef.doc(b.id).set(b).catch(() => {});
          }

          state.bills = [...localOnly, ...remoteBills].sort((a, b) => b.createdAt - a.createdAt);
          saveLocalBills();
          updateBillsBadge();
          if (state.activeTab === 'bills') renderBills();
          if (state.activeTab === 'accounts') renderAccounts();
          setSyncUI('live', `Synced (${stallId})`);
        },
        (err) => {
          console.error('Sync listener error:', err);
          setSyncUI('error', 'Sync Error');
        }
      );
  } catch (err) {
    console.error('Firebase init failed:', err);
    setSyncUI('error', 'Config Error');
    syncFeedback.textContent = `Error: ${err.message}`;
  }
}

document.getElementById('saveSyncBtn').addEventListener('click', () => {
  const stallId = stallIdInput.value.trim() || 'pop-cafe-stall';
  const rawCfg = firebaseConfigInput.value.trim();
  if (!rawCfg) {
    syncFeedback.textContent = 'Please paste your Firebase config JSON.';
    return;
  }
  try {
    const parsed = JSON.parse(rawCfg);
    state.stallId = stallId;
    state.firebaseConfig = parsed;
    localStorage.setItem(STORAGE_KEYS.STALL_ID, stallId);
    localStorage.setItem(STORAGE_KEYS.SYNC_CFG, JSON.stringify(parsed));
    syncFeedback.textContent = 'Config saved! Connecting...';
    initFirebaseSync(parsed, stallId);
  } catch {
    syncFeedback.textContent = 'Invalid JSON. Make sure keys and strings use double quotes.';
  }
});

document.getElementById('copyShareLinkBtn').addEventListener('click', async () => {
  if (!state.firebaseConfig) {
    syncFeedback.textContent = 'Save a valid Firebase config first before copying the link.';
    return;
  }
  const payload = btoa(
    JSON.stringify({ stallId: state.stallId, config: state.firebaseConfig })
  );
  const url = `${location.origin}${location.pathname}#sync=${payload}`;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Share link copied! Send to Tulsi / Shivam.');
  } catch {
    syncFeedback.textContent = url;
  }
});

function checkUrlSyncParam() {
  if (!location.hash.startsWith('#sync=')) return;
  try {
    const encoded = location.hash.slice('#sync='.length);
    const decoded = JSON.parse(atob(encoded));
    if (decoded.config && decoded.stallId) {
      state.stallId = decoded.stallId;
      state.firebaseConfig = decoded.config;
      localStorage.setItem(STORAGE_KEYS.STALL_ID, decoded.stallId);
      localStorage.setItem(STORAGE_KEYS.SYNC_CFG, JSON.stringify(decoded.config));
      history.replaceState(null, '', location.pathname);
      showToast(`Auto-configured sync for ${decoded.stallId}!`);
    }
  } catch {
    // Ignore malformed hash
  }
}

// --- Init ---
checkUrlSyncParam();
renderStaff();
renderMenu();
renderStickyCart();
updateBillsBadge();

stallIdInput.value = state.stallId;
if (state.firebaseConfig) {
  firebaseConfigInput.value = JSON.stringify(state.firebaseConfig, null, 2);
  initFirebaseSync(state.firebaseConfig, state.stallId);
}
