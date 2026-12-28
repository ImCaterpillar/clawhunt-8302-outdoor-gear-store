# 输入素材说明 — KESTREL LAB 电商店铺

## 目录内容
- `design/`：
  - `reference-desktop-home.svg`：原创桌面端首页布局线框与品牌色板标注（1440px 比例缩放）。
  - `reference-cart-checkout.svg`：原创右侧购物车抽屉、券码与费用明细线框设计稿。
  - `reference-mobile-390.svg`：原创移动端 390×844 响应式布局线框与断点规范。
  - `logo.svg`：原创品牌矢量 Logo。
- `data/`：
  - `products.json`：12 件机能装备商品主数据（6 大分类、防水等级、材质、挂载方式、多 SKU 价格/重量/库存），全部合成生成，非真实生产数据。
  - `coupons_and_shipping.json`：优惠券门槛与抵扣规则、会员折扣、标准/顺丰阶梯运费与保价费率表。

## 使用方式
`reference/` 参考成品已将 `products.json` 与规则配置内嵌于 `reference/js/config.js`（并内联渲染全部商品 SVG 三视角图），因此离线双击 `index.html` 或静态托管均无需 fetch 外部 JSON，不会触发 CORS 限制。
