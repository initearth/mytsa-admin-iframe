# 快速开始

## 环境要求

- Node.js：`^20.19.0 || ^22.13.0 || >=24`
- npm：随 Node.js 安装

## 安装与启动

```bash
# 安装依赖
npm install

# 启动开发服务器（默认 http://127.0.0.1:5173）
npm run dev

# 构建静态产物到 dist/
npm run build

# 本地预览构建产物（默认 http://127.0.0.1:4173）
npm run preview
```

后台入口为 `src/panel.html`，登录页为 `src/login.html`，多站点入口为 `src/website.html`，错误页为 `src/404.html`。

打开 `http://127.0.0.1:5173/login.html`，登录页提供 `admin / admin123` 与 `demo / demo123` 快速填写按钮。静态 Mock 在浏览器端响应 `/admin/login`、`/admin/me` 等接口，开发与构建产物行为一致。

## 开发服务器说明

Vite 仅作为本地开发服务器（提供实时刷新），不参与构建。配置见 `vite.config.js`：

- `root: 'src'` — 以源码目录作为服务器根目录
- `base: './'` — 相对路径
- `server.port: 5173`，`strictPort: true`
- `preview.port: 4173`，`strictPort: true`

## 目录结构

```text
MyTSA
├── src/
│   ├── panel.html                  # 后台入口
│   ├── login.html                  # 登录页
│   ├── website.html                # 多站点入口
│   ├── 404.html                    # 静态托管错误页
│   ├── api/
│   │   ├── mock/api.json           # 静态 Mock 账号、面板与表格数据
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
│   │   ├── mytsa/                  # 后台模块
│   │   │   ├── mytsa.js            # 模块注册入口
│   │   │   └── module/
│   │   │       ├── admin.js        # 后台主控制器
│   │   │       ├── menu.js         # 侧边菜单
│   │   │       ├── tabPage.js      # 多标签页
│   │   │       ├── theme.js        # 主题、布局预设与皮肤面板
│   │   │       ├── themeColor.js   # 配色纯函数
│   │   │       ├── scope.js        # 站点标识工具
│   │   │       ├── storage.js      # 安全存储封装
│   │   │       └── frame.js        # iframe 加载状态工具
│   │   ├── iframe/                 # iframe 入口与水印组件
│   │   │   ├── iframe.js
│   │   │   ├── theme-bootstrap.js
│   │   │   └── module/watermark.js
│   │   ├── axios/                  # 浏览器端 axios 依赖
│   │   └── request/                # Layui request 模块入口
│   ├── iframe/                     # iframe 示例页面（home / workbench / request / color 等）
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
├── test/                           # 自动化测试（node --test）
├── docs/                           # 项目文档
├── .github/workflows/              # CI、校验、部署与发布流程
├── vite.config.js                  # 开发服务器配置
├── eslint.config.js                # ESLint 配置
└── package.json                    # 依赖与脚本
```

## 常用脚本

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

`npm test` 使用 `node --test` 自动发现 `test/` 下的测试文件，新增测试无需改动脚本。

## 下一步

- 了解配置字段：[配置说明](./configuration.md)
- 了解主题与皮肤：[主题与皮肤](./theme.md)
- 了解请求与鉴权：[请求模块](./request.md)
- 了解构建与部署：[构建与部署](./build-deploy.md)
