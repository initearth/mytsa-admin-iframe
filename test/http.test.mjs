import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const MODULES = [
	'src/component/request/module/error.js',
	'src/component/request/module/config.js',
	'src/component/request/module/build-url.js',
	'src/component/request/module/cancel.js',
	'src/component/request/module/interceptors.js',
	'src/component/request/module/adapter/ajax.js',
	'src/component/request/module/adapter/upload.js',
	'src/component/request/module/adapter/download.js',
	'src/component/request/module/plugins/auth.js',
	'src/component/request/module/http.js',
	'src/component/request/module/index.js',
];

function loadRequest() {
	const clicks = [];
	const revoked = [];
	const urlMock = Object.assign(function URL() {}, {
		createObjectURL() {
			return 'blob:mock';
		},
		revokeObjectURL(value) {
			revoked.push(value);
		},
	});
	const documentMock = {
		createElement(tagName) {
			const link = {
				tagName,
				href: '',
				download: '',
				click() {
					clicks.push(link);
				},
			};
			return link;
		},
		body: {
			appendChild() {},
			removeChild() {},
		},
	};

	class MockXHR {
		static instances = [];
		static handler = null;

		constructor() {
			this.method = '';
			this.url = '';
			this.requestHeaders = {};
			this.responseHeaders = {};
			this.responseType = '';
			this.upload = {};
			this.status = 0;
			this.statusText = '';
			this.responseText = '';
			this.response = '';
			this.aborted = false;
			MockXHR.instances.push(this);
		}

		open(method, url) {
			this.method = method;
			this.url = url;
		}

		setRequestHeader(name, value) {
			this.requestHeaders[name] = value;
		}

		getAllResponseHeaders() {
			return Object.keys(this.responseHeaders)
				.map((key) => `${key}: ${this.responseHeaders[key]}`)
				.join('\r\n');
		}

		abort() {
			this.aborted = true;
			if (this.onabort) {
				this.onabort({ type: 'abort', target: this });
			}
		}

		send(body) {
			this.body = body;
			const result = MockXHR.handler ? MockXHR.handler(this) : {};
			if (result.uploadProgress && this.upload.onprogress) {
				this.upload.onprogress(result.uploadProgress);
			}
			if (result.downloadProgress && this.onprogress) {
				this.onprogress(result.downloadProgress);
			}
			if (result.abort) {
				this.abort();
				return;
			}
			if (result.error === 'timeout') {
				if (this.ontimeout) {
					this.ontimeout();
				}
				return;
			}
			if (result.error === 'network') {
				if (this.onerror) {
					this.onerror({ type: 'error', target: this });
				}
				return;
			}
			this.status = result.status ?? 200;
			this.statusText = result.statusText || '';
			this.responseText = result.text ?? '';
			this.response = result.response !== undefined ? result.response : this.responseText;
			this.responseHeaders = result.headers || {};
			if (this.onload) {
				this.onload();
			}
		}
	}

	const layui = {
		define(deps, factory) {
			factory(function (name, module) {
				layui[name] = module;
			});
		},
	};
	const localStorageMock = (() => {
		const store = new Map();
		return {
			getItem(key) {
				return store.has(key) ? store.get(key) : null;
			},
			setItem(key, value) {
				store.set(key, String(value));
			},
			removeItem(key) {
				store.delete(key);
			},
		};
	})();

	const context = {
		layui,
		Promise,
		Error,
		JSON,
		Object,
		Array,
		String,
		Number,
		Boolean,
		Date,
		RegExp,
		Math,
		setTimeout,
		clearTimeout,
		encodeURIComponent,
		decodeURIComponent,
		localStorage: localStorageMock,
		XMLHttpRequest: MockXHR,
		FormData,
		Blob,
		AbortController,
		URLSearchParams,
		ArrayBuffer,
		URL: urlMock,
		document: documentMock,
		console,
	};
	vm.createContext(context);

	return {
		context,
		clicks,
		revoked,
		MockXHR,
		async ready() {
			for (const file of MODULES) {
				const source = await readFile(resolve(root, file), 'utf8');
				vm.runInContext(source, context, { filename: file });
			}
			return layui.request;
		},
	};
}

