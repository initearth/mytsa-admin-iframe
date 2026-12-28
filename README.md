# MyTSA

MyTSA 是基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板，使用原生 HTML、CSS 与 JavaScript 开发，包含后台框架、登录页、多标签页、主题配色、背景皮肤与 iframe 示例页面。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 特性

- 左侧菜单 + 顶部导航 + 多标签页的后台布局，支持侧栏折叠与移动端适配
- 标签页按需创建 iframe，支持会话恢复、状态保留与数量上限；恢复会话时只加载当前标签
- 主题模式（`light` / `dark`）、9 组配色方案与四区布局预设，所有配色角色由 `src/api/colors.json` 显式声明
- 背景皮肤独立于主题模式与配色方案，提供六区独立透明度与整页蒙层，默认不加载
- iframe 子页主题同步（`postMessage`），按 `site.scope` 隔离本地存储
- iframe 水印组件，仅在存在 `.watermark` 容器时绘制
- 请求模块基于自有 axios 实例，支持 token / session 双凭据策略、受控 API 注入、拦截器、AbortController 取消与静态 Mock
- 登录页、多站点入口、404 页面、打印样式与构建产物内容哈希

## 环境要求

- Node.js：`^20.19.0 || ^22.13.0 || >=24`
- npm：随 Node.js 安装

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器（默认 http://127.0.0.1:5173）
npm run dev

# 构建静态产物到 dist/
npm run build

