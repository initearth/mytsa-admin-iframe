# MyTSA

MyTSA 是基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板，使用原生 HTML、CSS 与 JavaScript 开发，包含后台框架、登录页、多标签页、主题配色、背景皮肤与 iframe 示例页面。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 特性

- 左侧菜单 + 顶部导航 + 多标签页的后台布局，支持侧栏折叠与移动端适配
- 标签页按需创建，支持会话恢复、状态保留与数量上限；恢复会话时只加载当前标签，其余标签首次切换时才创建 iframe
- 主题模式（light / dark）与 14 组配色方案（默认青绿、蒂芙尼蓝、爱马仕橙、克莱因蓝、法拉利红、星巴克绿、卡地亚红、摩卡慕斯、莫兰迪、小米橙、微信绿、小红书红、B站、抖音）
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
│   │   ├── mytsa.config.json       # 站点、菜单、主题、配色与皮肤配置
│   │   ├── menu.json               # 菜单数据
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
├── backend/                        # ThinkPHP 调试后端（登录与首页接口）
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

| 字段                 | 说明                                                             |
| -------------------- | ---------------------------------------------------------------- |
| `site.scope`         | 站点标识，用于同源多站点间的本地存储与主题隔离（默认 `default`） |
| `logo`               | 站点标题与 LOGO 图片                                             |
| `menu`               | 菜单数据源、请求方式、手风琴与默认选中项                         |
| `tab`                | 标签页上限、状态保留、会话恢复与首页配置                         |
| `theme.defaultMode`  | 默认主题模式（`light` / `dark`）                                 |
| `theme.defaultColor` | 默认配色方案 id                                                  |
| `theme.modes`        | 主题模式列表                                                     |
| `theme.skins`        | 背景皮肤列表，见下文“背景皮肤”                                   |
| `colors`             | 配色数据源配置，指向 `src/api/theme.json`                        |
| `other`              | 首屏等待时间与站点链接                                           |

菜单数据位于 `src/api/menu.json`，配色方案位于 `src/api/theme.json`，由 `mytsa.config.json` 中的 `menu.data` 与 `colors.data` 引用；修改后重新构建即可生效。

### 配色方案

`src/api/theme.json` 中每个方案包含 `side`、`selected`、`logo`、`header`、`headerText`、`tab` 与 `shades`，当前提供 14 组：默认青绿、蒂芙尼蓝、爱马仕橙、克莱因蓝、法拉利红、星巴克绿、卡地亚红、摩卡慕斯、莫兰迪、小米橙、微信绿、小红书红、B站、抖音。默认方案为「默认青绿」；`colors.data` 可改为后端接口地址，由主题模块异步加载。

浅色模式下区域颜色全部取自所选配色方案。暗黑模式下顶栏与标签栏背景使用固定深灰基色（`#141414` / `#1e1e1e`），但左侧菜单、顶栏与标签栏文字色及选中色跟随配色方案变化。设置面板支持选择预置配色与调整侧栏/顶栏布局预设。

### 背景皮肤

背景皮肤是独立于主题模式与配色方案的全局能力：

- 默认不加载：`--skin-image: none`，配置只提供皮肤清单，不预加载图片
- 选中皮肤后，左侧菜单、顶栏标签、框架主题与内容组件分别按独立透明度半透明，背景图透出；未选皮肤保持不透明
- 默认 15%，设置面板提供「左侧菜单」「顶栏标签」「框架主题」「内容组件」四个滑块，分别独立调整与保存
- 整页蒙层由 `body::after` 实现，蒙层取色器开启 `alpha`，颜色与透明度合并配置
- `src` 指向全尺寸原图（`full.webp`），作为页面背景使用；`thumb` 指向缩略图（`thumb.webp`），仅用于设置面板列表，缺省时回退到 `src`
- 图片地址使用相对路径（相对 `panel.html`），部署到子路径（如 GitHub Pages 项目站点）时无需修改
- 每个皮肤可在配置中携带默认方案，点击时自动套用：

```json
{
	"id": "01",
	"label": "皮肤 1",
	"src": "theme/skins/01/full.webp",
	"thumb": "theme/skins/01/thumb.webp",
	"opacity": 15,
	"mask": "rgba(0, 0, 0, 0.15)"
}
```

皮肤与主题相关偏好保存在本地存储（按 `site.scope` 前缀隔离）：`theme-mode`、`theme-color`、`skin-background`、`skin-opacity`、`skin-iframe-opacity`、`skin-mask-color`。

## iframe 与主题同步