async function loadApi() {
	const env = loadRequest();
	env.api = await env.ready();
	return env;
}

async function capture(promise) {
	try {
		await promise;
		return null;
	} catch (error) {
		return error;
	}
}

async function rejectsWithoutHang(promise, matcher) {
	let timer;
	const timeout = new Promise((_, reject) => {
		timer = setTimeout(() => reject(new Error('request hung')), 500);
	});
	try {
		await assert.rejects(Promise.race([promise, timeout]), matcher);
	} finally {
		clearTimeout(timer);
	}
}

test('配置优先级、参数序列化与统一响应结构正确', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({
		status: 200,
		text: '{"ok":true}',
		headers: { 'Content-Type': 'application/json' },
	});
	const http = env.api.createHttp({
		baseURL: '/api',
		timeout: 1234,
		headers: { 'X-App': 'admin' },
	});

	const response = await http.get('/users', {
		params: { page: 1, tags: ['a', 'b'] },
		headers: { 'X-App': 'request', 'X-Trace': 'trace' },
	});

	assert.equal(response.statusCode, 200);
	assert.deepEqual(response.data, { ok: true });
	assert.equal(response.raw, '{"ok":true}');
	assert.equal(response.header['Content-Type'], 'application/json');
	assert.equal(response.config.timeout, 1234);
	assert.equal(response.config.headers['X-App'], 'request');
	assert.equal(response.task, env.MockXHR.instances[0]);
	assert.equal(env.MockXHR.instances[0].url, '/api/users?page=1&tags=a&tags=b');
	assert.equal(env.MockXHR.instances[0].requestHeaders['X-Trace'], 'trace');
});

test('请求与响应拦截器按 FIFO 执行且可卸载', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({ status: 200, text: '{"value":1}' });
	const http = env.api.createHttp();
	const order = [];

	const removed = http.interceptors.request.use(function (config) {
		order.push('removed');
		return config;
	});
	http.interceptors.request.eject(removed);
	http.interceptors.request.use(function (config) {
		order.push('request-1');
		config.headers['X-One'] = '1';
		return config;
	});
	http.interceptors.request.use(function (config) {
		order.push('request-2');
		config.headers['X-Two'] = '2';
		return config;
	});
	http.interceptors.response.use(function (response) {
		order.push('response-1');
		response.data.first = true;
		return response;
	});
	http.interceptors.response.use(function (response) {
		order.push('response-2');
		response.data.second = true;
		return response;
	});

	const response = await http.get('/pipeline');

	assert.deepEqual(order, ['request-1', 'request-2', 'response-1', 'response-2']);
	assert.deepEqual(response.data, { value: 1, first: true, second: true });
	assert.equal(env.MockXHR.instances[0].requestHeaders['X-Two'], '2');
});

test('非法配置、非成功状态和错误响应使用统一错误码', async () => {
	const env = await loadApi();
	const http = env.api.createHttp();

	const invalid = await capture(http.get(''));
	assert.equal(invalid.code, 'ERR_INVALID_CONFIG');
	assert.equal(env.api.isRequestError(invalid), true);

	env.MockXHR.handler = () => ({ status: 500, text: '{"message":"boom"}' });
	const badStatus = await capture(http.get('/error'));
	assert.equal(badStatus.code, 'ERR_BAD_STATUS');
	assert.equal(badStatus.response.statusCode, 500);
	assert.equal(badStatus.response.data.message, 'boom');

	env.MockXHR.handler = () => ({ status: 200, text: 'not json' });
	const badResponse = await capture(http.get('/broken'));
	assert.equal(badResponse.code, 'ERR_BAD_RESPONSE');
});

