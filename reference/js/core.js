(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SiteCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const STORAGE_KEY = "kestrel_lab_store_v1";

  function findSku(item, skuId) {
    if (!item || !Array.isArray(item.skus) || !item.skus.length) return null;
    return item.skus.find(s => s.skuId === skuId) || item.skus[0];
  }

  function filterItems(items, f) {
    f = f || {};
    const q = String(f.query || "").trim().toLowerCase();
    const list = items.filter(i => {
      const catOk = !f.category || f.category === "all" || i.category === f.category;
      const wpOk = !f.waterproof || f.waterproof === "all" || i.waterproof === f.waterproof;
      const priceOk = !Number.isFinite(Number(f.maxPrice)) || i.price <= Number(f.maxPrice);
      const stockOk = !f.inStockOnly || i.skus.some(s => s.stock > 0);
      const hay = [i.title, i.category, i.location || "", i.material || "", (i.tags || []).join(" "), (i.envs || []).join(" ")].join(" ").toLowerCase();
      const qOk = !q || hay.includes(q);
      return catOk && wpOk && priceOk && stockOk && qOk;
    });
    if (f.sort === "price-asc") list.sort((a, b) => a.price - b.price || b.rating - a.rating);
    else if (f.sort === "price-desc") list.sort((a, b) => b.price - a.price || b.rating - a.rating);
    else if (f.sort === "rating-desc") list.sort((a, b) => b.rating - a.rating || a.price - b.price);
    else list.sort((a, b) => (b.featured - a.featured) || (b.rating - a.rating));
    return list;
  }

  function validateBooking(form, todayISO) {
    form = form || {};
    const errors = {};
    if (!form.name || String(form.name).trim().length < 2) errors.name = "收货人姓名至少 2 个字";
    if (!/^1[3-9]\d{9}$/.test(String(form.phone || "").trim())) errors.phone = "请输入有效的 11 位大陆手机号";
    if (!form.date || String(form.date) < String(todayISO || "")) errors.date = "期望送达日期不能早于今天";
    const qty = Number(form.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) errors.qty = "购买件数须为 1-20 的整数";
    if (form.address !== undefined && String(form.address).trim().length < 6) {
      errors.address = "详细收货地址至少 6 个字";
    }
    return { valid: Object.keys(errors).length === 0, errors, qty };
  }

  function clampQty(qty, stock) {
    const n = Math.floor(Number(qty));
    if (!Number.isFinite(n) || n < 1) return { qty: 0, clamped: n !== 0 };
    const max = Math.max(0, Math.min(Math.floor(stock || 0), 20));
    const out = Math.min(n, max);
    return { qty: out, clamped: out !== n };
  }

  function checkCoupon(code, afterMemberCents, role) {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return { code: "", valid: false, reason: "请输入优惠券码", discountCents: 0 };
    const table = (typeof window !== "undefined" && window.SITE_CONFIG) ? window.SITE_CONFIG.coupons : DEFAULT_COUPONS;
    const rule = table[clean];
    if (!rule) return { code: clean, valid: false, reason: "券码不存在或已失效", discountCents: 0 };
    if (!rule.roles.includes(role || "guest")) {
      return { code: clean, valid: false, reason: "该券仅限机能会员使用", discountCents: 0 };
    }
    if (afterMemberCents < rule.minAfterMemberCents) {
      return { code: clean, valid: false, reason: `未达使用门槛（折后商品须满 ¥${(rule.minAfterMemberCents / 100).toFixed(0)}）`, discountCents: 0 };
    }
    let discountCents = 0;
    if (rule.type === "fixed") discountCents = rule.value;
    else if (rule.type === "rate") {
      discountCents = Math.round(afterMemberCents * (1 - rule.rate));
      if (rule.maxDiscountCents) discountCents = Math.min(discountCents, rule.maxDiscountCents);
    }
    discountCents = Math.min(discountCents, afterMemberCents);
    return { code: clean, valid: true, reason: `已使用：${rule.label}`, discountCents };
  }

  const DEFAULT_COUPONS = {
    "WELCOME100": { type: "fixed", value: 10000, minAfterMemberCents: 80000, roles: ["guest", "member"], label: "满 800 减 100" },
    "TRAIL9": { type: "rate", rate: 0.9, maxDiscountCents: 50000, minAfterMemberCents: 150000, roles: ["guest", "member"], label: "满 1500 享 9 折（最高减 500）" },
    "MEMBER300": { type: "fixed", value: 30000, minAfterMemberCents: 200000, roles: ["member"], label: "会员专享满 2000 减 300" }
  };

  // lines: [{ skuId, unitPriceCents, qty, weightGrams }]
  function calcTotals(lines, opts) {
    opts = opts || {};
    const role = opts.role === "member" ? "member" : "guest";
    const method = opts.shippingMethod === "express" ? "express" : "standard";
    const plan = ["none", "basic", "full"].includes(opts.insurancePlan) ? opts.insurancePlan : "none";
    const goodsSubtotalCents = lines.reduce((sum, l) => sum + Math.round(l.unitPriceCents) * l.qty, 0);
    const storeDiscountCents = role === "member" ? goodsSubtotalCents - Math.floor(goodsSubtotalCents * 0.95) : 0;
    const afterStoreDiscountCents = goodsSubtotalCents - storeDiscountCents;
    const coupon = checkCoupon(opts.couponCode || "", afterStoreDiscountCents, role);
    const couponDiscountCents = coupon.valid ? coupon.discountCents : 0;
    const afterDiscountGoodsCents = afterStoreDiscountCents - couponDiscountCents;

    const chargeableWeightGrams = lines.reduce((sum, l) => sum + l.weightGrams * l.qty, 0);
    const extraWeightSteps = chargeableWeightGrams > 1000 ? Math.ceil((chargeableWeightGrams - 1000) / 1000) : 0;
    const expressAvailable = chargeableWeightGrams <= 30000;

    let shippingBaseCents = 0, shippingWeightCents = 0, shippingDiscountCents = 0, shippingFeeCents = 0;
    if (lines.length > 0) {
      if (method === "express") {
        shippingBaseCents = 2200;
        shippingWeightCents = extraWeightSteps * 800;
        shippingFeeCents = shippingBaseCents + shippingWeightCents;
      } else {
        shippingBaseCents = 1200;
        shippingWeightCents = extraWeightSteps * 400;
        const rawShip = shippingBaseCents + shippingWeightCents;
        shippingDiscountCents = afterDiscountGoodsCents >= 29900 ? rawShip : 0;
        shippingFeeCents = rawShip - shippingDiscountCents;
      }
    }
    const insuranceFeeCents = lines.length === 0 || plan === "none" ? 0
      : plan === "basic" ? 800
      : Math.ceil(afterDiscountGoodsCents * 0.02 / 100) * 100;

    const totalCents = afterDiscountGoodsCents + shippingFeeCents + insuranceFeeCents;
    const savingsCents = storeDiscountCents + couponDiscountCents + shippingDiscountCents;
    return {
      goodsSubtotalCents, storeDiscountCents, afterStoreDiscountCents,
      couponDiscountCents, coupon, afterDiscountGoodsCents,
      chargeableWeightGrams, extraWeightSteps, shippingMethod: method,
      shippingBaseCents, shippingWeightCents, shippingDiscountCents, shippingFeeCents,
      insuranceFeeCents, totalCents, savingsCents, expressAvailable
    };
  }

  const ORDER_TRANSITIONS = {
    pending_payment: { pay: "paid", cancel: "cancelled" },
    paid: { ship: "shipped", cancel: "cancelled" },
    shipped: { complete: "completed" },
    completed: {},
    cancelled: {}
  };

  function transitionOrder(order, action, nowISO) {
    const next = Object.assign({}, order, { timeline: (order.timeline || []).slice() });
    const allowed = ORDER_TRANSITIONS[order.status] || {};
    if (!allowed[action]) {
      return { ok: false, order: next, error: `当前状态（${order.status}）不支持操作「${action}」` };
    }
    next.status = allowed[action];
    const ts = nowISO || new Date().toISOString();
    const labels = { paid: "已完成支付", shipped: "仓库已发货", completed: "已确认收货", cancelled: "订单已取消，库存已回补" };
    next.timeline.push({ status: next.status, label: labels[action] || next.status, at: ts });
    if (next.status === "shipped") {
      next.trackingNo = "SF" + String(Math.abs(hashStr(next.id + ts))).slice(0, 10).padStart(10, "0");
      next.logisticsNode = 1;
    }
    if (next.status === "completed") next.logisticsNode = 4;
    if (next.status === "cancelled") next.cancelReason = "用户主动取消";
    return { ok: true, order: next, error: "" };
  }

  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return h;
  }

  function loadOrders(storage) {
    try { return JSON.parse(storage.getItem(STORAGE_KEY) || "{}").orders || []; } catch (e) { return []; }
  }
  function saveOrder(storage, order) {
    let data = {};
    try { data = JSON.parse(storage.getItem(STORAGE_KEY) || "{}"); } catch (e) { data = {}; }
    data.orders = [order].concat(data.orders || []);
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data.orders;
  }
  function calcTotal(item, qty) { return Math.round(item.price * 100 * qty); }

  return { filterItems, validateBooking, findSku, clampQty, checkCoupon, calcTotals,
           transitionOrder, loadOrders, saveOrder, calcTotal, STORAGE_KEY };
});
