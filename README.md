# MyTSA

MyTSA 是基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板，使用原生 HTML、CSS 与 JavaScript 开发，包含后台框架、登录页、多标签页、主题配色、背景皮肤与 iframe 示例页面。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 特性

- 左侧菜单 + 顶部导航 + 多标签页的后台布局，支持侧栏折叠与移动端适配
- 标签页按需创建，支持会话恢复、状态保留与数量上限
- 主题模式（light / dark）与 8 组配色方案，支持自定义取色与随机生成
- 背景皮肤：独立于主题与配色，可选图片、整体透明度与整页蒙层，默认不加载
- iframe 子页主题同步（`postMessage`），按 `site.scope` 隔离本地存储
- iframe 水印组件，仅在存在 `.watermark` 容器时绘制
- 请求模块：实例隔离、拦截器、统一响应与错误、上传下载、取消和可选鉴权插件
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

| 命令                      | 说明                                       |
| ------------------------- | ------------------------------------------ |
| `npm run dev`             | 启动 Vite 开发服务器                       |
| `npm run serve:api`       | 启动 TP8 后端开发服务器（php think run）   |
| `npm run dev:all`         | 同时启动前端与 TP8 后端                    |
| `npm run build`           | 构建压缩产物到 `dist/`                     |
| `npm run deploy:frontend` | 部署 `dist/` 到 `server/public/static/`    |
| `npm run build:all`       | 构建并部署到后端静态目录                   |
| `npm run preview`         | 本地预览 `dist/`                           |
| `npm run check`           | 校验产物文件、资源引用、主题配置与体积预算 |
| `npm run check:package`   | 校验 npm 包名、版本、文件清单与包体上限    |
| `npm run e2e`             | 在临时静态服务上执行页面与资源链路检查     |
| `npm run test`            | 运行配置、构建、请求模块与工具函数单测     |
| `npm run lint`            | ESLint 检查                                |
| `npm run lint:fix`        | ESLint 检查并自动修复                      |
| `npm run format`          | 格式化源码、脚本、测试、配置与文档         |
| `npm run format:check`    | 检查格式但不写入文件                       |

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
│   │   └── user.json / demo*.json  # iframe 示例数据
│   ├── component/
│   │   ├── layui/                  # Layui 框架资源与扩展样式
│   │   ├── mytsa/                  # 后台模块：菜单、标签页、主题
│   │   ├── iframe/                 # iframe 入口与水印组件
│   │   └── request/                # 请求封装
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
│           │   ├── full.jpg        # 原图，用于页面背景
│           │   └── thumb.jpg       # 缩略图，用于设置面板
│           └── 02/ 03/ 04/         # 结构相同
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
| `theme.allowCustom`  | 是否允许自定义配色                                               |
| `theme.modes`        | 主题模式列表                                                     |
| `theme.skins`        | 背景皮肤列表，见下文“背景皮肤”                                   |
| `colors`             | 配色方案，包含主色、侧栏、顶栏、标签栏与色阶                     |
| `other`              | 首屏等待时间与站点链接                                           |

菜单数据位于 `src/api/menu.json`，修改后重新构建即可生效。

### 配色方案

`colors` 中每个方案包含 `side`、`selected`、`logo`、`header`、`headerText`、`tab` 与 `shades`，当前提供 8 组：默认、红、橙、黄、绿、蓝、靛、紫。

主题模式只决定页面明暗，区域颜色全部取自所选配色方案。暗黑模式下顶栏与标签栏使用固定深灰基色（`#141414` / `#1e1e1e`），不随配色方案变化。设置面板支持选择配色、自定义各区域颜色与随机生成配色。

### 背景皮肤

背景皮肤是独立于主题模式与配色方案的全局能力：

- 默认不加载：`--skin-image: none`，配置只提供皮肤清单，不预加载图片
- 选中皮肤后主框架按 `--skin-alpha`、iframe 按 `--iframe-skin-alpha` 半透明，背景图透出；未选皮肤保持不透明
- 默认 15%，设置面板提供「主框架透明度」与「iframe 透明度」两个滑块，分别独立调整与保存
- 整页蒙层由 `body::after` 实现，取色器开启 `alpha`，颜色与透明度合并配置
- `src` 指向全尺寸原图（`full.jpg`），作为页面背景使用；`thumb` 指向缩略图（`thumb.jpg`），仅用于设置面板列表，缺省时回退到 `src`
- 每个皮肤可在配置中携带默认方案，点击时自动套用：

```json
{
	"id": "01",
	"label": "皮肤 1",
	"src": "/theme/skins/01/full.jpg",
	"thumb": "/theme/skins/01/thumb.jpg",
	"opacity": 15,
	"mask": "rgba(0, 0, 0, 0.15)"
}
```

皮肤与主题相关偏好保存在本地存储（按 `site.scope` 前缀隔离）：`theme-mode`、`theme-color`、`theme-custom-*`、`skin-background`、`skin-opacity`、`skin-iframe-opacity`、`skin-mask-color`。

## iframe 与主题同步

