# MyTSA

MyTSA 是基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板，使用原生 HTML、CSS 与 JavaScript 开发，包含后台框架、登录页、多标签页、主题配色、背景皮肤与 iframe 示例页面。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 特性

- 左侧菜单 + 顶部导航 + 多标签页的后台布局，支持侧栏折叠与移动端适配
- 标签页按需创建，支持会话恢复、状态保留与数量上限；恢复会话时只加载当前标签，其余标签首次切换时才创建 iframe
- 主题模式（light / dark）与 9 组配色方案（默认知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝）
- 背景皮肤：独立于主题与配色，可选图片、整体透明度与整页蒙层，默认不加载
- iframe 子页主题同步（`postMessage`），按 `site.scope` 隔离本地存储
- iframe 水印组件，仅在存在 `.watermark` 容器时绘制
- 请求模块：基于 axios 原生 API，支持实例创建、拦截器、AbortController 取消、FormData/Blob 文件操作
- 登录页、404 页面、打印样式与构建产物内容哈希

## 环境要求

- Node.js：`^20.19.0 || ^22.13.0 || >=24`
- npm：随 Node.js 安装

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器（默认 http://localhost:5173）
npm run dev

# 构建静态产物到 dist/
npm run build

# 本地预览构建产物
npm run preview
```

后台入口为 `src/panel.html`，登录页为 `src/login.html`。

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

`npm test` 使用 `node --test` 自动发现 `test/` 下的测试文件，新增测试无需改动脚本。提交前的 pre-commit 钩子（lint-staged）覆盖与 CI `format:check`、`lint` 相同的文件范围，避免钩子放行但 CI 失败；该范围由 `test/tooling.test.mjs` 的守卫用例校验。

## 目录结构

```text
MyTSA
├── src/
│   ├── panel.html                  # 后台入口
│   ├── login.html                  # 登录页
│   ├── 404.html                    # 静态托管错误页
│   ├── api/
│   │   ├── mock/api.json           # 随包发布的演示账号、面板与表格数据
│   │   ├── mytsa.config.json       # 站点、菜单、主题、配色与皮肤配置
│   │   ├── menu.json               # 菜单数据
│   │   ├── colors.json             # 配色方案数据
│   │   ├── colors.fallback.json    # 配色兜底方案与默认区域色
│   │   ├── layouts.json            # 侧栏、顶栏、标签栏与 LOGO布局预设
│   │   ├── skins.json              # 背景皮肤清单
│   │   ├── chinese-colors.json     # 中国传统色数据
│   │   ├── component-color.json    # 请求演示与控制台预设数据
│   │   ├── component-request.json  # 请求模块演示数据
│   │   └── user.json               # 首页表格示例数据
│   ├── component/
│   │   ├── layui/                  # Layui 框架资源与扩展样式
│   │   ├── mytsa/                  # 后台模块：菜单、标签页、主题
│   │   ├── iframe/                 # iframe 入口与水印组件
│   │   ├── axios/                  # 浏览器端 axios 依赖
│   │   └── request/                # Layui request 模块（导出 axios）
│   ├── iframe/
│   │   ├── home.html               # 首页示例
│   │   ├── workbench.html          # 工作台示例
│   │   ├── table.html              # 表格示例
│   │   └── layui.html              # 组件示例
│   └── theme/
│       ├── admin/                  # 后台样式与图片
│       ├── iframe/                 # iframe 子页样式与脚本
│       ├── login/                  # 登录页样式与图片
│       └── skins/                  # 背景皮肤（每个皮肤一个目录）
│           ├── 01/
│           │   ├── full.webp       # 原图，用于页面背景
│           │   └── thumb.webp      # 缩略图，用于设置面板
│           └── 02/ 03/ 04/         # 结构相同
├── mock/                           # 前端 Mock API 数据（仅开发服务器使用，不进入 dist）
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

## 配置说明

站点、菜单、标签页、主题、配色与皮肤配置集中在 `src/api/mytsa.config.json`：

