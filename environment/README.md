# 运行环境说明
- 运行参考成品：任意现代 Chromium / Chrome / Edge / Firefox 浏览器；纯 HTML/CSS/原生 JS，零 npm 安装、零外网连接。
- 本地静态服务（可选）：Python 3.8+ `python -m http.server 8765`（也可直接双击 `index.html`）。
- 单元测试：Node.js >= 18，运行 `node reference/tests/unit_check.mjs`（零第三方 npm 依赖）。
- E2E 测试与截图（可选）：Python 3.10+ 且安装 `playwright` 包与本机 Chromium 浏览器，运行 `python verifier/verify_e2e.py --evidence-dir evidence/screenshots`。
