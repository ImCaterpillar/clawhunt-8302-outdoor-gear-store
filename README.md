# KESTREL LAB · 狂想机能实验室 — 电商店铺 · Visual Coding 网站开发专家题（#8302）

本包是一道完整的 **「电商店铺 · Visual Coding 网站开发 · 专家」** 评测题，品牌、商品、SVG 设计稿、内联商品插画、核心计费与履约状态机均为原创制作，不与其他订单重复，也不含任何知识库文档场景的素材。

## 四部分结构
- `request/`：原始委托与多轮演进需求（`brief.md` 含 Round 1 品牌商城、Round 2 SKU/库存/会员/优惠券/运费保价、Round 3 履约状态机与离线质量演进，附需求追溯矩阵；`acceptance_criteria.md` 与 `original_order.json` 保存平台原题与 5 条验收标准原文）。
- `assets/`：输入素材（`design/` 下 3 张原创 SVG 设计参考稿与 Logo；`data/` 下 `products.json` 12 商品 26 SKU 数据与 `coupons_and_shipping.json` 业务规则配置）。
- `reference/`：完整可运行的参考成品（纯原生 HTML/CSS/JS，内联三视角 SVG 商品图，零 CDN、零 npm 依赖；含构建与运行说明 `reference/README.md` 及测试 `reference/tests/unit_check.mjs`）。
- `rubric/`：`rubric.json`（27 条布尔判据：视觉 7、功能 11、定量 9）、`rubric.md` 与 `playtest_plan.md`。

## 授权与合规
- `LICENSE`：MIT License。
- `docs/source_license.md`：完整素材来源追溯与授权声明，**明确覆盖 AI 模型训练、评测与改写加工**。

## 一键运行参考成品
```bash
# 在 reference/ 目录启动本地静态服务（或直接双击 reference/index.html）
python -m http.server 8765 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/
```

## 验证命令（已在干净环境实跑通过，退出码均为 0）
1. `node reference/tests/unit_check.mjs` —— 10/10 核心逻辑测试通过。
2. `python verifier/verify_e2e.py --evidence-dir evidence/screenshots` —— 9/9 浏览器端到端测试通过（需本机 Python playwright + Chromium）。

## 实跑证据（evidence/）
- `evidence/clean_verify.log`：单元测试与浏览器 E2E 的完整真实运行输出（含每条断言与耗时环境信息），非空且全绿。
- `evidence/screenshots/`：Playwright + Chromium 实跑生成的真实页面截图（桌面首页、详情 SKU 切换、会员券码购物车、发货后订单中心、移动端首页与移动端购物车抽屉共 6 张）。

## 平台 5 条验收标准逐条对照
- Acceptance 1: 原始需求（`request/`）、输入素材（`assets/`）、参考成品（`reference/`）、rubric（`rubric/`）四部分齐全，统一存放于同一仓库根目录。
- Acceptance 2: 参考成品可在干净离线环境启动运行，实现与原始需求 Round 1–3 逐条对应（含 SKU 库存、会员折扣、券规则、阶梯运费、履约状态机、取消回补库存、localStorage 持久化），达可交付水准。
- Acceptance 3: `rubric/rubric.json` 对视觉、功能、定量结果分别给出 27 条明确可判「是/否」的达标条件，并配自动测试脚本。
- Acceptance 4: 附 `LICENSE`（MIT）与 `docs/source_license.md` 素材来源与授权说明，明确覆盖 AI 模型训练与改写。
- Acceptance 5: 本题严格属于「电商店铺 · Visual Coding 网站开发」场景（KESTREL LAB 户外机能装备商城），与其他订单场景互不重复。
