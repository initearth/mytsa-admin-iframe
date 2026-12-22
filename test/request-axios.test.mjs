import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const load = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [entrySource, axiosSource, authSource, mockSource, configSource] = await Promise.all([
	load('../src/component/request/module/index.js'),
	load('../src/component/axios/axios.min.js'),
	load('../src/theme/request/js/auth.js'),
	load('../src/theme/request/js/mock-adapter.js'),
	load('../src/theme/request/js/request.config.js'),
]);

const mockApiData = {
	accounts: {
		admin: {
			id: 1,
			name: '管理员',
			group: '超级管理员组',
			password: 'admin123',
		},
		demo: {
			id: 2,
			name: '演示用户',
			group: '演示组',
			password: 'demo123',
		},
	},
	users: [{ id: 1, name: '用户一' }],
	dashboard: { metrics: { total: 1 } },
};

function makeSandbox(options = {}) {
	const store = new Map();
	const cookies = new Map();
	const fetchCalls = [];
	const document = {
		get cookie() {
			return Array.from(cookies, ([name, value]) => `${name}=${value}`).join('; ');
		},
		set cookie(value) {
			const pair = String(value).split(';')[0];
			const separator = pair.indexOf('=');
			if (separator < 0) return;
			const name = pair.slice(0, separator).trim();
			const content = pair.slice(separator + 1).trim();
			if (/Max-Age=0/i.test(value)) {
				cookies.delete(name);
			} else {
				cookies.set(name, content);
			}
		},
	};
	const search = options.search || '';
	const scopeMatch = /(?:^|[?&])mytsa_scope=([^&]*)/.exec(search);
	const scope = scopeMatch ? decodeURIComponent(scopeMatch[1]) : 'default';
	if (options.token) {
		store.set(`mytsa:${scope}:mytsa-token`, options.token);
	}
	if (options.cookie) {
		cookies.set(encodeURIComponent(`mytsa:${scope}:mytsa-session`), options.cookie);
	}
	const sandbox = {
		console,
		setTimeout,
		clearTimeout,
		Promise,
		Set,
		Map,
		Object,
		String,
		Number,
		Boolean,
		Date,
		Error,
		TypeError,
		RangeError,
		RegExp,
		Function,
		Reflect,
		Proxy,
		JSON,
		Math,
		Array,
		Uint8Array,
		ArrayBuffer,
		URL,
		URLSearchParams,
		Symbol,
		parseInt,
		parseFloat,
		isNaN,
		isFinite,
		encodeURI,
		decodeURI,
		TextEncoder,
		TextDecoder,
		btoa,
		atob,
		AbortController,
		encodeURIComponent,
		decodeURIComponent,
		document,
		localStorage: {
			getItem: (key) => (store.has(key) ? store.get(key) : null),
			setItem: (key, value) => store.set(key, String(value)),
			removeItem: (key) => store.delete(key),
		},
		location: {
			search,
			pathname: options.pathname || '/panel.html',
			protocol: 'https:',
			host: 'example.com',
		},
		fetch: async (url, init) => {
			fetchCalls.push({ url, init });
			return {
				ok: true,
				json: async () => mockApiData,
			};
		},
	};
	sandbox.window = sandbox;
	sandbox.globalThis = sandbox;
	sandbox.self = sandbox;
	if (options.authMode) {
		sandbox.MYTSA_AUTH_MODE = options.authMode;
	}
	vm.createContext(sandbox);
	vm.runInContext(axiosSource, sandbox, { filename: 'axios.min.js' });
	vm.runInContext(authSource, sandbox, { filename: 'auth.js' });
	vm.runInContext(mockSource, sandbox, { filename: 'mock-adapter.js' });
	vm.runInContext(configSource, sandbox, { filename: 'request.config.js' });
	return {
		sandbox,
		store,
		cookies,
		fetchCalls,
		axios: sandbox.axios,
		http: sandbox.MYTSA_HTTP,
		auth: sandbox.MYTSA_AUTH,
	};
}

function runEntry(sandbox) {
	let exported = null;
	const layui = {
		define(deps, factory) {
			factory((name, value) => {
				exported = { name, value };
			});
		},
	};
	vm.runInContext(entrySource, Object.assign(sandbox, { layui }), {
		filename: 'request/index.js',
	});
	return exported;
}