test('取消信号会中止请求并产生 ERR_CANCELED', async () => {
	const env = await loadApi();
	const source = env.api.createCancelSource();
	env.MockXHR.handler = function () {
		source.cancel('用户取消');
		return {};
	};
	const http = env.api.createHttp();

	const error = await capture(http.get('/slow', { signal: source.signal }));
	assert.equal(error.code, 'ERR_CANCELED');
	assert.equal(env.api.isCancel(error), true);
	assert.equal(env.MockXHR.instances[0].aborted, true);
});

test('上传使用 FormData 并归一化进度', async () => {
	const env = await loadApi();
	env.MockXHR.handler = function (xhr) {
		xhr.upload.onprogress({ lengthComputable: true, loaded: 5, total: 10 });
		return { status: 200, text: '{"ok":true}' };
	};
	const http = env.api.createHttp();
	const progress = [];
	const file = new Blob(['avatar'], { type: 'text/plain' });

	const response = await http.upload('/upload', {
		file,
		fileName: 'avatar.txt',
		formData: { category: 'avatar' },
		onUploadProgress(item) {
			progress.push(item);
		},
	});

	const xhr = env.MockXHR.instances[0];
	assert.equal(xhr.method, 'POST');
	assert.equal(xhr.url, '/upload');
	assert.ok(xhr.body instanceof FormData);
	assert.equal(xhr.body.get('category'), 'avatar');
	assert.equal(xhr.body.get('file').name, 'avatar.txt');
	assert.equal(progress.length, 1);
	assert.equal(progress[0].percent, 50);
	assert.equal(response.data.ok, true);
});

test('下载默认保存 Blob 并从 Content-Disposition 解析文件名', async () => {
	const env = await loadApi();
	const blob = new Blob(['id,name'], { type: 'text/csv' });
	env.MockXHR.handler = () => ({
		status: 200,
		response: blob,
		headers: { 'Content-Disposition': "attachment; filename*=UTF-8''users.csv" },
	});
	const http = env.api.createHttp();

	const response = await http.download('/export');

	assert.equal(response.config.responseType, 'blob');
	assert.equal(response.data, blob);
	assert.equal(env.clicks.length, 1);
	assert.equal(env.clicks[0].download, 'users.csv');
	await new Promise((resolveTick) => setTimeout(resolveTick, 0));
	assert.equal(env.revoked[0], 'blob:mock');
	assert.equal(response.task, env.MockXHR.instances[0]);
});

test('鉴权插件在 token provider 失败时回退到本地 token', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({ status: 200, text: '{"ok":true}' });
	const http = env.api.createHttp();
	const auth = env.api.createAuthInterceptor({
		client: http,
		getToken() {
			return Promise.reject(new Error('provider down'));
		},
		fallbackToken: 'stored',
	});
	http.interceptors.request.use(auth.onRequest);

	await http.get('/profile');

	assert.equal(env.MockXHR.instances[0].requestHeaders.Authorization, 'Bearer stored');
});

test('并发 401 只刷新一次并使用新 token 重试', async () => {
	const env = await loadApi();
	let requestCount = 0;
	let refreshCount = 0;
	env.MockXHR.handler = function () {
		requestCount += 1;
		if (requestCount <= 2) {
			return { status: 401, text: '{"message":"unauthorized"}' };
		}
		return { status: 200, text: '{"ok":true}' };
	};
	const http = env.api.createHttp();
	const auth = env.api.createAuthInterceptor({
		client: http,
		getToken() {
			return 'old';
		},
		refresh() {
			refreshCount += 1;
			return Promise.resolve('fresh');
		},
	});
	http.interceptors.request.use(auth.onRequest);
	http.interceptors.response.use(undefined, auth.onResponseError);

	const responses = await Promise.all([http.get('/a'), http.get('/b')]);

	assert.deepEqual(
		responses.map((response) => response.statusCode),
		[200, 200]
	);
	assert.equal(refreshCount, 1);
	assert.equal(requestCount, 4);
	assert.deepEqual(
		env.MockXHR.instances.slice(0, 2).map((xhr) => xhr.requestHeaders.Authorization),
		['Bearer old', 'Bearer old']
	);
	assert.deepEqual(
		env.MockXHR.instances.slice(2).map((xhr) => xhr.requestHeaders.Authorization),
		['Bearer fresh', 'Bearer fresh']
	);
});