| 字段                 | 说明                                                                 |
| -------------------- | -------------------------------------------------------------------- |
| `site.scope`         | 站点标识，用于同源多站点间的本地存储与主题隔离（默认 `default`）     |
| `logo`               | 站点标题与 LOGO 图片                                                 |
| `menu`               | 菜单数据源、请求方式、手风琴与默认选中项                             |
| `tab`                | 标签页上限、状态保留、会话恢复与首页配置                             |
| `theme.defaultMode`  | 默认主题模式（`light` / `dark`）                                     |
| `theme.defaultColor` | 默认配色方案 id                                                      |
| `theme.modes`        | 主题模式列表                                                         |
| `theme.colors`       | 配色数据源配置，指向 `src/api/colors.json`                           |
| `theme.layouts`      | 侧栏、顶栏、标签栏与 LOGO预设数据源配置，指向 `src/api/layouts.json` |
| `theme.skins`        | 皮肤数据源配置，指向 `src/api/skins.json`                            |
| `other`              | 首屏等待时间与站点链接                                               |

菜单数据位于 `src/api/menu.json`，配色方案位于 `src/api/colors.json`，兜底配色与默认区域色位于 `src/api/colors.fallback.json`，侧栏、顶栏、标签栏与 LOGO预设统一位于 `src/api/layouts.json`，皮肤清单位于 `src/api/skins.json`，由 `mytsa.config.json` 中的 `menu.data`、`theme.colors.data`、`theme.layouts.data` 与 `theme.skins.data` 引用；修改后重新构建即可生效。旧的顶层 `colors.data` 仍兼容，但新配置统一使用 `theme.colors.data`。

### 配色方案

`src/api/colors.json` 中每个方案按使用区域分组：`header`（顶栏）、`logo`（LOGO）、`tabs`（标签栏）、`side`（侧栏）四区各自独立写全 `bg` / `text`，其中 `bg` 表示该区域背景色；`header` 另写 `hrefText` 表示顶栏链接文字色，缺省沿用 `header.text`；`header.switch` 另写 `fg` / `border` / `thumb` / `onBg` 表示顶栏明暗模式开关的文字、边框、滑块与开态背景色，写入 `--tsa-header-switch-*`，缺省沿用 CSS 默认浅色；`side` 另写 `menuText` 表示左侧菜单文字色、`hrefText` 表示侧栏链接文字色，缺省时均沿用 `side.text`；`tabs` 另写 `checked` 表示选中标签文字色，缺省时沿用 `tabs.text`；四区均按 `light` / `dark` 分组提供独立文字色，供亮色/暗色布局预设取色：`header` 提供 `text` / `hrefText`，`logo` 提供 `text`，`tabs` 提供 `text` / `checked`，`side` 提供 `text` / `menuText` / `hrefText`，主色预设仍取区域本身的文字色。主色由顶层 `primary` 提供，`global` 另保存色阶，`body` 保存内容区与卡片。四区不再写 `primary`，旧版 `global.selected` 仅作兼容回退。字段已精简为 `id` / `label` 与区域分组，旧字段 `name` / `title` / `global.color` / `global.maskColor` / `global.defaultLayout` 不再写入。当前提供 9 组：知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝，默认方案为「知予白」；色值参考 `src/theme/admin/css/light.css` 的“基础主题色”，分别对应 white/gray、black/gray、lightblue、blue、layuigreen、purple、red、orange、cyan 色阶；`theme.colors.data` 可改为后端接口地址，由主题模块异步加载。

后台外壳区域颜色始终取自所选配色方案；暗黑模式只切换 iframe 子页与标签栏的明暗样式，不改变后台外壳颜色。设置面板支持选择预置配色与调整侧栏、顶栏、标签栏布局预设。

### 背景皮肤

背景皮肤是独立于主题模式与配色方案的全局能力：

