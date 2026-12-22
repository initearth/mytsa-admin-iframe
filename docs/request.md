# 请求模块

请求模块基于 [axios](https://axios-http.com/docs/intro) 原生 API：全局 `window.axios` 保持原始状态，`src/theme/request/js/request.config.js` 通过 `axios.create()` 创建项目自有实例 `window.MYTSA_HTTP`，`layui.request` 导出该实例。认证策略在 `src/theme/request/js/auth.js`，静态 Mock 在 `src/theme/request/js/mock-adapter.js`。

## 引入方式

请求页按以下顺序引入资源：`layui.js` → `axios.min.js` → `request.js` → `auth.js` → `mock-adapter.js` → `request.config.js`，之后即可在业务脚本中使用：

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
		http.get('/api/users', { params: { page: 1 } });
	});
</script>
```

## 基本用法

`layui.request` 就是 axios 实例，直接调用 axios 原生方法：

```js
var http = layui.request; // 或 window.MYTSA_HTTP

http.get('/users', { params: { page: 1 } }).then(function (response) {
	console.log(response.data, response.status, response.headers);
});

http.post('/users', { name: 'new' }, { timeout: 5000 });
http.put('/users/1', { name: 'updated' });
http.patch('/users/1', { name: 'patched' });
http.delete('/users/1');
http.head('/users');
http.options('/users');

// 通用请求方法
http.request({ url: '/users', method: 'POST', data: { name: 'new' } });

// 创建独立实例，实例配置优先于全局默认配置
var api = axios.create({ baseURL: '/api', timeout: 8000 });
```

### 响应结构

成功时 Promise 解析为 axios 原生响应对象：

```js
{
  data,        // 响应体（受控 API 的成功信封已解包）
  status,      // HTTP 状态码
  statusText,  // 状态文本
  headers,     // 响应头
  config,      // 最终生效的请求配置
  request,     // 底层请求对象（浏览器为 XMLHttpRequest）
}
```

### 错误判断

失败时 reject axios 原生 `AxiosError`，按原生方式判断：

```js
axios.get('/api/not-exist').catch(function (error) {
	if (!axios.isAxiosError(error)) {
		console.error('非 axios 错误：', error);
		return;
	}
	console.log(error.code, error.message);
	console.log(error.response && error.response.status);
	if (error.code === 'ECONNABORTED') {
		console.log('请求超时');
	}
});
```

常用原生错误码：`ECONNABORTED`（超时）、`ERR_NETWORK`（网络/CORS）、`ERR_BAD_REQUEST`（4xx）、`ERR_BAD_RESPONSE`（5xx 或解析失败）。取消请求请用 `axios.isCancel(error)`，不要依据错误码判断。

## 配置优先级

配置按以下顺序合并，后者优先：

```text
axios 内置默认配置 < request.config.js 全局默认配置 < axios.create(config) < 单次请求配置
```

全局默认配置只改 `src/theme/request/js/request.config.js`；该文件在请求页脚本顺序中生效。

### 常用配置

| 配置                 | 类型       | 默认      | 说明                                          |
| -------------------- | ---------- | --------- | --------------------------------------------- |
| `url`                | `string`   | `''`      | 请求地址；绝对地址不拼接 `baseURL`            |
| `method`             | `string`   | `GET`     | HTTP 方法                                     |
| `baseURL`            | `string`   | `''`      | 基础 URL 前缀                                 |
| `params`             | `Object`   | `null`    | URL 查询参数                                  |
| `paramsSerializer`   | `function` | `null`    | 自定义查询参数序列化                          |
| `data`               | `Object`   | `null`    | 请求体；普通对象默认序列化为 JSON             |
| `headers`            | `Object`   | `{}`      | 请求头                                        |
| `timeout`            | `number`   | `0`       | 超时（毫秒），由全局配置统一设置              |
| `withCredentials`    | `boolean`  | `false`   | 是否携带跨域 Cookie                           |
| `responseType`       | `string`   | `json`    | `json`/`text`/`blob`/`arraybuffer`/`document` |
| `validateStatus`     | `function` | `200-299` | 状态判定函数                                  |
| `transformRequest`   | `function` | 内置      | 请求数据转换                                  |
| `transformResponse`  | `function` | 内置      | 响应数据转换                                  |
| `signal`             | `object`   | `null`    | `AbortController` 的取消信号                  |
| `adapter`            | `function` | `xhr`     | 自定义适配器 `config => Promise<response>`    |
| `onUploadProgress`   | `function` | `null`    | 上传进度回调                                  |
| `onDownloadProgress` | `function` | `null`    | 下载进度回调                                  |

自定义 `adapter` 返回的响应至少包含 `{ data, status, statusText, headers, config }`，便于用本地数据模拟后端。

### 实例默认配置

`axios.create(config)` 返回的实例通过 `defaults` 读写实例级配置，写入对后续请求立即生效：

```js
var api = axios.create({ baseURL: '/api' });
api.defaults.timeout = 5000;
api.defaults.headers.common['X-Env'] = 'dev';
```

## 拦截器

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

## 取消请求

使用原生 `AbortController` + `signal`，并用 `axios.isCancel(error)` 判断：

```js
var controller = new AbortController();