describe('request 模块入口与实例隔离', () => {
	it('layui.request 导出项目自有实例，不改动全局 axios', () => {
		const { sandbox, axios, http } = makeSandbox();
		const exported = runEntry(sandbox);
		assert.deepEqual(exported, { name: 'request', value: http });
		assert.notEqual(http, axios);
		assert.notEqual(axios.defaults.withCredentials, true);
		assert.equal(axios.defaults.headers.common['X-Requested-With'], undefined);
		assert.equal(http.defaults.timeout, 10000);
		assert.equal(http.defaults.withCredentials, undefined);
	});

	it('axios 未加载时给出明确错误', () => {
		const sandbox = { window: {}, layui: { define: (deps, factory) => factory(() => {}) } };
		vm.createContext(sandbox);
		assert.throws(
			() => vm.runInContext(entrySource, sandbox, { filename: 'request/index.js' }),
			/axios 未加载/
		);
	});
});

describe('双凭据认证策略', () => {
	it('默认 both 模式分开配置 token 与 session', () => {
		const { auth, sandbox } = makeSandbox();
		assert.equal(auth.getConfig().mode, 'both');
		assert.equal(auth.getConfig().token.enabled, true);
		assert.equal(auth.getConfig().session.enabled, true);
		assert.equal(auth.getConfig().token.storageKey, 'mytsa:default:mytsa-token');
		assert.equal(auth.getConfig().session.cookieName, 'mytsa:default:mytsa-session');
		assert.equal(sandbox.MYTSA_AUTH_STORAGE_KEY, 'mytsa:default:mytsa-token');
	});

	it('按站点 scope 隔离令牌键与 Cookie 名', () => {
		const { auth, sandbox } = makeSandbox({ search: '?mytsa_scope=demo' });
		assert.equal(sandbox.MYTSA_SITE_SCOPE, 'demo');
		assert.equal(auth.getConfig().token.storageKey, 'mytsa:demo:mytsa-token');
		assert.equal(auth.getConfig().session.cookieName, 'mytsa:demo:mytsa-session');
	});

	it('仅对受控 API 同时注入 token 与 session，且不覆盖显式 withCredentials', async () => {
		const { http, auth } = makeSandbox({ token: 'abc123' });
		const seen = [];
		await http.request({
			url: 'https://example.com/admin/me',
			adapter: async (config) => {
				seen.push(config);
				return {
					data: { status: 'success', data: { ok: true } },
					status: 200,
					headers: {},
				};
			},
		});
		assert.equal(seen[0].headers.get('Authorization'), 'Bearer abc123');
		assert.equal(seen[0].withCredentials, true);

		await http.request({
			url: 'https://example.com/admin/me',
			withCredentials: false,
			adapter: async (config) => {
				seen.push(config);
				return { data: {}, status: 200, headers: {} };
			},
		});
		assert.equal(seen[1].withCredentials, false);

		await http.request({
			url: 'api/menu.json',
			adapter: async (config) => {
				seen.push(config);
				return { data: {}, status: 200, headers: {} };
			},
		});
		assert.equal(seen[2].headers.get('Authorization'), undefined);
		assert.equal(seen[2].withCredentials, undefined);

		await http.request({
			url: 'https://other.com/api/health',
			adapter: async (config) => {
				seen.push(config);
				return { data: {}, status: 200, headers: {} };
			},
		});
		assert.equal(seen[3].headers.get('Authorization'), undefined);
		assert.equal(auth.getConfig().mode, 'both');
	});

	it('meta.auth=false 跳过注入', async () => {
		const { http } = makeSandbox({ token: 'abc123' });
		const res = await http.request({
			url: '/admin/me',
			meta: { auth: false },
			adapter: async (config) => ({
				data: { headers: config.headers.get('Authorization') || '' },
				status: 200,
				headers: {},
			}),
		});
		assert.equal(res.data.headers, '');
	});
});