test('refresh 同步抛错或异步失败都不会挂起请求', async () => {
	for (const refresh of [
		function () {
			throw new Error('refresh boom');
		},
		function () {
			return Promise.reject(new Error('refresh failed'));
		},
	]) {
		const env = await loadApi();
		env.MockXHR.handler = () => ({ status: 401, text: '{"message":"unauthorized"}' });
		const http = env.api.createHttp();
		const auth = env.api.createAuthInterceptor({
			client: http,
			getToken() {
				return 'old';
			},
			refresh,
		});
		http.interceptors.request.use(auth.onRequest);
		http.interceptors.response.use(undefined, auth.onResponseError);

		await rejectsWithoutHang(http.get('/x'), (error) => error.code === 'ERR_BAD_STATUS');
		assert.equal(env.MockXHR.instances.length, 1);
	}
});

test('全局基础配置按最低优先级合并且可被实例与单次配置覆盖', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({
		status: 200,
		text: '{}',
		headers: { 'Content-Type': 'application/json' },
	});

	// 模拟 theme/request/js/request.config.js 的 window 注入
	env.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			baseURL: '/gateway',
			timeout: 10000,
			headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
		},
	};

	const http = env.api.createHttp({ timeout: 5000, headers: { 'X-App': 'admin' } });
	const response = await http.get('/users', { headers: { 'X-Trace': 'trace' } });

	const xhr = env.MockXHR.instances[0];
	assert.equal(xhr.url, '/gateway/users');
	assert.equal(response.config.timeout, 5000, '实例 defaults 覆盖全局 timeout');
	assert.equal(xhr.requestHeaders['X-Requested-With'], 'XMLHttpRequest');
	assert.equal(xhr.requestHeaders.Accept, 'application/json');
	assert.equal(xhr.requestHeaders['X-App'], 'admin');
	assert.equal(xhr.requestHeaders['X-Trace'], 'trace');

	// 单次配置覆盖全局 headers 的同名字段
	await http.get('/once', { headers: { Accept: 'text/plain' } });
	assert.equal(env.MockXHR.instances[1].requestHeaders.Accept, 'text/plain');
	assert.equal(
		env.MockXHR.instances[1].requestHeaders['X-Requested-With'],
		'XMLHttpRequest',
		'全局 headers 其余字段保持合并'
	);

	// setGlobalDefaults 运行时合并；不传 headers 时仅补齐全局值
	env.api.setGlobalDefaults({ headers: { 'X-Global-Late': '1' } });
	await http.get('/late');
	assert.equal(env.MockXHR.instances[2].requestHeaders['X-Global-Late'], '1');

	// 未注入 window 时（如模块化环境）不报错，行为与内置默认一致
	const bare = await loadApi();
	bare.MockXHR.handler = () => ({ status: 200, text: '{}' });
	const plain = bare.api.createHttp();
	const plainResponse = await plain.get('/plain');
	assert.equal(plainResponse.config.timeout, 30000, '无全局注入时使用内置默认超时');
});

