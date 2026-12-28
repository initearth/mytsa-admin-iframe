import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const load = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [entrySource, axiosSource, authSource, mockSource, configSource] = await Promise.all([
	load('../src/component/request/request.js'),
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
	vm.createContext(sandbox);
	vm.runInContext(axiosSource, sandbox, { filename: 'axios.min.js' });
	vm.runInContext(authSource, sandbox, { filename: 'auth.js' });
	vm.runInContext(mockSource, sandbox, { filename: 'mock-adapter.js' });
	vm.runInContext(configSource, sandbox, { filename: 'request.config.js' });
	return {
		sandbox,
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
		filename: 'request/request.js',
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
			() => vm.runInContext(entrySource, sandbox, { filename: 'request/request.js' }),
			/axios 未加载/
		);
	});
});

describe('session 认证策略', () => {
	it('仅配置按站点隔离的 session Cookie，不保存令牌', () => {
		const { auth, sandbox } = makeSandbox();
		assert.equal(auth.getConfig().mode, undefined);
		assert.equal(auth.getConfig().token, undefined);
		assert.equal(auth.getConfig().session.cookieName, 'mytsa:default:mytsa-session');
		assert.equal(auth.getConfig().session.withCredentials, true);
		assert.equal(sandbox.MYTSA_SITE_SCOPE, 'default');
		assert.equal(sandbox.MYTSA_AUTH_STORAGE_KEY, undefined);
	});

	it('按站点 scope 隔离会话 Cookie 名', () => {
		const { auth, sandbox } = makeSandbox({ search: '?mytsa_scope=demo' });
		assert.equal(sandbox.MYTSA_SITE_SCOPE, 'demo');
		assert.equal(auth.getConfig().session.cookieName, 'mytsa:demo:mytsa-session');
		assert.equal(auth.readSession('demo'), '');
	});

	it('仅对受控 API 开启 withCredentials，且不注入 Authorization', async () => {
		const { http } = makeSandbox();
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
		assert.equal(seen[0].withCredentials, true);
		assert.equal(seen[0].headers.get('Authorization'), undefined);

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
		assert.equal(seen[2].withCredentials, undefined);
		assert.equal(seen[2].headers.get('Authorization'), undefined);

		await http.request({
			url: 'https://other.com/api/health',
			adapter: async (config) => {
				seen.push(config);
				return { data: {}, status: 200, headers: {} };
			},
		});
		assert.equal(seen[3].withCredentials, undefined);
	});

	it('meta.auth=false 跳过注入', async () => {
		const { http } = makeSandbox();
		const res = await http.request({
			url: '/admin/me',
			meta: { auth: false },
			adapter: async (config) => ({
				data: { withCredentials: config.withCredentials || false },
				status: 200,
				headers: {},
			}),
		});
		assert.equal(res.data.withCredentials, false);
	});
});

describe('Mock 静态后端与 401 拦截', () => {
	it('Mock 登录写入 session Cookie，不签发 token', async () => {
		const { http, auth, cookies, fetchCalls } = makeSandbox();
		const response = await http.post('/admin/login', {
			username: 'admin',
			password: 'admin123',
		});
		assert.equal(response.status, 200);
		assert.equal(response.data.token, undefined);
		assert.match(auth.readSession(), /^session\./);
		assert.equal(auth.acceptLogin(response.data).ok, true);
		assert.match(Array.from(cookies.values()).join(';'), /session\./);
		assert.equal(fetchCalls[0].init.cache, 'no-store');
		assert.ok(fetchCalls[0].init.signal);
	});

	it('session 失效时返回 401 并触发跳转登录回调', async () => {
		const { http, auth, cookies } = makeSandbox();
		const login = await http.post('/admin/login', { username: 'admin', password: 'admin123' });
		auth.acceptLogin(login.data);
		const response = await http.get('/admin/me');
		assert.equal(response.data.username, 'admin');

		let redirected = 0;
		auth.onUnauthorized(() => {
			redirected += 1;
		});
		auth.clearSession();
		await assert.rejects(http.get('/admin/me'), (error) => error.response.status === 401);
		assert.equal(redirected, 1);
		assert.equal(cookies.size, 0);
	});

	it('401 响应统一清理会话并去重通知页面', async () => {
		const { http, auth, cookies, sandbox } = makeSandbox();
		sandbox.document.cookie =
			encodeURIComponent('mytsa:default:mytsa-session') + '=session.invalid.bad; Path=/';
		let notified = 0;
		auth.onUnauthorized(() => {
			notified += 1;
			auth.notifyUnauthorized();
		});
		await assert.rejects(http.get('/admin/me'), (error) => error.response.status === 401);
		assert.equal(notified, 1, '回调内重入通知应去重');
		assert.equal(cookies.size, 0);
	});

	it('登出撤销 session，旧 Cookie 不再可用', async () => {
		const { http, auth, cookies } = makeSandbox();
		const login = await http.post('/admin/login', { username: 'admin', password: 'admin123' });
		auth.acceptLogin(login.data);
		await http.post('/admin/logout');
		assert.equal(auth.readSession(), '');
		assert.equal(cookies.size, 0);
		await assert.rejects(http.get('/admin/me'), (error) => error.response.status === 401);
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

	it('已取消的 signal 在 Mock 适配器内被拒绝', async () => {
		const { http, sandbox } = makeSandbox();
		const controller = new AbortController();
		controller.abort();
		await assert.rejects(http.get('/admin/me', { signal: controller.signal }), (error) =>
			sandbox.axios.isCancel(error)
		);
	});
});
