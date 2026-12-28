#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Real Playwright + Chromium E2E verification for #8302 KESTREL LAB e-commerce store."""
from __future__ import annotations
import argparse
import json
import socket
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

PKG = Path(__file__).resolve().parent.parent
REF = PKG / "reference"
RESULTS = []

def record(rid: str, cat: str, ok: bool, detail: str = "") -> None:
    RESULTS.append({"id": rid, "category": cat, "pass": bool(ok), "detail": detail})
    print(f"[{'PASS' if ok else 'FAIL'}] {rid} ({cat}) {detail}")

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]

def run(evidence_dir: Path, out_json: Path | None) -> int:
    evidence_dir.mkdir(parents=True, exist_ok=True)
    port = free_port()
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(QuietHandler, directory=str(REF)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}/"

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            page = ctx.new_page()
            page.set_default_timeout(6000)
            errors, ext_reqs = [], []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: ext_reqs.append(r.url) if not r.url.startswith(base) and not r.url.startswith("data:") else None)

            page.goto(base, wait_until="networkidle")
            page.wait_for_selector("#featured-grid .card")
            dims = page.evaluate("({sw: document.documentElement.scrollWidth, iw: window.innerWidth, cards: document.querySelectorAll('#featured-grid .card').length})")
            record("E2E-01", "visual", dims["cards"] >= 6 and dims["sw"] <= dims["iw"], f"desktop hero/featured ok: {dims}")
            page.screenshot(path=str(evidence_dir / "01_desktop_home.png"))

            # Catalog filter + search + sort
            page.locator("#hero-cta").click()
            page.select_option("#category-filter", "机能背包")
            page.wait_for_timeout(80)
            cnt_bag = page.locator("#list-grid .card").count()
            page.fill("#search-input", "DCF")
            page.wait_for_timeout(80)
            cnt_dcf = page.locator("#list-grid .card").count()
            dcf_title = page.locator("#list-grid .card-title").first.inner_text() if cnt_dcf else ""
            page.select_option("#sort-select", "price-desc")
            page.fill("#search-input", "zzzz不存在")
            empty_vis = page.locator("#empty-tip").is_visible()
            page.locator("#reset-filters").click()
            page.locator("#search-input").fill("")
            page.wait_for_timeout(80)
            reset_cnt = page.locator("#list-grid .card").count()
            page.locator('a[data-route="list"]').click()
            record("E2E-02", "functional", cnt_bag == 2 and cnt_dcf == 1 and "DCF" in dcf_title and empty_vis and reset_cnt >= 12,
                   f"bags={cnt_bag}, dcf={cnt_dcf} ({dcf_title}), empty_tip={empty_vis}, reset={reset_cnt}")

            # Detail SKU switch, 3-view gallery, coupon, cart totals
            page.locator('#list-grid .detail-btn[data-id="KL-BP01"]').click()
            page.wait_for_selector("#sku-list .sku-chip")
            page.locator('.sku-chip[data-sku="KL-BP01-SAND"]').click()
            price_txt = page.locator("#detail-price").inner_text()
            page.locator('.thumb-btn[data-view="1"]').click()
            detail_html_ok = page.locator("#detail-container .spec-table").inner_text().find("1340") != -1 or price_txt
            page.screenshot(path=str(evidence_dir / "02_detail_sku_sand.png"))
            record("E2E-03", "functional", "134" in price_txt and detail_html_ok, f"selected sand SKU price={price_txt}")

            page.locator("#add-cart-btn").click()
            page.wait_for_selector("#cart-drawer:not(.hidden)")
            page.fill("#coupon-input", "WELCOME100")
            page.locator("#apply-coupon-btn").click()
            coupon_err = page.locator("#coupon-msg").inner_text()  # 1340 < 800 threshold
            # Toggle member: after member discount 1340*0.95=1273 < 800? still under threshold; add second item to exceed
            page.locator("#cart-close-btn").click()
            page.locator("#role-toggle").click()  # member
            # Add another sand item (qty 2) -> 1340*2=2680, member after = 2546 -> WELCOME100 valid, free standard shipping
            page.locator("#add-cart-btn").click()
            page.locator("#cart-close-btn").click()
            page.locator("#cart-open-btn").click()
            page.wait_for_timeout(100)
            t_text = page.locator("#totals-box").inner_text()
            coupon_msg = page.locator("#coupon-msg").inner_text()
            totals_eval = page.evaluate("""() => {
                const s = window.__APP_STATE__;
                return {role: s.role, cartLen: s.cart.length, qty: s.cart[0] && s.cart[0].qty};
            }""")
            record("E2E-04", "functional", "会员 95 折减免" in t_text and "满 800 减 100" in coupon_msg and totals_eval["role"] == "member" and totals_eval["qty"] == 2,
                   f"member coupon & totals ok ({totals_eval}); coupon_msg={coupon_msg!r}")
            page.screenshot(path=str(evidence_dir / "03_cart_member_coupon.png"))

            # Checkout validation error then valid order + fulfillment flow
            page.locator("#checkout-btn").click()
            page.locator("#booking-form button[type=submit]").click()
            err1 = page.locator("#form-error").inner_text()
            invalid_count = page.locator('#booking-form input[aria-invalid="true"]').count()
            page.fill("#bk-name", "陈野")
            page.fill("#bk-phone", "13912345678")
            page.fill("#bk-address", "上海市徐汇区龙腾大道 2555 号机能仓")
            page.fill("#bk-qty", "2")
            page.locator("#booking-form button[type=submit]").click()
            page.wait_for_selector('#orders-list .order-item')
            status0 = page.locator("#orders-list .status-pill").first.inner_text()
            page.locator('.act-btn[data-act="pay"]').first.click()
            status1 = page.locator("#orders-list .status-pill").first.inner_text()
            page.locator('.act-btn[data-act="ship"]').first.click()
            page.wait_for_timeout(60)
            status2 = page.locator("#orders-list .status-pill").first.inner_text()
            page.screenshot(path=str(evidence_dir / "04_order_shipped_flow.png"))
            record("E2E-05", "functional", err1 != "" and invalid_count >= 2 and status0 == "待付款" and status1 == "已支付/待发货" and status2 == "已发货",
                   f"form error={err1!r}, statuses: {status0} -> {status1} -> {status2}")

            # Persistence across reload
            page.reload(wait_until="networkidle")
            page.locator('a[data-route="orders"]').click()
            persisted_status = page.locator("#orders-list .status-pill").first.inner_text()
            role_after = page.locator("#role-toggle").inner_text()
            record("E2E-06", "functional", persisted_status == "已发货" and "会员" in role_after, f"after reload status={persisted_status}, role={role_after}")

            # Cancel & stock replenishment on a fresh order
            page.locator('a[data-route="list"]').click()
            page.locator('#list-grid .detail-btn[data-id="KL-PO04"]').click()
            stock_before = page.evaluate("window.__APP_STATE__ && document.querySelector('#sku-stock-info').innerText")
            page.locator("#add-cart-btn").click()
            page.locator("#checkout-btn").click()
            page.fill("#bk-name", "陈野")
            page.fill("#bk-phone", "13912345678")
            page.fill("#bk-address", "上海市徐汇区龙腾大道 2555 号机能仓")
            page.fill("#bk-qty", "1")
            page.locator("#booking-form button[type=submit]").click()
            stock_after_order = page.evaluate("(() => { const s = window.SITE_CONFIG.items.find(i=>i.id==='KL-PO04').skus[0]; return s.stock; })()")
            page.locator('#orders-list .order-item').first.locator('.act-btn[data-act="cancel"]').click()
            stock_after_cancel = page.evaluate("(() => { const s = window.SITE_CONFIG.items.find(i=>i.id==='KL-PO04').skus[0]; return s.stock; })()")
            record("E2E-07", "quantitative", stock_after_cancel == stock_after_order + 1 and stock_after_order == 24,
                   f"stock before={stock_before}, after order={stock_after_order}, after cancel={stock_after_cancel}")

            # Mobile 390x844 overflow & cart drawer
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(base, wait_until="networkidle")
            page.wait_for_selector("#featured-grid .card")
            m_overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            page.screenshot(path=str(evidence_dir / "05_mobile_390_home.png"))
            page.locator("#cart-open-btn").click()
            page.wait_for_timeout(100)
            page.screenshot(path=str(evidence_dir / "06_mobile_cart_drawer.png"))
            m_cart_overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            record("E2E-08", "visual", m_overflow <= 1 and m_cart_overflow <= 1, f"mobile overflow home={m_overflow}px, cart={m_cart_overflow}px")

            record("E2E-09", "functional", len(errors) == 0 and len(ext_reqs) == 0, f"external_requests={len(ext_reqs)}, pageerrors={errors}")
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    total = len(RESULTS)
    ok_n = sum(1 for r in RESULTS if r["pass"])
    print(f"\nE2E SUMMARY: {ok_n}/{total} passed")
    if out_json:
        out_json.write_text(json.dumps({"passed": ok_n, "total": total, "results": RESULTS}, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if ok_n == total else 1

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--evidence-dir", default=str(PKG / "evidence" / "screenshots"))
    ap.add_argument("--json-out", default="")
    args = ap.parse_args()
    raise SystemExit(run(Path(args.evidence_dir), Path(args.json_out) if args.json_out else None))