test('全局令牌鉴权自动携带、可跳过且不覆盖实例级头', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({
		status: 200,
		text: '{}',
		headers: { 'Content-Type': 'application/json' },
	});

	// 模拟 request.config.js 注入的全局鉴权配置
	env.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
		},
	};
	env.context.localStorage.setItem('mytsa-token', 'abc123');

	const http = env.api.createHttp();
	await http.get('/secure');
	assert.equal(
		env.MockXHR.instances[0].requestHeaders.Authorization,
		'Bearer abc123',
		'localStorage 中的令牌自动携带'
	);

	// meta.auth === false 的请求（如登录本身）跳过注入
	await http.post('/login', {}, { meta: { auth: false } });
	assert.equal(env.MockXHR.instances[1].requestHeaders.Authorization, undefined);

	// 实例拦截器已写入的头不被全局覆盖
	const authed = env.api.createHttp();
	authed.interceptors.request.use(function (config) {
		config.headers = config.headers || {};
		config.headers.Authorization = 'Bearer instance-token';
		return config;
	});
	await authed.get('/instance');
	assert.equal(env.MockXHR.instances[2].requestHeaders.Authorization, 'Bearer instance-token');

	// 未配置 auth 时行为不变
	const bare = await loadApi();
	bare.MockXHR.handler = () => ({ status: 200, text: '{}' });
	await bare.api.createHttp().get('/plain');
	assert.equal(bare.MockXHR.instances[0].requestHeaders.Authorization, undefined);
});

test('请求模块不依赖浏览器全局 require', async () => {
	for (const file of MODULES) {
		const source = await readFile(resolve(root, file), 'utf8');
		assert.equal(/\brequire\s*\(/.test(source), false, `${file} 不应调用 require()`);
	}
});

test('401 重试不会重复拼接 URL 参数', async () => {
	const env = await loadApi();
	let requestCount = 0;
	env.MockXHR.handler = () => {
		requestCount += 1;
		return requestCount === 1
			? { status: 401, text: '{"message":"unauthorized"}' }
			: { status: 200, text: '{"ok":true}' };
	};
	const http = env.api.createHttp({ baseURL: '/api' });
	const auth = env.api.createAuthInterceptor({
		client: http,
		getToken() {
			return 'old';
		},
		refresh() {
			return Promise.resolve('fresh');
		},
	});
	http.interceptors.request.use(auth.onRequest);
	http.interceptors.response.use(undefined, auth.onResponseError);

	await http.get('/users', { params: { page: 1 } });

	assert.equal(env.MockXHR.instances[0].url, '/api/users?page=1', '首次请求 URL 正确');
	assert.equal(
		env.MockXHR.instances[1].url,
		'/api/users?page=1',
		'重试请求应复用已拼好的 URL，params 不可被二次拼接'
	);
});

test('401 重试不会二次转换请求体', async () => {
	const env = await loadApi();
	let requestCount = 0;
	env.MockXHR.handler = () => {
		requestCount += 1;
		return requestCount === 1
			? { status: 401, text: '{"message":"unauthorized"}' }
			: { status: 200, text: '{"ok":true}' };
	};
	const received = [];
	const http = env.api.createHttp({
		baseURL: '/api',
		transformRequest(data) {
			received.push(typeof data);
			return JSON.stringify({ wrapped: data });
		},
	});
	const auth = env.api.createAuthInterceptor({
		client: http,
		getToken() {
			return 'old';
		},
		refresh() {
			return Promise.resolve('fresh');
		},
	});
	http.interceptors.request.use(auth.onRequest);
	http.interceptors.response.use(undefined, auth.onResponseError);

	await http.post('/users', { name: 'x' });

	assert.deepEqual(
		received,
		['object', 'object'],
		'重试时 transformRequest 应再次收到原始对象，而不是已序列化的字符串'
	);
	assert.equal(
		env.MockXHR.instances[1].body,
		'{"wrapped":{"name":"x"}}',
		'重试请求体不应被二次包装'
	);
});

test('错误对象序列化时对令牌脱敏', async () => {
	const env = await loadApi();
	env.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
		},
	};
	env.MockXHR.handler = () => ({ status: 500, text: '{"message":"boom"}' });
	env.context.localStorage.setItem('mytsa-token', 'SECRET-TOKEN');

	const http = env.api.createHttp();
	const error = await capture(http.get('/secure'));

	assert.ok(error, '应返回错误对象');
	const dumped = JSON.stringify(error);
	assert.equal(dumped.includes('SECRET-TOKEN'), false, '错误序列化不应包含明文令牌');
	assert.equal(dumped.includes('"Authorization":"***"'), true, '鉴权头应被替换为掩码占位');
	assert.equal(
		error.config.headers.Authorization,
		'Bearer SECRET-TOKEN',
		'错误对象上仍应保留原始请求头，便于排查'
	);
});