- 皮肤清单独立存放于 `src/api/skins.json`，由 `theme.skins.data` 引用
- 默认不加载：`--skin-image: none`，配置只提供皮肤清单，不预加载图片
- 选中皮肤后，左侧标识、左侧菜单（`.layui-side-scroll`）、右侧顶栏、右上标签、框架主题与内容组件分别按独立透明度半透明，背景图透出；未选皮肤保持不透明
- 切换配色方案时背景皮肤自动还原为「无背景」，面板同步选中态并禁用透明度滑块；各区透明度偏好保留
- 默认 15%，设置面板提供「左侧标识」「左侧菜单」「右侧顶栏」「右上标签」「框架主题」「内容组件」六个滑块，分别独立调整与保存
- 整页蒙层由 `body::after` 实现，蒙层取色器开启 `alpha`，颜色与透明度合并配置
- `src` 指向全尺寸原图（`full.webp`），作为页面背景使用；`thumb` 指向缩略图（`thumb.webp`），仅用于设置面板列表，缺省时回退到 `src`
- 图片地址使用相对路径（相对 `panel.html`），部署到子路径（如 GitHub Pages 项目站点）时无需修改
- 每个皮肤可在配置中携带默认方案，点击时自动套用；`opacity` 支持六区独立配置，旧版数字写法仍兼容并会同时应用到六区，旧版四区对象中的 `tabs` 缺省时沿用 `header`、`logo` 缺省时沿用 `side`：

```json
{
	"id": "01",
	"label": "皮肤 1",
	"src": "theme/skins/01/full.webp",
	"thumb": "theme/skins/01/thumb.webp",
	"opacity": {
		"logo": 15,
		"side": 15,
		"header": 15,
		"tabs": 15,
		"body": 15,
		"iframe": 15
	},
	"mask": "rgba(0, 0, 0, 0.15)"
}
```

皮肤与主题相关偏好保存在本地存储（按 `site.scope` 前缀隔离）：`theme-mode`、`theme-color`、`skin-background`、`skin-logo-opacity`、`skin-menu-opacity`、`skin-header-opacity`、`skin-tabs-opacity`、`skin-body-opacity`、`skin-iframe-opacity`、`skin-mask-color`；旧键 `skin-header-tab-opacity` 仍兼容读取并会在重置时清理。

## iframe 与主题同步

- 主框架以 `postMessage`（`mytsa-theme`）向 iframe 推送主题模式、强调色与 iframe 专用透明度，作用域通过 `mytsa_scope` 参数传递
- 暗黑模式仅在 iframe 子页使用 `.dark` 类驱动 layui 组件样式；后台外壳保持所选配色，iframe 背景透明并透出主框架的背景皮肤
- 水印组件仅在 iframe 子页存在 `.watermark` 容器时绘制，未放置容器的页面不会执行水印逻辑
- 子页只接受**父窗口**下发的同源消息（同时校验 `event.origin` 与 `event.source`），同源的其他窗口无法伪造主题指令

## 登录与权限

`login.html` 通过 axios 原生方法向 `/admin/login` 提交表单，成功后跳转到 `panel.html`。认证模式由 `window.MYTSA_AUTH_MODE` 决定，支持 `token`、`session`、`both` 三种；`both` 表示任一凭据有效即通过。

不配置时默认采用 `both`。如需覆盖，必须在加载 `request.config.js` 前声明：

```html
<script>
	window.MYTSA_AUTH_MODE = 'session'; // token | session | both
</script>
<script src="theme/request/js/request.config.js"></script>
```

`token` 模式将令牌写入 `window.MYTSA_AUTH_STORAGE_KEY` 指定的 localStorage 键，并由 axios 请求拦截器注入 `Authorization: Bearer ...`。`session` 模式不读写令牌，开启 `withCredentials: true`，凭据由服务端 Cookie 承载。默认的 `both` 模式同时发送令牌和 Cookie，任一有效即通过。

后台侧栏菜单同样通过请求模块加载（`component/axios` + `component/request`），因此会自动携带全局配置的凭据；未引入请求组件时菜单回退到 `jQuery.ajax`，组件仍可独立使用。`admin.getConfiguration()` 返回本次加载的 `mytsa.config` 配置（未加载时为空对象），供业务模块读取站点配置。

