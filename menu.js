// Pop Café Menu & Optimal Combo Discount Engine
// Matches Pop_Cafe_Full_Menu_A4_Updated.pdf

const MENU_ITEMS = [
  // Hot Drinks (150 ml)
  { id: 'classic_cappuccino', name: 'Classic Cappuccino', price: 39, category: 'Hot Drinks', size: '150 ml', tier: '39' },
  { id: 'hot_cafe_mocha', name: 'Hot Café Mocha', price: 49, category: 'Hot Drinks', size: '150 ml', tier: '49' },
  { id: 'caramel_latte', name: 'Caramel Latte', price: 49, category: 'Hot Drinks', size: '150 ml', tier: '49' },

  // Cold Drinks - Unblended Series (300 ml)
  { id: 'iced_latte', name: 'Iced Latte', price: 49, category: 'Cold Drinks', size: '300 ml', tier: '49' },
  { id: 'iced_mocha', name: 'Iced Mocha', price: 59, category: 'Cold Drinks', size: '300 ml', tier: '59' },
  { id: 'iced_caramel_macchiato', name: 'Iced Caramel Macchiato', price: 59, category: 'Cold Drinks', size: '300 ml', tier: '59' },

  // Frappé Series - Blended Coffee (300 ml)
  { id: 'classic_frappe', name: 'Classic Coffee Frappé', price: 59, category: 'Frappé Series', size: '300 ml', tier: '59' },
  { id: 'caramel_frappe', name: 'Caramel Frappé', price: 65, category: 'Frappé Series', size: '300 ml', tier: '65' },
  { id: 'double_choco_frappe', name: 'Double Choco Frappé', price: 69, category: 'Frappé Series', size: '300 ml', tier: '69' },
];

const MENU_BY_ID = Object.fromEntries(MENU_ITEMS.map((item) => [item.id, item]));

const TIER_49_IDS = ['hot_cafe_mocha', 'caramel_latte', 'iced_latte'];
const TIER_59_IDS = ['iced_mocha', 'iced_caramel_macchiato', 'classic_frappe'];

/**
 * Generates all valid combo instances that can be formed from the current item counts,
 * then uses memoized search to find the exact combination maximizing total discount.
 *
 * Combos from PDF Page 4:
 * - Hot Duo: 2x Classic Cappuccino -> Save ₹10 (₹78 -> ₹68)
 * - Hot & Cold: 1x Classic Cappuccino + 1x ₹49 drink -> Save ₹10 (₹88 -> ₹78)
 * - Double ₹49: 2x ₹49 drinks -> Save ₹13 (₹98 -> ₹85)
 * - Double ₹59: 2x ₹59 drinks -> Save ₹13 (₹118 -> ₹105)
 * - Mix Pair: 1x ₹49 drink + 1x ₹59 drink -> Save ₹13 (₹108 -> ₹95)
 * - Frappé Friends (Caramel): Classic Frappé + Caramel Frappé -> Save ₹14 (₹124 -> ₹110)
 * - Frappé Friends (Double Choco): Classic Frappé + Double Choco Frappé -> Save ₹14 (₹128 -> ₹114)
 * - Frappé Party: Classic Frappé + Caramel Frappé + Double Choco Frappé -> Save ₹15 (₹193 -> ₹178)
 */
function calculateCartPricing(cartMap) {
  const counts = {};
  let rawSubtotal = 0;
  let totalItems = 0;

  for (const item of MENU_ITEMS) {
    const qty = Math.max(0, Math.floor(cartMap[item.id] || 0));
    counts[item.id] = qty;
    rawSubtotal += qty * item.price;
    totalItems += qty;
  }

  if (totalItems < 2) {
    return {
      rawSubtotal,
      discount: 0,
      finalTotal: rawSubtotal,
      totalItems,
      appliedCombos: [],
    };
  }

  const memo = new Map();

  function keyOf(c) {
    return MENU_ITEMS.map((m) => c[m.id]).join(',');
  }

  function solve(c) {
    const k = keyOf(c);
    if (memo.has(k)) return memo.get(k);

    let best = { discount: 0, combos: [] };

    const tryCombo = (name, discount, reqs) => {
      for (const [id, needed] of Object.entries(reqs)) {
        if ((c[id] || 0) < needed) return;
      }
      const next = { ...c };
      for (const [id, needed] of Object.entries(reqs)) {
        next[id] -= needed;
      }
      const sub = solve(next);
      const totalDiscount = discount + sub.discount;
      if (totalDiscount > best.discount) {
        best = {
          discount: totalDiscount,
          combos: [{ name, discount, items: reqs }, ...sub.combos],
        };
      }
    };

    // 1. Frappé Party (Save ₹15)
    tryCombo('Frappé Party', 15, {
      classic_frappe: 1,
      caramel_frappe: 1,
      double_choco_frappe: 1,
    });

    // 2. Frappé Friends (Save ₹14)
    tryCombo('Frappé Friends (Caramel)', 14, {
      classic_frappe: 1,
      caramel_frappe: 1,
    });
    tryCombo('Frappé Friends (Double Choco)', 14, {
      classic_frappe: 1,
      double_choco_frappe: 1,
    });

    // 3. Double ₹59 (Save ₹13)
    for (let i = 0; i < TIER_59_IDS.length; i++) {
      for (let j = i; j < TIER_59_IDS.length; j++) {
        const a = TIER_59_IDS[i];
        const b = TIER_59_IDS[j];
        if (a === b) {
          tryCombo('Double ₹59', 13, { [a]: 2 });
        } else {
          tryCombo('Double ₹59', 13, { [a]: 1, [b]: 1 });
        }
      }
    }

    // 4. Mix Pair: 1x ₹49 + 1x ₹59 (Save ₹13)
    for (const a of TIER_49_IDS) {
      for (const b of TIER_59_IDS) {
        tryCombo('Mix Pair', 13, { [a]: 1, [b]: 1 });
      }
    }

    // 5. Double ₹49 (Save ₹13)
    for (let i = 0; i < TIER_49_IDS.length; i++) {
      for (let j = i; j < TIER_49_IDS.length; j++) {
        const a = TIER_49_IDS[i];
        const b = TIER_49_IDS[j];
        if (a === b) {
          tryCombo('Double ₹49', 13, { [a]: 2 });
        } else {
          tryCombo('Double ₹49', 13, { [a]: 1, [b]: 1 });
        }
      }
    }

    // 6. Hot & Cold: Classic Cappuccino + any ₹49 drink (Save ₹10)
    for (const a of TIER_49_IDS) {
      tryCombo('Hot & Cold', 10, { classic_cappuccino: 1, [a]: 1 });
    }

    // 7. Hot Duo: 2x Classic Cappuccino (Save ₹10)
    tryCombo('Hot Duo', 10, { classic_cappuccino: 2 });

    memo.set(k, best);
    return best;
  }

  const result = solve(counts);

  // Group identical combo names for clean display
  const grouped = {};
  for (const combo of result.combos) {
    if (!grouped[combo.name]) {
      grouped[combo.name] = { name: combo.name, count: 0, discount: 0 };
    }
    grouped[combo.name].count += 1;
    grouped[combo.name].discount += combo.discount;
  }

  return {
    rawSubtotal,
    discount: result.discount,
    finalTotal: rawSubtotal - result.discount,
    totalItems,
    appliedCombos: Object.values(grouped),
  };
}

window.PopCafeMenu = { MENU_ITEMS, MENU_BY_ID, calculateCartPricing };
