(function () {
  "use strict";
  const cfg = window.SITE_CONFIG, C = window.SiteCore;
  const LS_KEY = C.STORAGE_KEY;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function yuan(cents) { return cfg.currency + (cents / 100).toFixed(2).replace(/\.00$/, ""); }

  // Original inline SVG vector product art (3 deterministic views: main / detail / scene)
  function productArtSVG(item, colorHex, view) {
    const col = colorHex || item.skus[0].color;
    const isBag = ["机能背包", "斜挎包", "模块化收纳"].includes(item.category);
    const isWear = item.category === "硬壳外套";
    let body = "";
    if (isBag) {
      body = view === 1
        ? `<rect x="92" y="55" width="116" height="152" rx="22" fill="${col}" stroke="#111a17" stroke-width="3"/>
           <path d="M108 78 H192 M108 98 H192" stroke="#f59e0b" stroke-width="3" stroke-dasharray="6 4"/>
           <rect x="116" y="120" width="68" height="52" rx="8" fill="rgba(255,255,255,.12)" stroke="#e8622c" stroke-width="2"/>
           <text x="150" y="150" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">MOLLE</text>`
        : `<path d="M105 64 Q150 22 195 64" fill="none" stroke="#222" stroke-width="10" stroke-linecap="round"/>
           <rect x="88" y="60" width="124" height="152" rx="24" fill="${col}" stroke="#15221e" stroke-width="3"/>
           <path d="M104 66 L196 66 L190 96 Q150 108 110 96 Z" fill="rgba(0,0,0,.22)"/>
           <rect x="108" y="118" width="84" height="74" rx="10" fill="rgba(0,0,0,.18)" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
           <path d="M118 132 H182 M118 145 H182 M118 158 H182" stroke="#e8622c" stroke-width="2.5" stroke-dasharray="5 4"/>
           <path d="M76 92 Q64 140 78 186" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="round"/>
           <path d="M224 92 Q236 140 222 186" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="round"/>
           ${view === 2 ? '<circle cx="238" cy="54" r="26" fill="#e8622c" opacity=".2"/><path d="M220 200 L268 40" stroke="#e8622c" stroke-width="2" stroke-dasharray="4 5"/>' : ""}`;
    } else if (isWear) {
      body = `<path d="M104 66 L130 46 Q150 58 170 46 L196 66 L232 118 L210 132 L198 112 L198 210 L102 210 L102 112 L90 132 L68 118 Z" fill="${col}" stroke="#15221e" stroke-width="3" stroke-linejoin="round"/>
        <path d="M150 58 V210" stroke="#e8622c" stroke-width="3"/>
        <path d="M116 128 H138 M162 128 H184" stroke="#15221e" stroke-width="4" stroke-linecap="round"/>
        <path d="M126 48 Q150 20 174 48" fill="${col}" stroke="#15221e" stroke-width="3"/>
        ${view === 1 ? '<rect x="118" y="150" width="64" height="32" rx="4" fill="rgba(255,255,255,.14)"/><text x="150" y="171" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">3L SHELL</text>' : ""}`;
    } else {
      body = `<rect x="96" y="72" width="108" height="132" rx="26" fill="${col}" stroke="#15221e" stroke-width="3"/>
        <rect x="120" y="44" width="60" height="32" rx="8" fill="#26352f" stroke="#15221e" stroke-width="3"/>
        <path d="M112 108 H188 M112 126 H188 M112 144 H188" stroke="#e8622c" stroke-width="3" stroke-dasharray="8 5"/>
        ${view === 2 ? '<path d="M70 60 L230 210" stroke="#e8622c" stroke-width="2" stroke-dasharray="4 4"/>' : ""}`;
    }
    return `<svg viewBox="0 0 300 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(item.title)}">
      <circle cx="150" cy="130" r="108" fill="rgba(232,98,44,.10)"/>
      <line x1="20" y1="216" x2="280" y2="216" stroke="rgba(20,36,32,.2)" stroke-width="2"/>
      ${body}
    </svg>`;
  }

  // Persistent state
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch (_) { saved = {}; }
  // Restore mutable stock from saved SKU overrides if present
  if (saved.stockOverrides) {
    cfg.items.forEach(p => p.skus.forEach(s => {
      if (Object.prototype.hasOwnProperty.call(saved.stockOverrides, s.skuId)) s.stock = saved.stockOverrides[s.skuId];
    }));
  }
  const state = {
    query: "", category: "all", waterproof: "all", sort: "default", inStockOnly: false,
    role: saved.role === "member" ? "member" : "guest",
    cart: Array.isArray(saved.cart) ? saved.cart : [],
    couponCode: saved.couponCode || "",
    shippingMethod: saved.shippingMethod || "standard",
    insurancePlan: saved.insurancePlan || "none",
    orders: Array.isArray(saved.orders) ? saved.orders : [],
    activeId: null, activeSkuId: null, galleryView: 0
  };

  function persist() {
    const stockOverrides = {};
    cfg.items.forEach(p => p.skus.forEach(s => { stockOverrides[s.skuId] = s.stock; }));
    localStorage.setItem(LS_KEY, JSON.stringify({
      role: state.role, cart: state.cart, couponCode: state.couponCode,
      shippingMethod: state.shippingMethod, insurancePlan: state.insurancePlan,
      orders: state.orders, stockOverrides
    }));
  }

  document.title = cfg.brand + " · " + cfg.brandSub;
  document.getElementById("brand-name").textContent = cfg.brand;
  document.getElementById("hero-title").textContent = cfg.heroTitle;
  document.getElementById("hero-desc").textContent = cfg.heroDesc;
  document.getElementById("hero-art").innerHTML = productArtSVG(cfg.items[0], cfg.items[0].skus[0].color, 2);

  const catSel = document.getElementById("category-filter");
  cfg.categories.forEach(c => catSel.add(new Option(c, c)));

  function liveCartLines() {
    const out = [];
    for (const line of state.cart) {
      const item = cfg.items.find(i => i.id === line.productId);
      if (!item) continue;
      const sku = C.findSku(item, line.skuId);
      if (!sku) continue;
      out.push({ item, sku, qty: line.qty, line });
    }
    return out;
  }

  function currentTotals() {
    const lines = liveCartLines().map(l => ({ skuId: l.sku.skuId, unitPriceCents: l.sku.price * 100, qty: l.qty, weightGrams: l.sku.weight }));
    return C.calcTotals(lines, { role: state.role, couponCode: state.couponCode, shippingMethod: state.shippingMethod, insurancePlan: state.insurancePlan });
  }

  function updateBadges() {
    document.getElementById("cart-count").textContent = state.cart.reduce((s, l) => s + l.qty, 0);
    document.getElementById("order-badge").textContent = state.orders.length;
    const rb = document.getElementById("role-toggle");
    rb.textContent = state.role === "member" ? "★ 机能会员 (95折)" : "访客（点击开通会员）";
    rb.classList.toggle("member", state.role === "member");
  }

  function cardHTML(item) {
    return `<article class="card" data-id="${esc(item.id)}">
      <div class="card-art" data-open="${esc(item.id)}" style="cursor:pointer">
        <span class="tag-corner">${esc(item.category)}</span>
        <span class="tag-wp">${esc(item.waterproof)}</span>
        ${productArtSVG(item, item.skus[0].color, 0)}
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(item.title)}</h3>
        <div class="meta">${esc(item.material)} · ⭐ ${item.rating.toFixed(1)}<br>${esc(item.tagline)}</div>
        <div class="price-row">
          <span class="price">${yuan(item.price * 100)}<small> 起</small></span>
          <button class="btn accent detail-btn" data-id="${esc(item.id)}" type="button">查看详情</button>
        </div>
      </div>
    </article>`;
  }

  function bindCardClicks() {
    document.querySelectorAll(".detail-btn").forEach(b => b.onclick = () => showDetail(b.dataset.id));
    document.querySelectorAll(".card-art[data-open]").forEach(el => el.onclick = () => showDetail(el.dataset.open));
  }

  function renderFeatured() {
    document.getElementById("featured-grid").innerHTML = cfg.items.filter(i => i.featured).map(cardHTML).join("");
    bindCardClicks();
  }

  function renderList() {
    const list = C.filterItems(cfg.items, state);
    document.getElementById("list-grid").innerHTML = list.map(cardHTML).join("");
    document.getElementById("result-count").textContent = `共 ${list.length} 件装备`;
    document.getElementById("empty-tip").classList.toggle("hidden", list.length > 0);
    bindCardClicks();
  }

  function showDetail(id) {
    const item = cfg.items.find(i => i.id === id);
    if (!item) return;
    state.activeId = id;
    state.activeSkuId = item.skus[0].skuId;
    state.galleryView = 0;
    renderDetail();
    showView("detail");
  }

  function renderDetail() {
    const item = cfg.items.find(i => i.id === state.activeId);
    if (!item) return;
    const sku = C.findSku(item, state.activeSkuId);
    state.activeSkuId = sku.skuId;
    const memberPrice = state.role === "member" ? Math.floor(sku.price * 100 * 0.95) : sku.price * 100;
    document.getElementById("detail-container").innerHTML = `
      <div class="gallery">
        <div class="gallery-main" id="gallery-main">${productArtSVG(item, sku.color, state.galleryView)}</div>
        <div class="gallery-thumbs">
          <button type="button" class="thumb-btn ${state.galleryView === 0 ? "active" : ""}" data-view="0">主视图</button>
          <button type="button" class="thumb-btn ${state.galleryView === 1 ? "active" : ""}" data-view="1">材质细节</button>
          <button type="button" class="thumb-btn ${state.galleryView === 2 ? "active" : ""}" data-view="2">场景挂载</button>
        </div>
      </div>
      <div class="detail-info">
        <div class="meta">${esc(item.category)} · 货号 ${esc(item.id)} · 评分 ⭐ ${item.rating.toFixed(1)}</div>
        <h2 style="margin:4px 0 8px">${esc(item.title)}</h2>
        <p class="meta" style="font-size:14px">${esc(item.tagline)}</p>
        <div class="price-row" style="justify-content:flex-start;gap:12px;margin:8px 0">
          <span class="price" id="detail-price">${yuan(memberPrice)}</span>
          ${state.role === "member" ? `<small style="text-decoration:line-through;color:#999">${yuan(sku.price * 100)}</small>` : ""}
        </div>
        <div style="font-weight:700;font-size:13px;margin-top:10px">选择 SKU 规格（颜色 / 容量 / 尺码）</div>
        <div class="sku-list" id="sku-list">
          ${item.skus.map(s => `<button type="button" class="sku-chip ${s.skuId === sku.skuId ? "active" : ""} ${s.stock === 0 ? "out" : ""}" data-sku="${esc(s.skuId)}" ${s.stock === 0 ? "disabled" : ""}>
            ${esc(s.label)} · ${yuan(s.price * 100)}<br><small>${s.stock > 0 ? "库存 " + s.stock + " 件" : "暂时缺货"}</small></button>`).join("")}
        </div>
        <div class="meta" id="sku-stock-info">当前选中：${esc(sku.label)} · 单件重量 ${sku.weight}g · 现货库存 ${sku.stock} 件</div>
        <div class="tags">${(item.envs || []).concat(item.mounts || []).map(t => `<span>${esc(t)}</span>`).join("")}</div>
        <table class="spec-table">
          <tr><td>防水等级</td><td>${esc(item.waterproof)}</td></tr>
          <tr><td>主体材质</td><td>${esc(item.material)}</td></tr>
          <tr><td>SKU 重量</td><td>${sku.weight} g</td></tr>
          <tr><td>当前库存</td><td>${sku.stock} 件</td></tr>
        </table>
        <p style="line-height:1.8;font-size:14px;color:#33433c">${esc(item.desc)}</p>
        <div class="detail-actions">
          <button class="btn accent" id="add-cart-btn" type="button" ${sku.stock === 0 ? "disabled" : ""}>加入购物袋</button>
          <button class="btn" id="open-booking" type="button" ${sku.stock === 0 ? "disabled" : ""}>立即购买</button>
        </div>
      </div>`;

    document.querySelectorAll(".thumb-btn").forEach(b => b.onclick = () => {
      state.galleryView = Number(b.dataset.view);
      renderDetail();
    });
    document.querySelectorAll(".sku-chip").forEach(b => b.onclick = () => {
      state.activeSkuId = b.dataset.sku;
      renderDetail();
    });
    document.getElementById("add-cart-btn").onclick = () => addToCart(item.id, sku.skuId, 1, true);
    document.getElementById("open-booking").onclick = () => {
      const added = addToCart(item.id, sku.skuId, 1, false);
      if (added) openModal();
    };
  }

  function addToCart(productId, skuId, qty, openDrawerAfter) {
    const item = cfg.items.find(i => i.id === productId);
    const sku = item && C.findSku(item, skuId);
    if (!item || !sku || sku.stock <= 0) { showToast("该 SKU 暂无库存"); return false; }
    const existing = state.cart.find(l => l.skuId === skuId);
    const curQty = existing ? existing.qty : 0;
    const res = C.clampQty(curQty + qty, sku.stock);
    if (res.qty <= curQty) { showToast("已达到该 SKU 可购买库存上限"); return false; }
    if (existing) existing.qty = res.qty; else state.cart.push({ productId, skuId, qty: res.qty });
    if (res.clamped) showToast(`已按库存上限调整购买数量（最多 ${res.qty} 件）`);
    else showToast(`已加入购物袋：${sku.label}`);
    persist();
    updateBadges();
    renderCart();
    if (openDrawerAfter) openCart();
    return true;
  }

  function renderCart() {
    const lines = liveCartLines();
    const box = document.getElementById("cart-items");
    if (!lines.length) box.innerHTML = '<p class="empty" style="padding:20px">购物袋为空，去挑选装备吧。</p>';
    else {
      box.innerHTML = lines.map(l => `<div class="cart-line" data-sku="${esc(l.sku.skuId)}">
        <div><strong>${esc(l.item.title)}</strong><div class="sku-meta">${esc(l.sku.label)} · ${yuan(l.sku.price * 100)}/件</div></div>
        <div class="qty-ctrl">
          <button type="button" class="qty-dec" data-sku="${esc(l.sku.skuId)}" aria-label="减少数量">−</button>
          <span class="qty-val">${l.qty}</span>
          <button type="button" class="qty-inc" data-sku="${esc(l.sku.skuId)}" aria-label="增加数量">+</button>
          <button type="button" class="link-btn qty-rm" data-sku="${esc(l.sku.skuId)}">移除</button>
        </div>
      </div>`).join("");
    }
    box.querySelectorAll(".qty-dec").forEach(b => b.onclick = () => changeQty(b.dataset.sku, -1));
    box.querySelectorAll(".qty-inc").forEach(b => b.onclick = () => changeQty(b.dataset.sku, 1));
    box.querySelectorAll(".qty-rm").forEach(b => b.onclick = () => {
      state.cart = state.cart.filter(l => l.skuId !== b.dataset.sku);
      persist(); updateBadges(); renderCart();
    });

    const t = currentTotals();
    document.getElementById("shipping-select").value = state.shippingMethod;
    document.getElementById("insurance-select").value = state.insurancePlan;
    document.getElementById("coupon-input").value = state.couponCode || "";
    const msg = document.getElementById("coupon-msg");
    if (state.couponCode) {
      msg.textContent = t.coupon.valid ? t.coupon.reason : t.coupon.reason;
      msg.className = "coupon-msg " + (t.coupon.valid ? "ok" : "err");
    } else { msg.textContent = state.role === "guest" ? "提示：切换「机能会员」可享 95 折及专属券" : "会员已享全场 95 折"; msg.className = "coupon-msg"; }

    document.getElementById("totals-box").innerHTML = `
      <div class="row"><span>商品原价小计</span><span id="t-subtotal">${yuan(t.goodsSubtotalCents)}</span></div>
      <div class="row"><span>会员 95 折减免</span><span>-${yuan(t.storeDiscountCents)}</span></div>
      <div class="row"><span>优惠券抵扣</span><span id="t-coupon">-${yuan(t.couponDiscountCents)}</span></div>
      <div class="row"><span>运费（计费重量 ${t.chargeableWeightGrams}g）</span><span id="t-shipping">${yuan(t.shippingFeeCents)}</span></div>
      ${t.shippingDiscountCents ? `<div class="row"><span>满额免邮减免</span><span>-${yuan(t.shippingDiscountCents)}</span></div>` : ""}
      <div class="row"><span>保价服务费</span><span id="t-insurance">${yuan(t.insuranceFeeCents)}</span></div>
      <div class="row grand"><span>应付总额</span><span id="t-total">${yuan(t.totalCents)}</span></div>`;
    document.getElementById("checkout-btn").disabled = lines.length === 0;
  }

  function changeQty(skuId, delta) {
    const line = state.cart.find(l => l.skuId === skuId);
    if (!line) return;
    let target = line.qty + delta;
    if (target <= 0) {
      state.cart = state.cart.filter(l => l.skuId !== skuId);
    } else {
      const item = cfg.items.find(i => i.id === line.productId);
      const sku = C.findSku(item, skuId);
      const r = C.clampQty(target, sku.stock);
      if (r.clamped) showToast(`库存有限，该 SKU 最多可购 ${r.qty} 件`);
      line.qty = r.qty;
    }
    persist(); updateBadges(); renderCart();
  }

  const STATUS_LABELS = { pending_payment: "待付款", paid: "已支付/待发货", shipped: "已发货", completed: "已完成", cancelled: "已取消" };

  function renderOrders() {
    const box = document.getElementById("orders-list");
    if (!state.orders.length) {
      box.innerHTML = '<p class="empty">暂无订单，去「全部装备」下单体验完整履约流程。</p>';
      return;
    }
    box.innerHTML = state.orders.map(o => {
      const t = o.totals;
      const nextBtns = [];
      if (o.status === "pending_payment") {
        nextBtns.push(`<button class="btn sm accent act-btn" data-act="pay" data-oid="${esc(o.id)}" type="button">模拟支付</button>`);
        nextBtns.push(`<button class="btn sm act-btn" data-act="cancel" data-oid="${esc(o.id)}" type="button">取消订单</button>`);
      } else if (o.status === "paid") {
        nextBtns.push(`<button class="btn sm accent act-btn" data-act="ship" data-oid="${esc(o.id)}" type="button">模拟发货</button>`);
        nextBtns.push(`<button class="btn sm act-btn" data-act="cancel" data-oid="${esc(o.id)}" type="button">取消订单</button>`);
      } else if (o.status === "shipped") {
        nextBtns.push(`<button class="btn sm accent act-btn" data-act="complete" data-oid="${esc(o.id)}" type="button">确认收货</button>`);
      }
      return `<div class="order-item" data-oid="${esc(o.id)}">
        <div class="order-head">
          <div><strong>订单号 ${esc(o.id)}</strong> · <span class="meta">${esc(o.name)} / ${esc(o.phone)}</span></div>
          <span class="status-pill ${esc(o.status)}">${STATUS_LABELS[o.status] || o.status}</span>
        </div>
        <div class="order-lines">${o.items.map(it => `• ${esc(it.name)}（${esc(it.skuLabel)}）× ${it.qty} — ${yuan(it.unitPriceCents * it.qty)}`).join("<br>")}</div>
        <div class="meta" style="margin:6px 0">配送：${o.shippingMethod === "express" ? "顺丰特快" : "标准快递"} · 保价：${o.insurancePlan} · 券：${esc(o.couponCode || "无")} · 收货地址：${esc(o.address)}</div>
        ${o.trackingNo ? `<div class="meta" style="margin:4px 0">运单号：${esc(o.trackingNo)} · 物流节点 ${o.logisticsNode}/4</div>` : ""}
        <div class="price-row" style="justify-content:flex-end"><span class="meta">累计优惠 ${yuan(t.savingsCents)}</span><span class="price">${yuan(t.totalCents)}</span></div>
        <ul class="timeline">${(o.timeline || []).map(ev => `<li>${esc(ev.label)}（${esc(String(ev.at).slice(0, 19).replace("T", " "))}）</li>`).join("")}</ul>
        <div class="order-actions">${nextBtns.join("") || '<span class="meta">该订单已流转至终态</span>'}</div>
      </div>`;
    }).join("");

    box.querySelectorAll(".act-btn").forEach(b => b.onclick = () => {
      const o = state.orders.find(x => x.id === b.dataset.oid);
      if (!o) return;
      const res = C.transitionOrder(o, b.dataset.act);
      if (!res.ok) { showToast(res.error); return; }
      if (o.status !== "cancelled" && res.order.status === "cancelled") {
        o.items.forEach(it => {
          const p = cfg.items.find(x => x.id === it.productId);
          const sku = p && C.findSku(p, it.skuId);
          if (sku) sku.stock += it.qty;
        });
      }
      state.orders = state.orders.map(x => x.id === o.id ? res.order : x);
      persist(); updateBadges(); renderOrders(); renderFeatured(); renderList();
      showToast("订单状态已更新：" + (STATUS_LABELS[res.order.status] || res.order.status));
    });
  }

  function showView(name) {
    document.querySelectorAll(".view").forEach(v => v.classList.add("hidden"));
    const target = document.getElementById("view-" + name);
    if (target) target.classList.remove("hidden");
    if (name === "list") renderList();
    if (name === "orders") renderOrders();
    window.__VIEW__ = name;
    window.scrollTo(0, 0);
  }

  function openCart() {
    renderCart();
    document.getElementById("cart-drawer").classList.remove("hidden");
    document.getElementById("cart-backdrop").classList.remove("hidden");
  }
  function closeCart() {
    document.getElementById("cart-drawer").classList.add("hidden");
    document.getElementById("cart-backdrop").classList.add("hidden");
  }

  function openModal() {
    const t = currentTotals();
    if (!liveCartLines().length) { showToast("购物袋为空，请先添加商品"); return; }
    closeCart();    document.getElementById("form-error").textContent = "";
    document.querySelectorAll("#booking-form input").forEach(i => i.removeAttribute("aria-invalid"));
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const dEl = document.getElementById("bk-date");
    if (!dEl.value) dEl.value = tomorrow;
    dEl.min = today;
    document.getElementById("modal-summary").innerHTML = `共 ${liveCartLines().reduce((s, l) => s + l.qty, 0)} 件商品 · 当前身份：${state.role === "member" ? "机能会员" : "访客"} · 应付合计 <strong>${yuan(t.totalCents)}</strong>（已含会员折扣、优惠券、运费与保价）`;
    document.getElementById("modal").classList.remove("hidden");
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  document.querySelectorAll("[data-route]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); showView(a.dataset.route); }));
  document.getElementById("hero-cta").onclick = () => showView("list");
  document.getElementById("hero-compare").onclick = () => {
    showToast(state.role === "member" ? "您已是机能会员：全场95折 + 专属券 MEMBER300" : "点击右上角「访客」按钮即可切换机能会员体验 95 折");
  };
  document.getElementById("back-list").onclick = () => showView("list");
  document.getElementById("close-modal").onclick = () => document.getElementById("modal").classList.add("hidden");
  document.getElementById("cart-open-btn").onclick = openCart;
  document.getElementById("cart-close-btn").onclick = closeCart;
  document.getElementById("cart-backdrop").onclick = closeCart;
  document.getElementById("checkout-btn").onclick = openModal;

  document.getElementById("role-toggle").onclick = () => {
    state.role = state.role === "member" ? "guest" : "member";
    if (state.couponCode) {
      const t = currentTotals();
      if (!t.coupon.valid) { showToast("已切换身份：当前优惠券不再满足条件"); }
    }
    persist(); updateBadges(); renderCart(); renderFeatured(); renderList();
    if (!document.getElementById("view-detail").classList.contains("hidden")) renderDetail();
    showToast(state.role === "member" ? "已切换为机能会员，享 95 折专属价" : "已切换为访客身份");
  };

  document.getElementById("search-input").oninput = e => { state.query = e.target.value; renderList(); };
  catSel.onchange = e => { state.category = e.target.value; renderList(); };
  document.getElementById("waterproof-filter").onchange = e => { state.waterproof = e.target.value; renderList(); };
  document.getElementById("sort-select").onchange = e => { state.sort = e.target.value; renderList(); };
  document.getElementById("stock-only").onchange = e => { state.inStockOnly = e.target.checked; renderList(); };
  document.getElementById("reset-filters").onclick = () => {
    state.query = ""; state.category = "all"; state.waterproof = "all"; state.sort = "default"; state.inStockOnly = false;
    document.getElementById("search-input").value = "";
    catSel.value = "all";
    document.getElementById("waterproof-filter").value = "all";
    document.getElementById("sort-select").value = "default";
    document.getElementById("stock-only").checked = false;
    renderList();
  };

  document.getElementById("apply-coupon-btn").onclick = () => {
    const code = document.getElementById("coupon-input").value.trim().toUpperCase();
    state.couponCode = code;
    persist(); renderCart();
    const t = currentTotals();
    showToast(t.coupon.valid ? `券已生效：${t.coupon.reason}` : `券未生效：${t.coupon.reason}`);
  };
  document.getElementById("shipping-select").onchange = e => { state.shippingMethod = e.target.value; persist(); renderCart(); };
  document.getElementById("insurance-select").onchange = e => { state.insurancePlan = e.target.value; persist(); renderCart(); };

  document.getElementById("booking-form").onsubmit = e => {
    e.preventDefault();
    const lines = liveCartLines();
    if (!lines.length) { document.getElementById("form-error").textContent = "购物袋为空"; return; }
    const firstQty = lines[0].qty;
    const form = {
      name: document.getElementById("bk-name").value,
      phone: document.getElementById("bk-phone").value,
      address: document.getElementById("bk-address").value,
      date: document.getElementById("bk-date").value,
      qty: document.getElementById("bk-qty").value || firstQty
    };
    const today = new Date().toISOString().slice(0, 10);
    const v = C.validateBooking(form, today);
    const errEl = document.getElementById("form-error");
    document.querySelectorAll("#booking-form input").forEach(inp => {
      const key = inp.id.replace("bk-", "");
      if (v.errors[key]) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid");
    });
    if (!v.valid) { errEl.textContent = Object.values(v.errors).join("；"); return; }

    // Re-verify stock before placing order
    for (const l of lines) {
      if (l.qty > l.sku.stock) { errEl.textContent = `${l.sku.label} 库存不足（仅剩 ${l.sku.stock} 件）`; return; }
    }
    const t = currentTotals();
    const orderId = "KL" + Date.now().toString().slice(-8) + String(state.orders.length + 1).padStart(2, "0");
    const itemsSnapshot = lines.map(l => ({ productId: l.item.id, skuId: l.sku.skuId, name: l.item.title, skuLabel: l.sku.label, unitPriceCents: l.sku.price * 100, qty: l.qty }));
    const order = {
      id: orderId, createdAt: new Date().toISOString(), role: state.role,
      items: itemsSnapshot, totals: t, couponCode: t.coupon.valid ? t.coupon.code : null,
      shippingMethod: state.shippingMethod, insurancePlan: state.insurancePlan,
      name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), date: form.date,
      status: "pending_payment", logisticsNode: 0, trackingNo: null, cancelReason: null,
      timeline: [{ status: "pending_payment", label: "订单已创建，待支付", at: new Date().toISOString() }]
    };
    itemsSnapshot.forEach(it => {
      const p = cfg.items.find(x => x.id === it.productId);
      const sku = C.findSku(p, it.skuId);
      sku.stock = Math.max(0, sku.stock - it.qty);
    });
    state.orders.unshift(order);
    state.cart = [];
    state.couponCode = "";
    persist(); updateBadges(); renderCart();
    document.getElementById("modal").classList.add("hidden");
    showToast("下单成功！订单已进入待付款状态");
    renderFeatured(); renderList();
    showView("orders");
  };

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeCart();
      document.getElementById("modal").classList.add("hidden");
    }
  });

  updateBadges();
  renderFeatured();
  renderCart();
  window.__APP_STATE__ = state;
})();
