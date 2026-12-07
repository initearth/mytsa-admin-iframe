# 请求模块

请求模块以 `createHttp(defaults)` 创建独立实例，不提供全局可变默认实例。模块入口为 `src/component/request/request.js`。

## 引入方式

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

## 基本用法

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

### 响应结构

成功时 Promise 解析为：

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

### 错误类型

失败时 reject `RequestError`，错误码：

| 错误码               | 说明                |
| -------------------- | ------------------- |
| `ERR_INVALID_CONFIG` | 配置无效            |
| `ERR_NETWORK`        | 网络错误            |
| `ERR_BAD_STATUS`     | HTTP 状态码不在 2xx |
| `ERR_BAD_RESPONSE`   | 响应解析失败        |
| `ERR_CANCELED`       | 请求被取消          |
| `ERR_INTERCEPTOR`    | 拦截器抛出          |
| `ERR_BUSINESS`       | 业务信封失败        |

判断方法：`layui.request.isRequestError(error)`、`layui.request.isCancel(error)`。

## 配置优先级

配置按以下顺序合并，后者优先：

```text
内置默认配置 < 全局配置 < createHttp(defaults) < 单次请求配置
```

全局配置通过 `layui.request.setGlobalDefaults(partial)` 或 `window.REQUEST_GLOBAL_DEFAULTS` 静态注入。

### 常用配置

| 配置                 | 类型       | 默认      | 说明                                         |
| -------------------- | ---------- | --------- | -------------------------------------------- |
| `url`                | `string`   | `''`      | 请求地址；绝对地址不拼接 `baseURL`           |
| `method`             | `string`   | `GET`     | HTTP 方法                                    |
| `baseURL`            | `string`   | `''`      | 基础 URL 前缀                                |
| `params`             | `Object`   | `null`    | URL 查询参数                                 |
| `paramsSerializer`   | `function` | `null`    | 自定义参数序列化                             |
| `data`               | `Object`   | `null`    | 请求体；普通对象转 JSON                      |
| `headers`            | `Object`   | `{}`      | 请求头，与实例默认合并                       |
| `timeout`            | `number`   | `30000`   | 超时（毫秒）                                 |
| `withCredentials`    | `boolean`  | `false`   | 是否携带跨域 Cookie                          |
| `responseType`       | `string`   | `json`    | `json`/text`/`blob`/`arraybuffer`/`document` |
| `validateStatus`     | `function` | `200-299` | 状态判定函数                                 |
| `transformRequest`   | `function` | `null`    | 请求数据转换                                 |
| `transformResponse`  | `function` | `null`    | 响应数据转换                                 |
| `signal`             | `object`   | `null`    | 取消信号                                     |
| `adapter`            | `function` | `null`    | 单次请求适配器覆盖                           |
| `meta`               | `Object`   | `{}`      | 业务元数据；鉴权插件读 `meta.auth`           |
| `envelope`           | `Object`   | `null`    | 业务失败信封配置                             |
| `onTask`             | `function` | `null`    | 拿到原生任务对象时调用                       |
| `onUploadProgress`   | `function` | `null`    | 上传进度回调                                 |
| `onDownloadProgress` | `function` | `null`    | 下载进度回调                                 |

`headers`、`meta`、`params`、`envelope` 按字段合并，其余字段整体覆盖。

### params 合并细节

- 实例级 `params` 会进入该实例的**每一个**请求，同名键以单次配置为准
- 单次配置传 `params: null` 可整体清空实例级参数
- 单次配置传 `params: {}` 则仍按字段合并，不会清空

### http.defaults

`http.defaults` 是实例的默认配置视图：读取返回当前生效值，写入落到实例级默认配置并对后续请求立即生效。

```js
http.defaults.timeout = 5000;
http.defaults.headers['X-Env'] = 'dev';
http.defaults = { baseURL: '/api' }; // 整体赋值等价于整体替换
```

注意：`headers`、`meta`、`params` 是按字段合并的，删除实例级对象里的某个键不会移除全局层的同名键。

## 拦截器

请求和响应拦截器都属于实例，按注册顺序 FIFO 执行。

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

## 取消请求

```js
var source = layui.request.createCancelSource();

http.get('/slow', { signal: source.signal }).catch(function (error) {
	console.log(layui.request.isCancel(error)); // true
});

source.cancel('用户取消');
```

## 上传与下载

### 上传

```js
http.upload('/upload', {
	file: fileInput.files[0],
	name: 'file',
	formData: { category: 'avatar' },
	onUploadProgress: function (progress) {
		console.log(progress.percent);
	},
});
```

使用 `FormData + XMLHttpRequest`。

### 下载

```js
http.download('/export', {
	params: { id: 1 },
	fileName: 'users.xlsx',
	onDownloadProgress: function (progress) {
		console.log(progress.percent);
	},
});
```

默认 `blob` 并自动保存，设置 `autoSave: false` 可只获取 `Blob`。文件名优先读取 `Content-Disposition`，其次使用 `fileName`，最后从 URL 路径推断。

## 鉴权插件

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

插件行为：

- 只处理 `meta.auth !== false` 的请求
- 收到 401 后共享同一次刷新任务，并重试原请求一次
- `getToken` 可以返回 Promise，失败时回退到 `fallbackToken`

## 响应信封

前端通过全局 `transformResponse`（`src/theme/request/js/request.config.js`）自动解包后端响应信封：成功取 `data`，失败保留完整信封供业务读取 `code / message`。

信封格式约定：

- 成功：2xx 状态码 + `{ status: 'success', code, message, data, error }`
- 失败：4xx/5xx 状态码 + `{ status: 'fail', ... }`

不存在"全部 200 + code"模式。

若后端以 2xx 返回 `{ status: 'fail', ... }`，模块按业务失败处理：抛出 `ERR_BUSINESS`，`error.message` 取信封的 `message`，完整信封保留在 `error.response.data`。

该行为由 `envelope` 配置控制：

```js
envelope: {
  statusKey: 'status',     // 判定失败状态的字段名
  failValue: 'fail',     // 表示失败的状态值
  throwOnFail: true,   // 置为 false 时失败信封原样返回，不抛错
}
```