### 前端 Mock API（随项目打包）

本项目内置浏览器端 Mock API，数据文件为 `src/api/mock/api.json`，构建后位于 `dist/api/mock/api.json`。因此 `dist` 静态部署无需任何后端，也能完成登录、Token 校验和示例数据加载。

```bash
npm run dev
# 生成可独立部署的静态包
npm run build
```

打开 `http://127.0.0.1:5173/login.html`，登录页提供 `admin / admin123` 与 `demo / demo123` 的快速填写按钮。

Mock 由 `theme/request/js/request.config.js` 中的 axios 适配器提供，接口如下：

- `GET /api/health`：健康检查，无需登录
- `POST /admin/login`：登录，返回 `{ status: 'success', code: 0, data: { ... } }`；`token` / `both` 模式返回 `token`，`session` 模式通过 Cookie 承载登录态
- `GET /admin/me`：当前用户信息，按当前认证模式校验 Bearer 令牌或 Cookie
- `POST /admin/logout`：退出登录，清除 Mock Cookie；真实后端应同步销毁服务端 Session
- `GET /api/dashboard`：控制面板首页概览、待办和快捷入口，需登录
- `GET /api/user.json`：首页表格数据，保持 Layui 的 `{ code, msg, count, data }` 格式

`token` / `both` 模式登录成功后签发 `mock.<payload>.<checksum>` 演示令牌，写入 `mytsa:<scope>:mytsa-token` 并以 `Authorization: Bearer ...` 注入。`session` / `both` 模式写入按 scope 隔离的演示 Cookie。`panel.html` 进入时请求 `/admin/me` 校验登录状态；校验失败会清除本地令牌并跳转登录页。菜单、主题和站点配置仍走 `src/api` 下的静态 JSON。

> 演示令牌与演示 Cookie 只用于静态项目完整体验，密钥在前端可见，不具备真实安全意义。生产环境请接入服务端鉴权，Session Cookie 应使用 `HttpOnly`、`Secure`、`SameSite`，并为 `session` 模式补充 CSRF 防护。

若后续要接入真实后端，在加载 `theme/request/js/request.config.js` 前设置 `window.MYTSA_MOCK_API = false` 即可关闭 Mock。

## 请求模块

请求模块基于 axios 原生 API：浏览器全局 `window.axios` 保持原始状态，项目自有实例由 `theme/request/js/request.config.js` 通过 `axios.create()` 创建并导出为 `window.MYTSA_HTTP`，Layui 模块 `layui.request` 直接导出该实例。认证策略在 `theme/request/js/auth.js`（token 与 session 分开配置，默认 `both` 任一有效），静态 Mock 在 `theme/request/js/mock-adapter.js`：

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
		var api = http.create({ baseURL: '/api', timeout: 8000 });
	});
</script>
```

### 基本用法

`layui.request` 就是 axios 实例，直接调用 axios 原生方法：

```js
var http = layui.request;

http.get('/users', { params: { page: 1 } }).then(function (response) {
	console.log(response.data, response.status, response.headers);
});

http.post('/users', { name: 'new' }, { timeout: 5000 });
http.put('/users/1', { name: 'updated' });
http.patch('/users/1', { name: 'patched' });
http.delete('/users/1');