- 主框架以 `postMessage`（`mytsa-theme`）向 iframe 推送主题模式、强调色与 iframe 专用透明度，作用域通过 `mytsa_scope` 参数传递
- 暗黑模式使用 `.dark` 类驱动 layui 组件样式；iframe 背景透明，透出主框架的背景皮肤
- 水印组件仅在 iframe 子页存在 `.watermark` 容器时绘制，未放置容器的页面不会执行水印逻辑
- 子页只接受**父窗口**下发的同源消息（同时校验 `event.origin` 与 `event.source`），同源的其他窗口无法伪造主题指令

## 登录与权限

`login.html` 通过 axios 原生方法向 `/admin/login` 提交表单，成功后跳转到 `panel.html`。账号校验与权限判定由后端服务或网关完成；令牌存储在 `window.MYTSA_AUTH_STORAGE_KEY` 指定的键中，注入与刷新通过 axios 原生拦截器配置。

后台侧栏菜单同样通过请求模块加载（`component/axios` + `component/request`），因此会自动携带全局配置的鉴权头；未引入请求组件时菜单回退到 `jQuery.ajax`，组件仍可独立使用。`admin.getConfiguration()` 返回本次加载的 `mytsa.config` 配置（未加载时为空对象），供业务模块读取站点配置。

### ThinkPHP 调试后端

`backend/` 是基于 `topthink/think` 8 的本地调试后端，只提供登录与首页示例接口，不接入数据库。账号写在 `backend/config/debug.php`，默认可用 `admin / admin123`、`demo / demo123`。鉴权使用本地开发模式加载的 `initearth/think-jwt`（Composer path 仓库 + symlink），登录成功后签发 JWT，受保护接口通过 `Authorization: Bearer <token>` 校验。

```bash
composer install --working-dir=backend
cp backend/.example.env backend/.env
php backend/think jwt:secret
# 将上一步输出的密钥写入 backend/.env 的 JWT_SECRET
npm run dev:backend
```

后端默认监听 `http://127.0.0.1:8100`，接口如下：

- `GET /api/health`：健康检查，无需登录
- `POST /admin/login`：登录，返回 `{ status: 'success', code: 0, data: { token, ... } }`
- `GET /admin/me`：当前用户信息，需 `Authorization: Bearer <token>`
- `GET /api/dashboard`：控制面板首页概览、待办和快捷入口，需登录
- `GET /api/user.json`：首页表格数据，保持 Layui 的 `{ code, msg, count, data }` 格式

若要让 Vite 开发服务器把登录与首页接口代理到该后端，设置环境变量后启动：

```bash
VITE_DEBUG_BACKEND=1 npm run dev
```

代理只接管 `/admin/login`、`/admin/me`、`/api/dashboard`、`/api/user.json`；菜单、主题和站点配置仍走 `src/api` 下的静态 JSON，原有构建产物不受影响。JWT 参数位于 `backend/.env`：`JWT_SECRET` 为 HS256 密钥（至少 32 字节），`JWT_ACCESS_TTL` 控制有效期（秒），`JWT_ISSUER` 与 `JWT_AUDIENCE` 控制签发者和受众。

## 请求模块

请求模块基于 axios 原生 API：浏览器全局 `window.axios` 由 `component/axios/axios.min.js` 提供，Layui 模块 `layui.request` 直接导出这个 axios 对象。页面中先引入 axios 与请求入口，再通过 `layui.use` 获取；全局默认配置在 `theme/request/js/request.config.js`：

```html
<script src="component/layui/layui.js"></script>
<script src="component/axios/axios.min.js"></script>
<script src="component/request/request.js"></script>
<script src="theme/request/js/request.config.js"></script>
<script>
	layui.use(['request'], function () {
		var http = layui.request; // 即 window.axios
		var api = axios.create({ baseURL: '/api', timeout: 8000 });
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
	data,        // 响应体（经 transformResponse 处理）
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

登录成功后把令牌写入 `localStorage.setItem(window.MYTSA_AUTH_STORAGE_KEY, token)`；401 时在响应拦截器里刷新并重试原请求。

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

全局 `transformResponse`（`src/theme/request/js/request.config.js`）统一处理后端响应信封：成功响应取 `data`，失败信封保留完整内容供业务读取 `code / message`，非信封响应（本地 JSON、第三方接口）原样返回。信封格式约定：成功为 2xx 状态码 + `{ status: 'success', code, message, data, error }`；失败为 4xx/5xx 状态码 + `{ status: 'fail', ... }`，不存在"全部 200 + code"模式。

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
