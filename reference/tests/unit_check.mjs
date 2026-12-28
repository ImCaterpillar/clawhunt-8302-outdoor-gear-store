#!/usr/bin/env node
/* Pure Node unit & integrity tests for KESTREL LAB Store. Zero npm dependencies. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const refRoot = path.resolve(__dirname, "..");
const pkgRoot = path.resolve(refRoot, "..");
const evDir = path.join(pkgRoot, "evidence");
fs.mkdirSync(evDir, { recursive: true });

let passed = 0, failed = 0;
const lines = [];
function log(s) { lines.push(s); console.log(s); }
function check(name, fn) {
  try { fn(); passed++; log(`[PASS] ${name}`); }
  catch (e) { failed++; log(`[FAIL] ${name} -> ${e.message}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || "assertion failed"); }

log("=== KESTREL LAB core unit_check.mjs ===");
log(`Time: ${new Date().toISOString()} | Node ${process.version} | ${process.platform} ${process.arch}`);

check("Runtime JS syntax valid (node --check)", () => {
  for (const f of ["config.js", "core.js", "app.js"]) {
    execFileSync(process.execPath, ["--check", path.join(refRoot, "js", f)]);
  }
});

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(refRoot, "js", "config.js"), "utf8"), sandbox);
const cfg = sandbox.window.SITE_CONFIG;
const C = require(path.join(refRoot, "js", "core.js"));

check("Catalog dataset scale and SKU structure (12 products, 6 categories, SKUs)", () => {
  assert(cfg.items.length >= 12, "fewer than 12 products");
  assert(cfg.categories.length === 6, "expected 6 categories");
  for (const p of cfg.items) {
    assert(Array.isArray(p.skus) && p.skus.length >= 1, `no skus for ${p.id}`);
    for (const s of p.skus) {
      assert(Number.isInteger(s.price) && s.price > 0, "non-integer sku price");
      assert(Number.isInteger(s.weight) && s.weight > 0, "invalid sku weight");
      assert(Number.isInteger(s.stock) && s.stock >= 0, "invalid sku stock");
    }
  }
});

check("Zero external CDN references in HTML/CSS/JS", () => {
  for (const rel of ["index.html", "styles.css", "js/app.js", "js/config.js", "js/core.js"]) {
    const txt = fs.readFileSync(path.join(refRoot, rel), "utf8");
    assert(!/<script[^>]+src=["']https?:\/\//i.test(txt), `external script in ${rel}`);
    assert(!/<link[^>]+href=["']https?:\/\//i.test(txt), `external stylesheet in ${rel}`);
    assert(!/url\(\s*["']?https?:\/\//i.test(txt), `external css url in ${rel}`);
  }
});

check("filterItems multi-filter determinism and price sort", () => {
  const f = { category: "机能背包", query: "VX21", waterproof: "all", sort: "price-asc", inStockOnly: true };
  const r1 = C.filterItems(cfg.items, f).map(x => x.id);
  const r2 = C.filterItems(cfg.items, f).map(x => x.id);
  assert(JSON.stringify(r1) === JSON.stringify(r2), "non-deterministic filter");
  assert(r1.length === 1 && r1[0] === "KL-BP01", `unexpected filter result ${r1}`);
  const sortedAsc = C.filterItems(cfg.items, { sort: "price-asc" }).map(x => x.price);
  for (let i = 1; i < sortedAsc.length; i++) assert(sortedAsc[i] >= sortedAsc[i - 1], "not sorted asc");
});

check("validateBooking boundary validation (phone, date, qty, address)", () => {
  assert(C.validateBooking({ name: "张", phone: "123", date: "2020-01-01", qty: 0, address: "短" }, "2026-01-01").valid === false, "should reject");
  assert(C.validateBooking({ name: "林岚", phone: "13800138000", date: "2026-12-30", qty: 2, address: "浙江省杭州市西湖区文三路 100 号" }, "2026-12-29").valid === true, "should accept valid");
});

check("SKU stock clamping never exceeds stock or 20", () => {
  assert(C.clampQty(50, 7).qty === 7 && C.clampQty(50, 7).clamped, "should clamp to stock 7");
  assert(C.clampQty(30, 50).qty === 20, "should cap at 20");
  assert(C.clampQty(2, 0).qty === 0, "out-of-stock must clamp to 0");
});

check("Coupons: WELCOME100 threshold, MEMBER300 role gate, TRAIL9 cap 500", () => {
  assert(C.checkCoupon("WELCOME100", 79000, "guest").valid === false, "below 80000 must fail");
  assert(C.checkCoupon("WELCOME100", 80000, "guest").discountCents === 10000, "100 off");
  assert(C.checkCoupon("MEMBER300", 250000, "guest").valid === false, "guest cannot use member coupon");
  assert(C.checkCoupon("MEMBER300", 200000, "member").discountCents === 30000, "member 300 off");
  assert(C.checkCoupon("TRAIL9", 800000, "member").discountCents === 50000, "TRAIL9 discount capped at 50000 cents");
  assert(C.checkCoupon("BOGUS", 200000, "member").valid === false, "unknown coupon invalid");
});

check("Totals: member 5% discount + shipping weight steps + free shipping + full insurance identity", () => {
  const lines = [
    { skuId: "A", unitPriceCents: 129000, qty: 2, weightGrams: 1180 },
    { skuId: "B", unitPriceCents: 46900, qty: 1, weightGrams: 380 }
  ];
  // goods = 304900; member discount = 304900 - floor(304900*0.95)=15245; after=289655
  // WELCOME100 needs >=80000 -> -10000 => afterDiscountGoods=279655 (<29900? no 279655 > 29900 so free standard ship!)
  const t = C.calcTotals(lines, { role: "member", couponCode: "WELCOME100", shippingMethod: "standard", insurancePlan: "full" });
  assert(t.goodsSubtotalCents === 304900, `goods subtotal ${t.goodsSubtotalCents}`);
  assert(t.storeDiscountCents === 15245, `store discount ${t.storeDiscountCents}`);
  assert(t.afterStoreDiscountCents === 289655, `after store ${t.afterStoreDiscountCents}`);
  assert(t.couponDiscountCents === 10000, `coupon ${t.couponDiscountCents}`);
  assert(t.afterDiscountGoodsCents === 279655, `after discount goods ${t.afterDiscountGoodsCents}`);
  assert(t.chargeableWeightGrams === 2740 && t.extraWeightSteps === 2, `weight steps ${t.extraWeightSteps}`);
  assert(t.shippingFeeCents === 0 && t.shippingDiscountCents === 2000, `shipping free ${t.shippingFeeCents}`);
  assert(t.insuranceFeeCents === 5600, `full insurance ceil to yuan: ${t.insuranceFeeCents}`);
  assert(t.totalCents === t.afterDiscountGoodsCents + t.shippingFeeCents + t.insuranceFeeCents, "total identity broken");
  assert(Number.isFinite(t.totalCents), "non-finite total");
});

check("Totals: express not free, small order pays standard shipping, empty cart = 0", () => {
  const lines = [{ skuId: "A", unitPriceCents: 12800, qty: 1, weightGrams: 120 }];
  const std = C.calcTotals(lines, { role: "guest", shippingMethod: "standard", insurancePlan: "basic" });
  assert(std.shippingFeeCents === 1200 && std.totalCents === 12800 + 1200 + 800, "small standard shipping wrong");
  const exp = C.calcTotals(lines, { role: "guest", shippingMethod: "express", insurancePlan: "none" });
  assert(exp.shippingFeeCents === 2200, "express shipping wrong");
  const empty = C.calcTotals([], { role: "member", couponCode: "WELCOME100", shippingMethod: "standard", insurancePlan: "full" });
  assert(empty.totalCents === 0 && empty.shippingFeeCents === 0 && empty.insuranceFeeCents === 0, "empty cart must cost 0");
});

check("Order fulfillment state machine and illegal transition rejection", () => {
  const base = { id: "KLTEST01", status: "pending_payment", timeline: [] };
  const bad = C.transitionOrder(base, "complete", "2026-12-29T00:00:00Z");
  assert(bad.ok === false && bad.order.status === "pending_payment", "pending_payment -> complete must be rejected");
  const s1 = C.transitionOrder(base, "pay", "2026-12-29T00:01:00Z");
  assert(s1.ok && s1.order.status === "paid", "pay failed");
  const s2 = C.transitionOrder(s1.order, "ship", "2026-12-29T01:00:00Z");
  assert(s2.ok && s2.order.status === "shipped" && !!s2.order.trackingNo, "ship failed");
  const s3 = C.transitionOrder(s2.order, "complete", "2026-12-29T12:00:00Z");
  assert(s3.ok && s3.order.status === "completed" && s3.order.timeline.length === 3, "complete failed");
  const cancel = C.transitionOrder(base, "cancel", "2026-12-29T00:05:00Z");
  assert(cancel.ok && cancel.order.status === "cancelled", "cancel from pending_payment failed");
});

log(`Summary: ${passed} passed, ${failed} failed`);
fs.writeFileSync(path.join(evDir, "unit_check.log"), lines.join("\n") + "\n", "utf8");
process.exit(failed === 0 ? 0 : 1);