http.request({ url: '/users', method: 'POST', data: { name: 'new' } });
```

成功时 Promise 解析为 axios 原生响应结构：

```js
{
	data,        // 响应体（受控 API 的成功信封已解包）
	status,      // HTTP 状态码
	statusText,  // 状态文本
	headers,     // 响应头
	config,      // 最终生效配置
	request,     // 底层请求对象（浏览器为 XMLHttpRequest）
}
```

失败时 reject axios 原生 `AxiosError`，用 `axios.isAxiosError(error)` 判断，`error.response && error.response.status` 读取 HTTP 状态，`error.code === 'ECONNABORTED'` 判断超时；取消请求用 `axios.isCancel(error)`。

### 配置优先级

配置按以下顺序合并，后者优先：

```text
axios 内置默认配置 < theme/request/js/request.config.js 全局默认配置 < axios.create(config) < 单次请求配置
```

常用配置：

| 配置                 | 说明                                                    |
| -------------------- | ------------------------------------------------------- |
| `url`                | 请求地址；绝对地址不拼接 `baseURL`                      |
| `method`             | HTTP 方法，默认 `GET`                                   |
| `baseURL`            | 基础 URL 前缀                                           |
| `params`             | URL 查询参数，使用 `paramsSerializer` 可自定义序列化    |
| `data`               | 请求体；普通对象默认序列化为 JSON                       |
| `headers`            | 请求头                                                  |
| `timeout`            | 超时时间，由全局配置统一设置；超时错误码 `ECONNABORTED` |
| `withCredentials`    | 是否携带跨域 Cookie，默认 `false`                       |
| `responseType`       | `json`、`text`、`blob`、`arraybuffer` 或 `document`     |
| `validateStatus`     | 状态判定函数，默认接受 `200 <= status < 300`            |
| `transformRequest`   | 请求数据转换函数                                        |
| `transformResponse`  | 响应数据转换函数                                        |
| `signal`             | 取消信号，来自 `AbortController`                        |
| `adapter`            | 自定义适配器 `config => Promise<response>`              |
| `onUploadProgress`   | 上传进度回调                                            |
| `onDownloadProgress` | 下载进度回调                                            |

自定义 `adapter` 返回的响应至少包含 `{ data, status, statusText, headers, config }`，便于用本地数据模拟后端。

`axios.create(config)` 返回的实例通过 `defaults` 读写实例级配置，写入对后续请求立即生效：

```js
var api = axios.create({ baseURL: '/api' });
api.defaults.timeout = 5000;
api.defaults.headers.common['X-Env'] = 'dev';
```

### 拦截器

拦截器是 axios 原生能力，属于实例；请求拦截器后注册先执行，响应拦截器先注册先执行：

```js
var api = axios.create();

var id = api.interceptors.request.use(function (config) {
	config.headers['X-Trace'] = 'trace-id';
	return config;
});

api.interceptors.response.use(
	function (response) {
		return response;
	},
	function (error) {
		return Promise.reject(error);
	}
);

api.interceptors.request.eject(id);
```

请求链失败会进入响应错误链；`onRejected` 可以恢复为正常的 `response` 或 `config`。

### 取消请求

```js
var controller = new AbortController();

axios.get('/slow', { signal: controller.signal }).catch(function (error) {
	if (axios.isCancel(error)) {
		console.log('请求已取消：' + error.message);
	}
});

controller.abort();
```

### 上传与下载

```js
// 上传：FormData（或 axios.toFormData）+ post
var formData = axios.toFormData({ category: 'avatar' });
formData.append('file', fileInput.files[0]);
axios.post('/upload', formData, {
	onUploadProgress: function (event) {
		console.log(event.loaded + '/' + event.total);
	},
});

// 下载：responseType blob + URL.createObjectURL
axios
	.get('/export', {
		params: { id: 1 },
		responseType: 'blob',
		onDownloadProgress: function (event) {
			console.log(event.loaded + '/' + event.total);
		},
	})
	.then(function (response) {
		var url = URL.createObjectURL(response.data);
		var link = document.createElement('a');
		link.href = url;
		link.download = 'users.xlsx';
		link.click();
		URL.revokeObjectURL(url);
	});
```

上传不要手动设置 `Content-Type`，由浏览器生成 multipart boundary；下载保存文件名由业务自行指定。

### 鉴权

令牌键统一使用 `window.MYTSA_AUTH_STORAGE_KEY`（字符串），通过 axios 原生拦截器注入与刷新，不需要鉴权插件：

```js
var tokenKey = window.MYTSA_AUTH_STORAGE_KEY;
var api = axios.create();