test('响应拦截器抛出的异常被包装为 RequestError', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({ status: 200, text: '{"ok":true}' });
	const http = env.api.createHttp();
	http.interceptors.response.use(() => {
		throw new Error('响应拦截器内部异常');
	});

	const error = await capture(http.get('/x'));

	assert.ok(error, '应返回错误对象');
	assert.equal(error.isRequestError, true, '响应拦截器异常应包装为 RequestError');
	assert.equal(error.code, 'ERR_INTERCEPTOR', '应归类为拦截器错误');
	assert.equal(error.message, '响应拦截器内部异常', '应保留原始错误信息');
});

test('拦截器可删除全局注入的鉴权头以跳过携带', async () => {
	const env = await loadApi();
	env.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
		},
	};
	env.MockXHR.handler = () => ({ status: 200, text: '{}' });
	env.context.localStorage.setItem('mytsa-token', 'tok');

	const http = env.api.createHttp();
	http.interceptors.request.use((config) => {
		delete config.headers.Authorization;
		return config;
	});
	await http.get('/x');
	assert.equal(
		env.MockXHR.instances[0].requestHeaders.Authorization,
		undefined,
		'拦截器删除鉴权头后不应被重新注入'
	);

	// 拦截器声明 meta.auth = false 同样可以关闭携带
	const opted = await loadApi();
	opted.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
		},
	};
	opted.MockXHR.handler = () => ({ status: 200, text: '{}' });
	opted.context.localStorage.setItem('mytsa-token', 'tok');
	const optedHttp = opted.api.createHttp();
	optedHttp.interceptors.request.use((config) => {
		config.meta.auth = false;
		return config;
	});
	await optedHttp.get('/x');
	assert.equal(
		opted.MockXHR.instances[0].requestHeaders.Authorization,
		undefined,
		'拦截器声明 meta.auth = false 后不应携带令牌'
	);
});

test('全局令牌按站点 scope 隔离存储', async () => {
	const env = await loadApi();
	env.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			auth: {
				header: 'Authorization',
				scheme: 'Bearer',
				storageKey: 'mytsa-token',
				scope: 'default',
			},
		},
	};
	env.MockXHR.handler = () => ({ status: 200, text: '{}' });
	env.context.localStorage.setItem('mytsa-token', 'unscoped-token');
	env.context.localStorage.setItem('mytsa:default:mytsa-token', 'scoped-token');

	const http = env.api.createHttp();
	await http.get('/x');

	assert.equal(
		env.MockXHR.instances[0].requestHeaders.Authorization,
		'Bearer scoped-token',
		'应读取站点隔离后的令牌'
	);
	assert.equal(
		http.getAuthStorageKey(),
		'mytsa:default:mytsa-token',
		'令牌键名应与 storage.js 的站点前缀一致'
	);

	// 未声明 scope 时保持原有行为，直接读 storageKey
	const bare = await loadApi();
	bare.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
		},
	};
	bare.MockXHR.handler = () => ({ status: 200, text: '{}' });
	bare.context.localStorage.setItem('mytsa-token', 'plain-token');
	const bareHttp = bare.api.createHttp();
	await bareHttp.get('/x');
	assert.equal(
		bare.MockXHR.instances[0].requestHeaders.Authorization,
		'Bearer plain-token',
		'未配置 scope 时沿用原键名'
	);
	assert.equal(bareHttp.getAuthStorageKey(), 'mytsa-token');
});