- 主框架以 `postMessage`（`mytsa-theme`）向 iframe 推送主题模式、强调色与 iframe 专用透明度，作用域通过 `mytsa_scope` 参数传递
- 暗黑模式使用 `.dark` 类驱动 layui 组件样式；iframe 背景透明，透出主框架的背景皮肤
- 水印组件仅在 iframe 子页存在 `.watermark` 容器时绘制，未放置容器的页面不会执行水印逻辑

## 登录与权限

`login.html` 通过请求实例向 `/admin/login` 提交表单，成功后跳转到 `panel.html`。账号校验与权限判定由后端服务或网关完成；token 存储与注入由业务层通过鉴权插件显式配置。

## 请求模块

请求模块以 `createHttp(defaults)` 创建独立实例，不提供全局可变默认实例。页面中先引入请求入口，再通过 `layui.use` 获取：

```html
<script src="component/layui/layui.js"></script>
<script src="component/request/request.js"></script>
<script>
	layui.use(['request'], function () {
		var http = layui.request.createHttp({
			baseURL: '/api',
			timeout: 30000,
			headers: { Accept: 'application/json' },
		});
	});
</script>
```

### 基本用法

```js
http.get('/users', { params: { page: 1 } }).then(function (response) {
	console.log(response.data, response.statusCode, response.header);
});

http.post('/users', { name: 'new' });
http.put('/users/1', { name: 'updated' });
http.patch('/users/1', { name: 'patched' });
http.delete('/users/1');

http.request({ url: '/users', method: 'POST', data: { name: 'new' } });
```

成功时 Promise 解析为统一结构：

```js
{
	data,        // 经过 transformResponse 后的数据
	statusCode,  // HTTP 状态码
	statusText,  // 状态文本
	header,      // 归一化响应头
	config,      // 最终生效配置
	raw,         // 原始响应内容
	task,        // 原生 XHR 或其他任务对象
}
```

失败时 reject `RequestError`，错误码为 `ERR_INVALID_CONFIG`、`ERR_NETWORK`、`ERR_BAD_STATUS`、`ERR_BAD_RESPONSE`、`ERR_CANCELED` 或 `ERR_INTERCEPTOR`。可用 `layui.request.isRequestError(error)` 和 `layui.request.isCancel(error)` 判断。

### 配置优先级

配置按以下顺序合并，后者优先：

```text
内置默认配置 < createHttp(defaults) < 单次请求配置
```

常用配置：

| 配置                 | 说明                                                 |
| -------------------- | ---------------------------------------------------- |
| `url`                | 请求地址；绝对地址不拼接 `baseURL`                   |
| `method`             | HTTP 方法，默认 `GET`                                |
| `params`             | URL 查询参数，使用 `paramsSerializer` 可自定义序列化 |
| `data`               | 请求体；普通对象会转换为 JSON 并设置 `Content-Type`  |
| `headers`            | 请求头，与实例默认 `headers` 合并                    |
| `timeout`            | 超时时间，默认 `30000` 毫秒                          |
| `withCredentials`    | 是否携带跨域 Cookie，默认 `false`                    |
| `responseType`       | `json`、`text`、`blob`、`arraybuffer` 或 `document`  |
| `validateStatus`     | 状态判定函数，默认接受 `200 <= status < 300`         |
| `transformRequest`   | 请求数据转换函数 `(data, headers, config)`           |
| `transformResponse`  | 响应数据转换函数 `(data, raw, config)`               |
| `signal`             | 取消信号，来自 `createCancelSource()`                |
| `adapter`            | 单次请求适配器覆盖，便于测试或特殊传输               |
| `meta`               | 业务元数据；鉴权插件默认读取 `meta.auth`             |
| `onTask`             | 拿到原生任务对象时调用                               |
| `onUploadProgress`   | 上传进度回调                                         |
| `onDownloadProgress` | 下载进度回调                                         |

### 拦截器

请求和响应拦截器都属于实例，按注册顺序 FIFO 执行：

```js
var id = http.interceptors.request.use(function (config) {
	config.headers['X-Trace'] = 'trace-id';
	return config;
});

http.interceptors.response.use(
	function (response) {
		return response;
	},
	function (error) {
		return Promise.reject(error);
	}
);

http.interceptors.request.eject(id);
```

请求链失败会进入响应错误链；`onRejected` 可以恢复为正常的 `response` 或 `config`。

### 取消请求

```js
var source = layui.request.createCancelSource();

http.get('/slow', { signal: source.signal }).catch(function (error) {
	console.log(layui.request.isCancel(error)); // true
});

source.cancel('用户取消');
```

### 上传与下载

```js
http.upload('/upload', {
	file: fileInput.files[0],
	name: 'file',
	formData: { category: 'avatar' },
	onUploadProgress: function (progress) {
		console.log(progress.percent);
	},
});

http.download('/export', {
	params: { id: 1 },
	fileName: 'users.xlsx',
	onDownloadProgress: function (progress) {
		console.log(progress.percent);
	},
});
```