api.interceptors.request.use(function (config) {
	var token = localStorage.getItem(tokenKey);
	if (token) {
		config.headers.Authorization = 'Bearer ' + token;
	}
	return config;
});

api.interceptors.response.use(undefined, function (error) {
	var config = error.config;
	if (
		!axios.isAxiosError(error) ||
		!error.response ||
		error.response.status !== 401 ||
		!config ||
		config._retry
	) {
		return Promise.reject(error);
	}
	config._retry = true;
	return axios.post('/auth/refresh').then(function (response) {
		localStorage.setItem(tokenKey, response.data.token);
		config.headers.Authorization = 'Bearer ' + response.data.token;
		return api(config);
	});
});
```

登录成功后由 `window.MYTSA_AUTH.acceptLogin(response.data)` 按当前模式保存凭据；受控 API 返回 401 时，响应拦截器调用 `window.MYTSA_AUTH.notifyUnauthorized()` 统一清理 token 与 session 并通知页面（通过 `window.MYTSA_AUTH.onUnauthorized(handler)` 注册跳转）。

## 构建说明

Layui 的模块加载依赖 `document.currentScript` 与动态模块路径，因此构建流程采用静态拷贝与压缩，而不是将源码打入单个 bundle。Vite 仅用于本地开发服务。

构建过程会完成：

1. 拷贝 `src/` 到临时目录
2. 合并项目 CSS，减少页面样式请求
3. 裁剪图标字体格式，只保留 woff2 / woff
4. 压缩 HTML、CSS 与项目脚本
5. 按文件内容计算哈希并追加缓存标记
6. 原子替换 `dist/`，失败时自动回滚

图标字体（`layui-icon`）的 eot、svg、ttf 三种格式分别服务于 IE9、iOS 4~6 与老 Android，现代浏览器都不会命中，构建期会删除它们并改写 `@font-face`，产物因此减少约 430KB；`src/component/layui/` 保持与 layui 上游一致，便于后续整目录升级。

## 部署

将 `dist/` 部署到任意静态服务器，默认首页指向 `panel.html`。建议：

- HTML 使用 `no-cache` 或较短缓存
- 带哈希的静态资源使用长期缓存
- 开启 gzip 或 Brotli 压缩
- 将 404 错误页指向 `404.html`

Nginx 示例：

```nginx
root /path/to/dist;
index panel.html;

location ~* \.(js|css|webp|png|svg|gif|ico|woff|woff2|ttf|eot|jpg)$ {
	add_header Cache-Control "public, max-age=31536000, immutable";
}

location ~* \.html$ {
	add_header Cache-Control "no-cache";
}

error_page 404 /404.html;
location = /404.html {
	internal;
}
```

## 响应信封

`src/theme/request/js/request.config.js` 的响应拦截器仅对受控 API（`/admin`、`/api`）解包信封：成功响应取 `data`，失败信封保留完整内容供业务读取 `code / message`，非信封响应（本地 JSON、第三方接口）原样返回。信封格式约定：成功为 2xx 状态码 + `{ status: 'success', code, message, data, error }`；失败为 4xx/5xx 状态码 + `{ status: 'fail', ... }`，不存在"全部 200 + code"模式。

业务是否失败由调用方读取 `response.data.status === 'fail'` 判断；HTTP 与网络异常仍按 axios 原生错误方式处理（`axios.isAxiosError(error)`、`error.response && error.response.status`）。

## 质量检查

发布前建议执行：

```bash
npm run format:check
npm run lint
npm run test
npm run build
npm run check
npm run e2e
```

`.github/workflows` 中的 CI 会执行格式、Lint、测试、构建与校验，并在主分支与版本标签推送时执行部署或发布流程。

## 提交规范

项目使用 Conventional Commits，提交信息格式为：

```text
<type>: <subject>
```

常用类型：`feat`、`fix`、`docs`、`style`、`refactor`、`chore`、`build`。提交时会自动执行格式化、代码检查与提交信息校验。

## 许可证

MIT
