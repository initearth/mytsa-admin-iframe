import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const entrySource = await readFile(
	new URL('../src/component/request/module/index.js', import.meta.url),
	'utf8'
);
const configSource = await readFile(
	new URL('../src/theme/request/js/request.config.js', import.meta.url),
	'utf8'
);

function makeAxiosStub() {
	const requestInterceptors = [];
	const responseInterceptors = [];
	return {
		defaults: { headers: { common: {} } },
		interceptors: {
			request: {
				use(handler) {
					requestInterceptors.push(handler);
				},
			},
			response: {
				use(onFulfilled, onRejected) {
					responseInterceptors.push({ onFulfilled, onRejected });
				},
			},
		},
		requestInterceptors,
		responseInterceptors,
	};
}

function makeFetchMock(data) {
	return async () => ({
		ok: true,
		json: async () => data,
	});
}

const mockApiData = {
	accounts: {
		admin: {
			id: 1,
			name: '管理员',
			group: '超级管理员组',
			password: 'admin123',
		},
	},
	users: [],
	dashboard: {},
};

function loadConfig(token, fetchMock, search = '') {
	const axios = makeAxiosStub();
	const store = new Map();
	const match = /(?:^|[?&])mytsa_scope=([^&]*)/.exec(search);
	let scope = match ? decodeURIComponent(match[1]) : 'default';
	if (!/^[a-z0-9_-]+$/i.test(scope)) {
		scope = 'default';
	}
	if (token) {
		store.set(`mytsa:${scope}:mytsa-token`, token);
	}
	const sandbox = {
		window: { axios, location: { search } },
		localStorage: {
			getItem: (key) => (store.has(key) ? store.get(key) : null),
		},
		Object,
		fetch: fetchMock,
		TextEncoder,
		TextDecoder,
		btoa,
		atob,
	};
	vm.createContext(sandbox);
	vm.runInContext(configSource, sandbox, { filename: 'request.config.js' });
	return { axios, window: sandbox.window };
}

describe('request axios 入口', () => {
	it('Layui request 模块直接导出 window.axios', () => {
		const axios = makeAxiosStub();
		let exported = null;
		const sandbox = {
			window: { axios },
			layui: {
				define(deps, factory) {
					factory((name, value) => {
						exported = { name, value };
					});
				},
			},
		};
		vm.createContext(sandbox);
		vm.runInContext(entrySource, sandbox, { filename: 'request/index.js' });

		assert.deepEqual(exported, { name: 'request', value: axios });
	});

	it('axios 未加载时给出明确错误', () => {
		const sandbox = {
			window: {},
			layui: {
				define(deps, factory) {
					factory(() => {});
				},
			},
		};
		vm.createContext(sandbox);
		assert.throws(
			() => vm.runInContext(entrySource, sandbox, { filename: 'request/index.js' }),
			/axios 未加载/
		);
	});
});