test('请求模块的令牌 scope 与站点配置保持一致', async () => {
	const configFile = 'src/theme/request/js/request.config.js';
	const configSource = await readFile(resolve(root, configFile), 'utf8');
	const env = await loadApi();
	env.context.window = {};
	vm.runInContext(configSource, env.context, { filename: configFile });

	const siteConfig = JSON.parse(
		await readFile(resolve(root, 'src/api/mytsa.config.json'), 'utf8')
	);
	const requestDefaults = env.context.window.REQUEST_GLOBAL_DEFAULTS;

	assert.equal(
		requestDefaults.auth.scope,
		siteConfig.site && siteConfig.site.scope,
		'request.config.js 的 auth.scope 必须与 mytsa.config.json 的 site.scope 一致，' +
			'否则令牌与主题会落在不同的站点前缀下'
	);
});

test('全局 transformResponse 解析 JSON 文本并解包响应信封', async () => {
	const env = await loadApi();

	// 直接执行生产配置，避免测试副本与真实实现脱节
	const configFile = 'src/theme/request/js/request.config.js';
	const configSource = await readFile(resolve(root, configFile), 'utf8');
	env.context.window = {};
	vm.runInContext(configSource, env.context, { filename: configFile });

	env.MockXHR.handler = () => ({
		status: 200,
		text: '{"status":"success","data":{"site":{"scope":"default"}}}',
		headers: { 'Content-Type': 'application/json' },
	});

	const http = env.api.createHttp();
	const res = await http.get('/config');
	assert.equal(typeof res.data, 'object', '原始 JSON 文本应被解析为对象');
	assert.equal(res.data.site.scope, 'default', '成功信封应解包 data 字段');

	env.MockXHR.handler = () => ({
		status: 200,
		text: '{"code":0,"count":1000,"data":[{"id":1}]}',
		headers: { 'Content-Type': 'application/json' },
	});
	const local = await http.get('/local.json');
	// 未声明 status 的响应不是信封，应原样返回，避免吞掉 count 等同级字段
	assert.equal(local.data.code, 0, '无 status 的响应应保留原始字段');
	assert.equal(local.data.count, 1000, '无 status 的响应不应丢失 count');
	assert.ok(Array.isArray(local.data.data), '无 status 的响应不应被解包成 data 字段');
	assert.equal(local.data.data[0].id, 1);

	env.MockXHR.handler = () => ({
		status: 200,
		text: '{"status":"fail","code":"ERR","message":"bad"}',
		headers: { 'Content-Type': 'application/json' },
	});
	// 失败信封默认按业务失败处理：抛 ERR_BUSINESS，完整信封保留在 error.response.data
	const failError = await capture(http.get('/fail'));
	assert.equal(failError.code, 'ERR_BUSINESS');
	assert.equal(failError.message, 'bad');
	assert.equal(failError.response.data.status, 'fail');
	assert.equal(failError.response.data.code, 'ERR');

	// 关闭业务失败判定后，失败信封原样返回给调用方
	const tolerant = env.api.createHttp({ envelope: { throwOnFail: false } });
	const failed = await tolerant.get('/fail');
	assert.equal(failed.data.status, 'fail', '失败信封应保留完整对象');
	assert.equal(failed.data.message, 'bad');

	env.MockXHR.handler = () => ({ status: 200, text: 'plain text' });
	const text = await http.get('/plain', { responseType: 'text' });
	assert.equal(text.data, 'plain text', 'responseType=text 时不应解析 JSON');
});

test('实例级 params 按字段合并并可显式清空', async () => {
	const env = await loadApi();
	env.MockXHR.handler = () => ({ status: 200, text: '{"ok":true}' });
	const http = env.api.createHttp({ baseURL: '/api', params: { tenant: 'acme', page: 1 } });

	await http.get('/a', { params: { page: 9 } });
	await http.get('/b');
	await http.get('/c', { params: null });
	await http.get('/d', { params: {} });

	// 同名键以单次配置为准
	assert.equal(env.MockXHR.instances[0].url, '/api/a?tenant=acme&page=9');
	// 实例级 params 会进入该实例的每个请求
	assert.equal(env.MockXHR.instances[1].url, '/api/b?tenant=acme&page=1');
	// params: null 整体清空实例级参数
	assert.equal(env.MockXHR.instances[2].url, '/api/c');
	// params: {} 不清空，仍按字段合并
	assert.equal(env.MockXHR.instances[3].url, '/api/d?tenant=acme&page=1');
});

