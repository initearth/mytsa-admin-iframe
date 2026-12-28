# MyTSA

基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板。原生 HTML、CSS 与 JavaScript 实现，无前端框架构建依赖，可直接部署到任意静态服务器。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 特性

- **后台布局**：左侧菜单、顶部导航、多标签页，支持侧栏折叠与移动端适配
- **标签页**：按需创建 iframe，支持会话恢复、iframe 状态保留、数量上限与右键菜单
- **主题系统**：`light` / `dark` 模式、6 组配色方案、四区自定义色值（侧栏 / 顶栏 / 标签栏 / LOGO）；角色全部由 `src/api/colors.json` 显式声明，不做运行时对比度改写
- **背景皮肤**：独立于主题与配色，提供六区独立透明度与整页蒙层，默认不加载
- **样式隔离**：配色方案调整与明暗切换只作用于后台外壳，不向 iframe / 文档页注入 CSS；按 `site.scope` 隔离本地存储
- **登录与请求**：自有 axios 实例、token / session 双凭据策略、受控 API 注入、401 统一处理与浏览器端静态 Mock
- **内置文档**：8 篇 HTML 文档随站点发布，可直接从后台「项目文档」菜单查看

## 快速开始

环境要求：Node.js `^20.19.0 || ^22.13.0 || >=24`。

```bash
npm install
npm run dev       # 开发服务器 http://127.0.0.1:5173
npm run build     # 构建未压缩静态产物到 dist/
npm run preview   # 本地预览 dist/（http://127.0.0.1:4173）
```

打开 `http://127.0.0.1:5173/login.html`，点击调试账号快速填写：

| 账号    | 密码       |
| ------- | ---------- |
| `admin` | `admin123` |
| `demo`  | `demo123`  |

入口页面：`src/panel.html`（后台）、`src/login.html`（登录）、`src/website.html`（多站点）、`src/404.html`（错误页）。

## 目录结构

```text
src/
├── panel.html / login.html / website.html / 404.html
├── api/                 # 配置、菜单、配色、布局、皮肤与 Mock 数据
├── component/
│   ├── layui/           # Layui 框架资源（保持上游原样）
│   ├── mytsa/           # 后台模块：admin、menu、tabPage、theme 等
│   ├── iframe/          # iframe 入口与水印组件
│   ├── axios/           # 浏览器端 axios 依赖
│   └── request/         # Layui request 模块入口
├── iframe/              # iframe 示例页（home、workbench、request、color 等）
├── docs/                # 项目文档 HTML、样式与截图
└── theme/               # 后台、iframe、登录、多站点样式与请求策略

scripts/                 # 构建、校验与端到端检查
test/                    # node --test 自动化测试
```

## 核心机制

**配置**：`src/api/mytsa.config.json` 定义站点标识、LOGO、菜单、标签页、主题模式与数据源；`menu.json`、`colors.json`、`layouts.json`、`skins.json` 可替换为后端接口。

**主题**：`light` / `dark` 仅控制后台标签栏与界面状态，配色方案调整与明暗切换均不向 iframe、`src/docs/` 注入 CSS，子页使用自身静态样式；后台外壳保持所选配色方案；6 组方案为深 `#263238`、红 `#E53935`、橙 `#FB8C00`、绿 `#43A047`、蓝 `#1E88E5`、紫 `#8E24AA`，默认「深」。右侧「主题风格设置」面板提供配色、四区布局（侧栏、顶栏、标签栏、LOGO 四个自定义取色器）、皮肤、六区透明度、蒙层与重置。

**鉴权**：`src/theme/request/js/auth.js` 默认 `both` 模式，token 与 session 任一有效即通过，也支持 `token` / `session` 单通道。凭据仅注入 `/admin`、`/api` 等受控 API；静态 Mock 由 `mock-adapter.js` 基于 `src/api/mock/api.json` 提供 `/admin/login`、`/admin/me`、`/admin/logout`、`/api/dashboard`、`/api/user.json` 等接口。接入真实后端时在加载 `mock-adapter.js` 前设置 `window.MYTSA_MOCK_API = false`。

**请求**：`src/theme/request/js/request.config.js` 通过 `axios.create()` 创建 `window.MYTSA_HTTP`，`layui.request` 导出该实例，全局 `window.axios` 保持原样；受控 API 成功信封自动解包 `data`，失败保留完整信封供业务读取。

## 构建与部署

构建采用静态拷贝与合并，保留未压缩的 HTML / CSS / 脚本产物，便于阅读与调试；Vite 仅用于本地开发服务。流程依次为：构建标记注入 → CSS 合并 → 图标字体裁剪（仅保留 woff2 / woff）→ iframe 样式哈希 → 资源内容哈希与 HTML 加戳 → 菜单与配置加戳 → 原子替换 `dist/`。

将 `dist/` 部署到任意静态服务器，默认首页指向 `panel.html`，404 指向 `404.html`；HTML 使用短缓存，带哈希资源使用长期缓存。子路径部署时需按实际根路径调整 `src/api/skins.json` 中的皮肤图片前缀。

## 文档

文档已转为 HTML 并接入后台「项目文档」菜单，包含 8 个页面：

- [文档导航](./src/docs/index.html)
- [快速开始](./src/docs/getting-started.html)
- [配置说明](./src/docs/configuration.html)
- [核心模块](./src/docs/modules.html)
- [主题与皮肤](./src/docs/theme.html)
- [请求模块](./src/docs/request.html)
- [构建与部署](./src/docs/build-deploy.html)
- [开发与质量保障](./src/docs/development.html)

## 开发与质量保障

| 命令                    | 说明                                       |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | 启动 Vite 开发服务器                       |
| `npm run build`         | 构建未压缩静态产物到 `dist/`               |
| `npm run preview`       | 本地预览 `dist/`                           |
| `npm run check`         | 校验产物文件、资源引用、主题配置与体积预算 |
| `npm run check:package` | 校验 npm 包名、版本、文件清单与包体上限    |
| `npm run e2e`           | 在临时静态服务上执行页面与资源链路检查     |
| `npm run test`          | 运行配置、构建、请求模块与工具函数单测     |
| `npm run lint`          | ESLint 检查                                |
| `npm run lint:fix`      | ESLint 检查并自动修复                      |
| `npm run format`        | 格式化源码、脚本、测试、配置与文档         |
| `npm run format:check`  | 检查格式但不写入文件                       |

发布前依次执行 `format:check`、`lint`、`test`、`build`、`check`、`check:package`、`e2e`。`npm test` 使用 `node --test` 自动发现 `test/` 下的测试文件；提交信息建议遵循 Conventional Commits。CI 在 Node 20 / 22 / 24 上执行依赖审计、格式、Lint、测试、构建与产物校验。

## 许可证

MIT