上传使用 `FormData + XMLHttpRequest`；下载默认 `blob` 并自动保存，设置 `autoSave: false` 可只获取 `Blob`。文件名优先读取 `Content-Disposition`，其次使用 `fileName`，最后从 URL 路径推断。

### 鉴权插件

核心不感知 token 存储与刷新流程，可按需注册鉴权插件：

```js
var auth = layui.request.createAuthInterceptor({
	client: http,
	getToken: function () {
		return layui.data('mytsa').mytsa_token;
	},
	applyToken: function (token, config) {
		config.headers.Authorization = 'Bearer ' + token;
		return config;
	},
	refresh: function () {
		return http.post('/auth/refresh').then(function (response) {
			return response.data.token;
		});
	},
	onUnauthorized: function () {
		window.location.href = 'login.html';
	},
});

http.interceptors.request.use(auth.onRequest);
http.interceptors.response.use(undefined, auth.onResponseError);
```

插件只处理 `meta.auth !== false` 的请求；收到 401 后共享同一次刷新任务，并重试原请求一次。`getToken` 可以返回 Promise，失败时回退到 `fallbackToken`。

## 构建说明

Layui 的模块加载依赖 `document.currentScript` 与动态模块路径，因此构建流程采用静态拷贝与压缩，而不是将源码打入单个 bundle。Vite 仅用于本地开发服务。

构建过程会完成：

1. 拷贝 `src/` 到临时目录
2. 合并项目 CSS，减少页面样式请求
3. 压缩 HTML、CSS 与项目脚本
4. 按文件内容计算哈希并追加缓存标记
5. 原子替换 `dist/`，失败时自动回滚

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

## TP8 后端（think-response）

`server/` 目录内嵌 ThinkPHP 8 后端，配套自研 composer 包 `initearth/think-response`（`server/packages/think-response/`），提供：

- **统一响应信封（restful 严格模式）**：成功为 2xx 状态码 + `{ status: success, code, message, data, error }`；失败为 4xx/5xx 状态码 + `{ status: fail, ... }`，不存在"全部 200 + code"模式
- **枚举增强**：`HttpStatusCodeEnum` / `ResponseCodeEnum` / `TokenErrorEnum`，支持 `names/values/hasValue/toArray/toSelectArray/is/in` 与语言包描述
- **JWT 鉴权**：基于 firebase/php-jwt（HS256），`Jwt::issue/parse/refresh`（refresh 仅校验签名、忽略过期后重签）；密钥来自 `.env` 的 `TOKEN_KEY`，调试期有效期 7200 秒
- **统一异常渲染**：未授权异常自动输出 401 信封

### 环境要求

PHP >= 8.4（需启用 openssl / mbstring / json / PDO）与 Composer。

### 启动

```bash
# 安装后端依赖（含本仓库路径包 initearth/think-response）
cd server && composer update

# 复制 .env.example 为 .env 并设置 TOKEN_KEY

# 方式一：分开启动
npm run serve:api   # TP8 后端 http://127.0.0.1:8000
npm run dev         # 前端 http://localhost:5173

# 方式二：一键启动
npm run dev:all
```

推荐统一在前端端口调试：vite 已接管后端实时预览——`/admin`、`/index` 代理到 TP8，`/static/*` 由 vite 插件直接实时读取 `src/`（改文件即时生效，无需 `deploy:debug`），`/uploads` 代理后端上传目录。浏览器访问 `http://localhost:5173/admin` 即完成"登录 → 进入主界面"调试闭环。

仅调试后端接口时可用 `npm run serve:api` 直连 `http://127.0.0.1:8000`（页面资源需先 `npm run deploy:debug` 拷贝，改动后需重新拷贝）。

调试账号：`admin` / `123456`（硬编码演示账号，仅限调试环境，禁止生产使用）。

### 接口清单

| 方法 | 路径              | 鉴权 | 说明                       |
| ---- | ----------------- | ---- | -------------------------- |
| POST | `/admin/login`    | 免   | 登录，返回 JWT             |
| POST | `/admin/refresh`  | 免   | 刷新令牌（校验签名后重签） |
| GET  | `/admin/me`       | 需   | 当前用户信息与令牌载荷     |
| GET  | `/admin/secure`   | 需   | 受保护资源示例             |
| POST | `/admin/logout`   | 需   | 登出（JWT 无状态确认）     |
| GET  | `/index/debug/*`  | 免   | 延迟 / 状态码 / 损坏 JSON  |
| POST | `/index/upload`   | 免   | 上传到 `public/uploads/`   |
| GET  | `/index/download` | 免   | 下载已上传文件             |

后端采用 TP8 多应用模式：`admin` 应用承载认证接口，`index` 应用（默认应用）承载文档与测试接口。

### 契约测试

```bash
php server/packages/think-response/tests/run.php
```

### 部署到后端

```bash
npm run build:all   # 构建 dist/ 并部署到 server/public/static/
```

前端通过全局 `transformResponse`（`src/theme/request/js/request.config.js`）自动解包响应信封：成功取 `data`，失败保留完整信封供业务读取 `code / message`。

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