describe('Mock 静态后端与信封', () => {
	it('Mock 登录在 both 模式下同时签发 token 与 session', async () => {
		const { http, auth, cookies, fetchCalls } = makeSandbox();
		const response = await http.post('/admin/login', {
			username: 'admin',
			password: 'admin123',
		});
		assert.equal(response.status, 200);
		assert.match(response.data.token, /^mock\./);
		assert.equal(auth.acceptLogin(response.data).ok, true);
		assert.match(auth.readToken(), /^mock\./);
		assert.match(Array.from(cookies.values()).join(';'), /session\./);
		assert.equal(fetchCalls[0].init.cache, 'no-store');
		assert.ok(fetchCalls[0].init.signal);
	});

	it('acceptLogin 在 both 模式下不要求响应必须返回 token', () => {
		const { auth, store } = makeSandbox();
		assert.equal(auth.acceptLogin({ status: 'success', data: { user: 'admin' } }).ok, true);
		assert.equal(store.size, 0);
	});

	it('token 模式下 acceptLogin 仍要求返回令牌', () => {
		const { auth } = makeSandbox({ authMode: 'token' });
		const result = auth.acceptLogin({ status: 'success', data: {} });
		assert.equal(result.ok, false);
		assert.match(result.message, /有效令牌/);
	});

	it('both 模式仅 token 有效即通过', async () => {
		const { http, auth } = makeSandbox();
		const login = await http.post('/admin/login', {
			username: 'admin',
			password: 'admin123',
		});
		auth.acceptLogin(login.data);
		auth.clearSession();
		const response = await http.get('/admin/me');
		assert.equal(response.data.username, 'admin');
		assert.equal(login.status, 200);
	});

	it('both 模式仅 session 有效即通过', async () => {
		const { http, auth } = makeSandbox();
		const login = await http.post('/admin/login', { username: 'admin', password: 'admin123' });
		auth.acceptLogin(login.data);
		auth.clearToken();
		const response = await http.get('/admin/me');
		assert.equal(response.data.username, 'admin');
	});

	it('both 模式双凭据均无效时返回 401', async () => {
		const { http } = makeSandbox({ token: 'invalid-token' });
		await assert.rejects(http.get('/admin/me'), (error) => {
			assert.equal(error.isAxiosError, true);
			assert.equal(error.response.status, 401);
			assert.equal(error.code, 'ERR_BAD_REQUEST');
			return true;
		});
	});

	it('token 模式仅 session 无效，session 模式仅 token 无效', async () => {
		const tokenOnly = makeSandbox({ authMode: 'token' });
		const tokenResp = await tokenOnly.http.post('/admin/login', {
			username: 'admin',
			password: 'admin123',
		});
		assert.ok(tokenResp.data.token);
		tokenOnly.auth.clearToken();
		tokenOnly.cookies.set(
			encodeURIComponent('mytsa:default:mytsa-session'),
			tokenOnly.auth.issue('admin', 'session', 'mytsa-static-mock-secret')
		);
		await assert.rejects(
			tokenOnly.http.get('/admin/me'),
			(error) => error.response.status === 401
		);

		const sessionOnly = makeSandbox({ authMode: 'session' });
		const sessionResp = await sessionOnly.http.post('/admin/login', {
			username: 'admin',
			password: 'admin123',
		});
		assert.equal(sessionResp.data.token, undefined);
		sessionOnly.auth.clearSession();
		sessionOnly.store.set(
			'mytsa:default:mytsa-token',
			sessionOnly.auth.issue('admin', 'mock', 'mytsa-static-mock-secret')
		);
		await assert.rejects(
			sessionOnly.http.get('/admin/me'),
			(error) => error.response.status === 401
		);
	});

	it('登出同时撤销 token 与 session，旧 token 不再可用', async () => {
		const { http, auth, cookies } = makeSandbox();
		const login = await http.post('/admin/login', {
			username: 'admin',
			password: 'admin123',
		});
		const oldToken = login.data.token;
		auth.acceptLogin(login.data);
		await http.post('/admin/logout');
		assert.equal(auth.readToken(), '');
		assert.equal(cookies.size, 0);
		await assert.rejects(
			http.request({
				url: '/admin/me',
				headers: { Authorization: 'Bearer ' + oldToken },
			}),
			(error) => error.response.status === 401
		);
	});

	it('非信封响应与第三方同名路径不被 Mock 或解包逻辑误处理', async () => {
		const { http, fetchCalls } = makeSandbox();
		const response = await http.get('https://other.com/api/health', {
			adapter: async (config) => ({
				data: { status: 'success', data: { from: 'third-party' } },
				status: 200,
				headers: {},
				config,
			}),
		});
		assert.deepEqual(response.data, { status: 'success', data: { from: 'third-party' } });
		assert.equal(fetchCalls.length, 0);
	});

	it('401 响应统一清理双凭据并通知页面', async () => {
		const { http, auth, cookies } = makeSandbox({ token: 'abc123' });
		let notified = 0;
		auth.onUnauthorized(() => {
			notified += 1;
		});
		await assert.rejects(http.get('/admin/me'), (error) => error.response.status === 401);
		assert.equal(notified, 1);
		assert.equal(auth.readToken(), '');
		assert.equal(cookies.size, 0);
	});

	it('已取消的 signal 在 Mock 适配器内被拒绝', async () => {
		const { http, sandbox } = makeSandbox();
		const controller = new AbortController();
		controller.abort();
		await assert.rejects(http.get('/admin/me', { signal: controller.signal }), (error) =>
			sandbox.axios.isCancel(error)
		);
	});
});