# 本地预览构建产物
npm run preview
```

后台入口为 `src/panel.html`，登录页为 `src/login.html`，多站点入口为 `src/website.html`。

登录页提供 `admin / admin123` 与 `demo / demo123` 快速填写按钮。静态 Mock 在浏览器端提供 `/admin/login`、`/admin/me`、`/admin/logout` 等接口，开发服务与构建产物行为一致。

## 脚本

| 命令                    | 说明                                       |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | 启动 Vite 开发服务器                       |
| `npm run build`         | 构建压缩产物到 `dist/`                     |
| `npm run preview`       | 本地预览 `dist/`                           |
| `npm run check`         | 校验产物文件、资源引用、主题配置与体积预算 |
| `npm run check:package` | 校验 npm 包名、版本、文件清单与包体上限    |
| `npm run e2e`           | 在临时静态服务上执行页面与资源链路检查     |
| `npm run test`          | 运行配置、构建、请求模块与工具函数单测     |
| `npm run lint`          | ESLint 检查                                |
| `npm run lint:fix`      | ESLint 检查并自动修复                      |
| `npm run format`        | 格式化源码、脚本、测试、配置与文档         |
| `npm run format:check`  | 检查格式但不写入文件                       |

`npm test` 使用 `node --test` 自动发现 `test/` 下的测试文件，新增测试无需改动脚本。提交前的 pre-commit 钩子（lint-staged）覆盖与 CI `format:check`、`lint` 相同的文件范围，由 `test/tooling.test.mjs` 的守卫用例校验。

## 目录结构

```text
MyTSA
├── src/
│   ├── panel.html                  # 后台入口
│   ├── login.html                  # 登录页
│   ├── website.html                # 多站点入口
│   ├── 404.html                    # 静态托管错误页
│   ├── api/
│   │   ├── mock/api.json           # 静态 Mock 的账号、面板与表格数据
│   │   ├── mytsa.config.json       # 站点、菜单、标签页、主题与皮肤配置
│   │   ├── menu.json               # 菜单数据
│   │   ├── colors.json             # 9 组配色方案
│   │   ├── colors.fallback.json    # 配色兜底数据与默认区域色
│   │   ├── layouts.json            # 四区布局预设
│   │   ├── skins.json              # 背景皮肤清单
│   │   ├── websites.json           # 多站点分组数据
│   │   ├── chinese-colors.json     # 中国传统色数据
│   │   ├── component-color.json    # 色卡页面预设数据
│   │   ├── component-request.json  # 请求模块演示数据
│   │   └── user.json               # 首页表格示例数据
│   ├── component/
│   │   ├── layui/                  # Layui 框架资源
│   │   ├── mytsa/                  # 后台模块：admin、menu、tabPage、theme 等
│   │   ├── iframe/                 # iframe 入口、主题引导与水印组件
│   │   ├── axios/                  # 浏览器端 axios 依赖
│   │   └── request/                # Layui request 模块入口
│   ├── iframe/                     # iframe 示例页面
│   ├── docs/                       # 项目文档（HTML，已在菜单中接入）
│   └── theme/
│       ├── admin/                  # 后台样式与图片
│       ├── iframe/                 # iframe 子页样式与脚本
│       ├── login/                  # 登录页样式与图片
│       ├── website/                # 多站点入口样式
│       ├── plugin/                 # 第三方插件（highlight 等）
│       ├── request/js/             # auth.js、mock-adapter.js、request.config.js
│       └── skins/                  # 背景皮肤（01 ~ 04，各含 full.webp 与 thumb.webp）
├── scripts/
│   ├── build.mjs                   # 构建入口
│   ├── check.mjs                   # 产物校验
│   ├── check-package.mjs           # 包体校验
│   ├── e2e.mjs                     # 端到端链路检查
│   └── lib/                        # 构建与校验工具
├── test/                           # 自动化测试
├── .github/workflows/              # CI、校验、部署与发布流程
├── vite.config.js                  # 开发服务器配置
├── eslint.config.js                # ESLint 配置
└── package.json                    # 依赖与脚本
```

## 配置概览

配置集中在 `src/api/mytsa.config.json`：

| 字段                 | 说明                                                             |
| -------------------- | ---------------------------------------------------------------- |
| `site.scope`         | 站点标识，用于同源多站点间的本地存储与主题隔离（默认 `default`） |
| `logo`               | 站点标题与 LOGO 图片                                             |
| `menu`               | 菜单数据源、请求方式、手风琴与默认选中项                         |
| `tab`                | 标签页上限、状态保留、会话恢复与首页配置                         |
| `theme.defaultMode`  | 默认主题模式（`light` / `dark`）                                 |
| `theme.defaultColor` | 默认配色方案 id                                                  |
| `theme.modes`        | 主题模式列表                                                     |
| `theme.colors`       | 配色数据源，指向 `api/colors.json`                               |
| `theme.layouts`      | 四区布局预设数据源，指向 `api/layouts.json`                      |
| `theme.skins`        | 皮肤数据源，指向 `api/skins.json`                                |
| `other`              | 首屏等待时间与站点链接                                           |

数据文件独立维护，修改后重新构建即可生效；`theme.colors.data`、`theme.layouts.data`、`theme.skins.data` 可指向后端接口。

## 主题与配色

主题系统由主题模式、配色方案与背景皮肤三个独立维度组成：

- **主题模式**：`light` 与 `dark`，仅作用于 iframe 子页的浅色 / 暗色样式；后台外壳保持所选配色
- **配色方案**：`src/api/colors.json` 提供 9 组方案（知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝），默认「知予白」。每组写全 `primary`、`accent`（`primary` 的 RGB 反色）、`indicator`、`first` ~ `tenth` 十色、`roles`、`body`，以及 `header` / `logo` / `tabs` / `side` 四区的主色与 `light` / `dark` 文字、指示色；`header.switch` 独立控制顶栏明暗开关外观
- **布局预设**：`src/api/layouts.json` 按 `side` / `header` / `tabs` / `logo` 分组提供亮色、暗色与主色预设，通过 `tsa-*` 语义 token 与 `colors.json` 的角色分组一一对应
- 所有角色变量由运行时直接写入 CSS 变量，不做对比度自动改写；顶栏开关在切换亮色 / 暗色 / 主色顶栏时分别取 `header.switch.light` / `header.switch.dark` / `header.switch`

右侧「主题风格设置」面板提供配色方案、界面布局、背景皮肤、透明度调整、背景蒙层与主题重置。

## 背景皮肤

背景皮肤独立于主题模式与配色方案，默认不加载（`--skin-image: none`）。选中皮肤后六个区域按各自透明度半透明并透出背景图：

| 滑块     | 存储键                | 作用区域                    |
| -------- | --------------------- | --------------------------- |
| 左侧标识 | `skin-logo-opacity`   | LOGO 背景                   |
| 左侧菜单 | `skin-menu-opacity`   | `.layui-side-scroll` 菜单区 |
| 右侧顶栏 | `skin-header-opacity` | 顶栏背景                    |
| 右上标签 | `skin-tabs-opacity`   | 标签栏背景                  |
| 框架主题 | `skin-body-opacity`   | `layui-body` 背景           |
| 内容组件 | `skin-iframe-opacity` | iframe 背景                 |

滑块取值 0% 表示完全不透明，100% 表示完全透明，CSS 变量值为 `1 - 滑块值 / 100`。整页蒙层由 `body::after` 实现，颜色与 alpha 在取色器中合并配置。切换配色方案时背景皮肤还原为「无背景」，各区透明度偏好保留。

## iframe 与主题同步

- 主框架通过 `postMessage`（`mytsa-theme`）向 iframe 推送主题模式、强调色与 iframe 专用透明度，作用域通过 `mytsa_scope` 参数传递
- 暗黑模式仅在 iframe 子页使用 `.dark` 类驱动 Layui 组件样式；后台外壳保持所选配色
- 子页只接受父窗口下发的同源消息（同时校验 `event.origin` 与 `event.source`），首屏同步读取 `theme-iframe-vars` 缓存避免闪烁
- 水印组件仅在 iframe 子页存在 `.watermark` 容器时绘制

## 登录、鉴权与静态 Mock

`src/theme/request/js/auth.js` 将 token 与 session 分开配置，登录判定统一为 `both`（二者满足一项即可），也支持 `token` 与 `session` 单一模式。凭据仅注入受控 API 前缀（`/admin`、`/api`）；受控 API 返回 401 时统一清理双凭据并回调页面跳转登录。

浏览器端静态 Mock 由 `src/theme/request/js/mock-adapter.js` 提供，数据来自 `src/api/mock/api.json`：

- `GET /api/health`：健康检查
- `POST /admin/login`：校验账号密码并签发凭据
- `GET /admin/me`：校验当前登录态
- `POST /admin/logout`：撤销 token 与 session
- `GET /api/dashboard`：首页概览、待办与快捷入口
- `GET /api/user.json`：首页表格数据

接入真实后端时，在加载 `mock-adapter.js` 前设置 `window.MYTSA_MOCK_API = false`。演示凭据仅在前端静态 Mock 中使用；生产环境应由服务端签发 HttpOnly、Secure、SameSite Cookie 并校验 Bearer 令牌，Session Cookie 模式需配套 CSRF 防护。

## 请求模块

`src/theme/request/js/request.config.js` 通过 `axios.create()` 创建项目自有实例 `window.MYTSA_HTTP`，全局 `window.axios` 保持原始状态，`layui.request` 导出该实例：

```html
<script src="component/layui/layui.js"></script>
<script src="component/axios/axios.min.js"></script>
<script src="component/request/request.js"></script>
<script src="theme/request/js/auth.js"></script>
<script src="theme/request/js/mock-adapter.js"></script>
<script src="theme/request/js/request.config.js"></script>
<script>
	layui.use(['request'], function () {
		var http = layui.request; // 即 window.MYTSA_HTTP
		http.get('/api/dashboard');
	});