axios.get('/slow', { signal: controller.signal }).catch(function (error) {
	if (axios.isCancel(error)) {
		console.log('请求已取消：' + error.message);
	}
});

controller.abort();
```

## 上传与下载

### 上传

用 `FormData`（或 `axios.toFormData`）组装文件与附加字段，直接传给 `post`：

```js
var formData = axios.toFormData({ category: 'avatar' });
formData.append('file', fileInput.files[0]);

axios.post('/upload', formData, {
	onUploadProgress: function (event) {
		console.log(event.loaded + '/' + event.total);
	},
});
```

不要手动设置 `Content-Type`，由浏览器生成 multipart boundary。

### 下载

用 `responseType: 'blob'` 获取 `Blob`，再通过 `URL.createObjectURL` 触发浏览器保存：

```js
axios
	.get('/export', {
		params: { id: 1 },
		responseType: 'blob',
		onDownloadProgress: function (event) {
			console.log(event.loaded + '/' + event.total);
		},
	})
	.then(function (response) {
		var blob = response.data;
		var url = URL.createObjectURL(blob);
		var link = document.createElement('a');
		link.href = url;
		link.download = 'users.xlsx';
		link.click();
		URL.revokeObjectURL(url);
	});
```

## 鉴权

`src/theme/request/js/auth.js` 将 token 与 session 分开配置，由统一策略执行；默认 `both`，**二者满足一项即可**：

| 模式 | 配置值    | 前端行为                                                                      | 后端校验           |
| ---- | --------- | ----------------------------------------------------------------------------- | ------------------ |
| 令牌 | `token`   | 从 `window.MYTSA_AUTH_STORAGE_KEY` 读取令牌，注入 `Authorization: Bearer ...` | 校验 Bearer 令牌   |
| 会话 | `session` | 不读写令牌，开启 `withCredentials: true`，由浏览器携带 Cookie                 | 校验服务端 Session |
| 两者 | `both`    | 同时尝试 token 与 session 两条通道                                            | 任一有效即通过     |

配置入口 `window.MYTSA_AUTH_CONFIG` 分开给出 `token`（`storageKey`、`header`、`scheme`、`ttl`）与 `session`（`cookieName`、`withCredentials`、`ttl`）参数，以及受控 API 前缀 `apiPrefixes: ['/admin', '/api']`。仅在受控 API 上同时注入双凭据；静态资源与第三方地址不注入凭据、不改写 `withCredentials`。`meta.auth === false` 可跳过注入。

如需覆盖默认模式，须在加载 `auth.js` 前声明 `window.MYTSA_AUTH_MODE = 'token' | 'session' | 'both'`。

统一策略接口：

- `window.MYTSA_AUTH.acceptLogin(response.data)`：登录成功后按模式保存凭据；`both` 下后端只下发 Cookie（不返回 token）也算成功
- `window.MYTSA_AUTH.resolveSubject(credentials, verifyToken, verifySession)`：both 的唯一 OR 判定点
- `window.MYTSA_AUTH.revoke()`：同时清理 token 与 session Cookie
- `window.MYTSA_AUTH.onUnauthorized(handler)`：受控 API 返回 401 时，响应拦截器先清理双凭据再回调页面（如 `panel.html` 注册跳转登录）

业务侧接口：

- `POST /admin/login`：`token` / `both` 模式返回 `token`，`session` 模式只依赖 Cookie
- `GET /admin/me`：进入后台前校验登录状态，任一凭据有效即通过
- `POST /admin/logout`：同时撤销 token 与 session，前端再清理本地凭据并跳转登录页

接入真实后端时，在加载 `mock-adapter.js` 前设置 `window.MYTSA_MOCK_API = false`。Session Cookie 必须由后端设置 `HttpOnly`、`Secure`、`SameSite`；跨域时后端需要返回 `Access-Control-Allow-Credentials: true` 且不能将 `Access-Control-Allow-Origin` 设为 `*`。

## 响应信封

`src/theme/request/js/request.config.js` 的响应拦截器仅对受控 API 解包信封：成功响应取 `data`，失败信封保留完整内容供业务读取 `code / message`，非信封响应（本地 JSON、第三方接口）原样返回。

信封格式约定：

- 成功：2xx 状态码 + `{ status: 'success', code, message, data, error }`
- 失败：4xx/5xx 状态码 + `{ status: 'fail', ... }`

不存在“全部 200 + code”模式。业务是否失败由调用方读取 `response.data.status === 'fail'` 判断；HTTP 与网络异常仍按 axios 原生错误方式处理。
