# 开发与质量保障

## 代码风格

项目使用 Prettier 格式化与 ESLint 检查。

```bash
npm run format        # 格式化源码、脚本、测试、配置与文档
npm run format:check  # 检查格式但不写入
npm run lint          # ESLint 检查
npm run lint:fix      # ESLint 检查并自动修复
```

格式化范围：`src/**/*`、`scripts/**/*.mjs`、`test/**/*.mjs`、`*.config.js`、`.github/workflows/*.yml`、`README.md`、`.github/PULL_REQUEST_TEMPLATE.md`。

## 测试

使用 Node.js 内置测试运行器（`node --test`），自动发现 `test/` 下的测试文件。

```bash
npm test
```

新增测试无需改动脚本，只需将 `.test.mjs` 文件放入 `test/` 目录。

现有测试覆盖：

| 测试文件              | 覆盖范围                                |
| --------------------- | --------------------------------------- |
| `admin.test.mjs`      | admin 模块初始化与配置                  |
| `build.test.mjs`      | 构建脚本逻辑                            |
| `deadcode.test.mjs`   | 死代码检测                              |
| `frame.test.mjs`      | iframe 加载状态工具                     |
| `http.test.mjs`       | 请求模块核心                            |
| `icon-font.test.mjs`  | 图标字体裁剪                            |
| `iframe.test.mjs`     | iframe 子页入口与主题同步               |
| `menu.test.mjs`       | 菜单渲染与数据                          |
| `scope.test.mjs`      | 站点标识工具                            |
| `smoke.test.mjs`      | 冒烟测试                                |
| `storage.test.mjs`    | 安全存储封装                            |
| `tabPage.test.mjs`    | 多标签页逻辑                            |
| `themeColor.test.mjs` | 配色纯函数                              |
| `tooling.test.mjs`    | 工具链守卫（格式范围、lint 范围一致性） |

## Git 钩子

项目使用 Husky 管理 Git 钩子：

- **pre-commit**（lint-staged）— 暂存文件提交前自动格式化与检查
- **commit-msg**（commitlint）— 校验提交信息符合 Conventional Commits

lint-staged 覆盖的文件范围与 CI 的 `format:check`、`lint` 保持一致，由 `test/tooling.test.mjs` 的守卫用例校验，避免钩子放行但 CI 失败。

## 提交规范

项目使用 Conventional Commits，提交信息格式：

```text
<type>: <subject>
```

常用类型：

| 类型       | 说明               |
| ---------- | ------------------ |
| `feat`     | 新功能             |
| `fix`      | 修复               |
| `docs`     | 文档               |
| `style`    | 格式（不影响功能） |
| `refactor` | 重构               |
| `perf`     | 性能优化           |
| `test`     | 测试               |
| `build`    | 构建               |
| `ci`       | CI                 |
| `chore`    | 杂项               |

示例：

```text
feat: 支持自定义背景皮肤
fix: 修复 iframe 暗黑模式闪烁
docs: 更新请求模块文档
```

## CI/CD

GitHub Actions 工作流位于 `.github/workflows/`：

| 工作流        | 触发          | 说明                                 |
| ------------- | ------------- | ------------------------------------ |
| `ci.yml`      | push / PR     | 格式检查、Lint、测试、构建、产物校验 |
| `verify.yml`  | —             | 额外校验                             |
| `deploy.yml`  | main 分支推送 | 部署到 GitHub Pages                  |
| `release.yml` | 版本标签推送  | 发布 npm 包                          |

发布前建议执行完整质量检查：

```bash
npm run format:check
npm run lint
npm run test
npm run build
npm run check
npm run e2e
```

## 开发约定

### 路径处理

- 皮肤图片路径使用绝对路径（`/theme/skins/...`），确保从根路径正确加载
- 其他资源路径相对 `panel.html`

### 存储隔离

- 主题、皮肤偏好存于 localStorage，按 `site.scope` 前缀隔离（`mytsa:<scope>:`）
- 标签会话存于 sessionStorage，按 `elem` 隔离
- 所有存储读写均做 try/catch，存储不可用时静默降级

### 安全

- iframe 子页只接受**父窗口**下发的**同源**消息（同时校验 `event.origin` 与 `event.source`）
- 后台页面声明 `robots noindex` 与 `referrer no-referrer`
- 菜单 `_blank` 链接添加 `rel="noopener noreferrer"`

### 性能

- iframe 首次激活时才创建，避免会话恢复时并发加载全部页面
- iframe 浅色样式 `light.css` 并入首屏 bundle，暗黑模式 `dark.css` 按需加载
- 图标字体构建期裁剪，只保留 woff2 / woff
- 滑块拖拽按帧合并更新，只同步可见 iframe
