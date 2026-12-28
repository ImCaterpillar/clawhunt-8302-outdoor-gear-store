# KESTREL LAB 电商店铺 — 参考成品构建与运行说明

## 1. 零构建直接运行（推荐）
参考成品为纯原生 HTML5 + CSS3 + ES2020 JavaScript（经典 script 标签 + UMD 纯函数核心层），**零 npm 依赖、零外部 CDN、零外部图片/字体请求**。

- **方式 A**：直接用 Chrome / Edge / Chromium 打开本目录的 `index.html`（`file://` 协议亦可完整运行，不依赖 fetch/ES Module CORS）。
- **方式 B**（模拟干净静态服务）：
  ```bash
  # 在 reference/ 目录执行
  python -m http.server 8765 --bind 127.0.0.1
  # 浏览器访问 http://127.0.0.1:8765/
  ```

## 2. 文件职责
- `index.html`：品牌首页、列表、详情、订单中心四个视图容器；右侧购物车抽屉与结算弹窗。
- `styles.css`：深墨绿 `#142420` + 荧光橙 `#e8622c` + 沙岩暖灰设计令牌、响应式断点与 `prefers-reduced-motion` 支持。
- `js/config.js`：12 件商品（含多 SKU 价格/重量/库存）与券/运费/保价参数配置。
- `js/core.js`：纯函数核心逻辑（UMD 模块）：`filterItems`、`validateBooking`、`clampQty`、`checkCoupon`、`calcTotals`、`transitionOrder`、`loadOrders`/`saveOrder`。Node 可直接 `require`。
- `js/app.js`：视图渲染、内联三视角 SVG 商品图绘制、SKU 切换、库存钳位、券码核销、费用明细、结算与履约操作事件绑定、localStorage 持久化。

## 3. 测试与验收
- `node reference/tests/unit_check.mjs`：10 组核心纯函数与配置完整性测试（无需浏览器、无需 npm）。
- `python verifier/verify_e2e.py --evidence-dir evidence/screenshots`：9 组 Playwright + Chromium 真实浏览器交互、持久化与截图验收（需本机 Python playwright 包和 Chromium）。