</script>
```

响应拦截器对受控 API 的成功信封（`{ status: 'success', code, message, data }`）解包 `data`，失败响应保留完整信封供业务读取 `code / message`；非受控请求返回原生 axios 响应。完整说明见 [请求模块](./src/docs/request.html)（后台菜单「项目文档」中也可直接查看）。

## 构建与部署

Layui 模块加载依赖 `document.currentScript` 与动态模块路径，构建采用静态拷贝、合并与压缩，Vite 仅用于本地开发服务。构建流程依次完成：构建标记注入 → CSS 合并 → 图标字体裁剪（仅保留 woff2 / woff）→ HTML / CSS / 脚本压缩 → iframe 样式哈希 → 资源内容哈希与 HTML 加戳 → 菜单与配置加戳 → 原子替换 `dist/`。

将 `dist/` 部署到任意静态服务器，默认首页指向 `panel.html`，404 指向 `404.html`；HTML 使用短缓存，带哈希资源使用长期缓存。详见 [构建与部署](./src/docs/build-deploy.html)。

## 质量检查

发布前执行完整检查：

```bash
npm run format:check
npm run lint
npm run test
npm run build
npm run check
npm run check:package
npm run e2e
```

`.github/workflows` 中的 CI 在 Node 20 / 22 / 24 上执行依赖审计、格式检查、Lint、测试、构建与产物校验，并在主分支推送与版本标签推送时执行部署或发布。

## 提交规范

项目使用 Conventional Commits，提交信息格式为 `<type>: <subject>`，常用类型：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`。提交时自动执行格式化、代码检查与提交信息校验。

## 文档

文档已转为 HTML 并接入后台「项目文档」菜单，可直接打开：

- [文档导航](./src/docs/index.html)
- [快速开始](./src/docs/getting-started.html)
- [配置说明](./src/docs/configuration.html)
- [核心模块](./src/docs/modules.html)
- [主题与皮肤](./src/docs/theme.html)
- [请求模块](./src/docs/request.html)
- [构建与部署](./src/docs/build-deploy.html)
- [开发与质量保障](./src/docs/development.html)

## 许可证

MIT