test('http.defaults 写入后对后续请求实时生效', async () => {
	const env = await loadApi();
	env.context.window = {
		REQUEST_GLOBAL_DEFAULTS: {
			timeout: 10000,
			headers: { 'X-Requested-With': 'XMLHttpRequest' },
		},
	};
	env.MockXHR.handler = () => ({ status: 200, text: '{"ok":true}' });
	const http = env.api.createHttp({ baseURL: '/api', timeout: 1000 });

	// 读取返回当前生效值：实例级优先于全局层
	assert.equal(http.defaults.timeout, 1000);
	assert.equal(http.defaults.baseURL, '/api');
	// 全局层独有的字段也能读到
	assert.equal(http.defaults.headers['X-Requested-With'], 'XMLHttpRequest');

	// 写入落到实例级 defaults，对后续请求立即生效
	http.defaults.timeout = 9999;
	http.defaults.baseURL = '/changed';
	const res = await http.get('/x');
	assert.equal(res.config.timeout, 9999);
	assert.equal(env.MockXHR.instances[0].url, '/changed/x');

	// 嵌套对象（headers）同样实时生效
	http.defaults.headers['X-Runtime'] = 'yes';
	await http.get('/y');
	assert.equal(env.MockXHR.instances[1].requestHeaders['X-Runtime'], 'yes');

	// 未配置实例级超时时读到的是全局层值，改写后同样生效
	const plain = env.api.createHttp();
	assert.equal(plain.defaults.timeout, 10000);
	plain.defaults.timeout = 3000;
	const plainRes = await plain.get('/z');
	assert.equal(plainRes.config.timeout, 3000);

	// 整体赋值同样生效：整体替换实例级默认配置
	http.defaults = { baseURL: '/replaced', timeout: 2000 };
	const replaced = await http.get('/w');
	assert.equal(replaced.config.timeout, 2000);
	assert.equal(env.MockXHR.instances[3].url, '/replaced/w');
});

test('HTTP 2xx 的业务失败信封抛出 ERR_BUSINESS', async () => {
	const env = await loadApi();
	// 直接执行生产配置，避免测试副本与真实实现脱节
	const configFile = 'src/theme/request/js/request.config.js';
	const configSource = await readFile(resolve(root, configFile), 'utf8');
	env.context.window = {};
	vm.runInContext(configSource, env.context, { filename: configFile });

	env.MockXHR.handler = () => ({
		status: 200,
		text: '{"status":"fail","code":"E1001","message":"余额不足"}',
		headers: { 'Content-Type': 'application/json' },
	});

	const http = env.api.createHttp();
	const error = await capture(http.get('/biz'));
	assert.ok(error, '业务失败信封应 reject');
	assert.equal(error.isRequestError, true);
	assert.equal(error.code, 'ERR_BUSINESS');
	assert.equal(error.message, '余额不足');
	assert.deepEqual(error.response.data, {
		status: 'fail',
		code: 'E1001',
		message: '余额不足',
	});

	// 关闭业务失败判定后，失败信封原样返回，不抛错
	const tolerant = env.api.createHttp({ envelope: { throwOnFail: false } });
	const res = await tolerant.get('/biz');
	assert.equal(res.data.status, 'fail');
	assert.equal(res.data.message, '余额不足');

	// 成功信封与非信封响应不受影响
	env.MockXHR.handler = () => ({
		status: 200,
		text: '{"status":"success","data":{"id":1}}',
		headers: { 'Content-Type': 'application/json' },
	});
	const ok = await http.get('/ok');
	assert.deepEqual(ok.data, { id: 1 });
});