describe('request axios 全局配置', () => {
	it('写入基础默认值并暴露令牌键', () => {
		const { axios, window } = loadConfig('');
		assert.equal(axios.defaults.baseURL, '');
		assert.equal(axios.defaults.timeout, 10000);
		assert.equal(axios.defaults.withCredentials, false);
		assert.equal(axios.defaults.validateStatus(299), true);
		assert.equal(axios.defaults.validateStatus(500), false);
		assert.equal(axios.defaults.headers.common['X-Requested-With'], 'XMLHttpRequest');
		assert.equal(window.MYTSA_AUTH_STORAGE_KEY, 'mytsa:default:mytsa-token');
	});

	it('按站点 scope 隔离令牌键', () => {
		const { window } = loadConfig('', undefined, '?mytsa_scope=demo');
		assert.equal(window.MYTSA_SITE_SCOPE, 'demo');
		assert.equal(window.MYTSA_AUTH_STORAGE_KEY, 'mytsa:demo:mytsa-token');
	});

	it('请求拦截器读取当前站点令牌', () => {
		const { axios } = loadConfig('demo-token', undefined, '?mytsa_scope=demo');
		const config = { headers: {} };
		axios.requestInterceptors[0](config);
		assert.equal(config.headers.Authorization, 'Bearer demo-token');
	});

	it('请求拦截器自动注入令牌', () => {
		const { axios } = loadConfig('abc123');
		assert.equal(axios.requestInterceptors.length, 1);
		const config = { headers: {} };
		const result = axios.requestInterceptors[0](config);
		assert.equal(result.headers.Authorization, 'Bearer abc123');
	});

	it('meta.auth=false 跳过令牌注入', () => {
		const { axios } = loadConfig('abc123');
		const config = { headers: {}, meta: { auth: false } };
		const result = axios.requestInterceptors[0](config);
		assert.equal(result.headers.Authorization, undefined);
	});

	it('Mock 接口使用内置适配器', () => {
		const { axios } = loadConfig('abc123');
		const config = { url: '/admin/me', headers: {} };
		const result = axios.requestInterceptors[0](config);
		assert.equal(typeof result.adapter, 'function');
	});

	it('Mock 登录成功签发演示令牌', async () => {
		const { axios } = loadConfig('', makeFetchMock(mockApiData));
		const config = axios.requestInterceptors[0]({
			url: '/admin/login',
			method: 'post',
			data: { username: 'admin', password: 'admin123' },
			headers: {},
			meta: { auth: false },
		});
		const response = await config.adapter(config);
		assert.equal(response.status, 200);
		assert.match(response.data.data.token, /^mock\./);
	});

	it('Mock 登录密码错误以 AxiosError 风格拒绝', async () => {
		const { axios } = loadConfig('', makeFetchMock(mockApiData));
		const config = axios.requestInterceptors[0]({
			url: '/admin/login',
			method: 'post',
			data: { username: 'admin', password: 'wrong' },
			headers: {},
			meta: { auth: false },
		});
		await assert.rejects(config.adapter(config), (error) => {
			assert.equal(error.isAxiosError, true);
			assert.equal(error.message, '用户名或密码错误');
			assert.equal(error.status, 401);
			assert.equal(error.response.status, 401);
			assert.equal(error.response.data.message, '用户名或密码错误');
			assert.equal(error.config, config);
			return true;
		});
	});

	it('Mock 无效令牌以 AxiosError 风格拒绝', async () => {
		const { axios } = loadConfig('invalid-token', makeFetchMock(mockApiData));
		const config = axios.requestInterceptors[0]({ url: '/admin/me', headers: {} });
		await assert.rejects(config.adapter(config), (error) => {
			assert.equal(error.isAxiosError, true);
			assert.equal(error.message, '登录状态无效或已过期');
			assert.equal(error.status, 401);
			assert.equal(error.response.status, 401);
			return true;
		});
	});

	it('普通接口不启用 Mock 适配器', () => {
		const { axios } = loadConfig('abc123');
		const config = { url: 'api/menu.json', headers: {} };
		const result = axios.requestInterceptors[0](config);
		assert.equal(result.adapter, undefined);
	});

	it('已存在鉴权头时不重复注入', () => {
		const { axios } = loadConfig('abc123');
		const config = { headers: { authorization: 'Custom x' } };
		const result = axios.requestInterceptors[0](config);
		assert.equal(result.headers.authorization, 'Custom x');
		assert.equal(result.headers.Authorization, undefined);
	});

	it('响应拦截器解包 success 信封', () => {
		const { axios } = loadConfig('');
		assert.equal(axios.responseInterceptors.length, 1);
		const response = axios.responseInterceptors[0].onFulfilled({
			data: { status: 'success', data: { id: 1 } },
		});
		assert.deepEqual(response.data, { id: 1 });
	});

	it('非信封响应保持原样', () => {
		const { axios } = loadConfig('');
		const payload = { count: 2, list: [] };
		const response = axios.responseInterceptors[0].onFulfilled({ data: payload });
		assert.equal(response.data, payload);
	});
});
