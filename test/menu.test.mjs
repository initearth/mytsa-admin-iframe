import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const MENU_URL = new URL('../src/component/mytsa/module/menu.js', import.meta.url);
const source = await readFile(MENU_URL, 'utf8');

const REQUEST_MODULES = [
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

function createJQuery(state) {
	function $() {
		const chain = {
			length: 0,
			html(value) {
				if (value !== undefined) {
					state.html = String(value);
				}
				return chain;
			},
			height() {
				return chain;
			},
			on(event, selector, handler) {
				if (typeof selector === 'function') {
					handler = selector;
					selector = '*';
				}
				state.handlers[selector] = handler;
				return chain;
			},
			attr(name) {
				return state.currentAttrs[name];
			},
			is() {
				return false;
			},
			parent() {
				return chain;
			},
			prev() {
				return chain;
			},
			find() {
				return chain;
			},
			siblings() {
				return chain;
			},
			children() {
				return chain;
			},
			each() {
				return chain;
			},
			filter() {
				return chain;
			},
			removeClass() {
				return chain;
			},
			addClass() {
				return chain;
			},
			animate() {
				return chain;
			},
			promise() {
				return { done() {} };
			},
			offset() {
				return { top: 0, left: 0 };
			},
			width() {
				return 220;
			},
			height2() {
				return 0;
			},
			text() {
				return '';
			},
		};
		return chain;
	}
	$.each = function (list, callback) {
		(list || []).forEach((item, index) => callback(index, item));
	};
	$.isArray = Array.isArray;
	return $;
}

function createAjaxMock(state, options) {
	return function (settings) {
		state.ajax.push(settings);
		const handlers = { done: [], fail: [] };
		const chain = {
			done(callback) {
				handlers.done.push(callback);
				return chain;
			},
			fail(callback) {
				handlers.fail.push(callback);
				return chain;
			},
		};
		Promise.resolve().then(() => {
			if (options.fail) {
				handlers.fail.forEach((callback) => callback({ status: 0 }, options.fail));
			} else {
				handlers.done.forEach((callback) => callback(options.data || []));
			}
		});
		return chain;
	};
}

function loadMenu(options = {}) {
	const state = { html: '', ajax: [], handlers: {}, currentAttrs: {} };

	const $ = createJQuery(state);
	$.ajax = createAjaxMock(state, options);

	const sandbox = {
		layui: {
			jquery: $,
			element: { init() {} },
			define(deps, factory) {
				const exports = (name, value) => {
					sandbox.exported = value;
				};
				if (typeof deps === 'function') {
					deps(exports);
				} else {
					factory(exports);
				}
			},
		},
		Promise,
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return { api: sandbox.exported, state };
}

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
		this.responseText = '';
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

	abort() {}

	send() {
		const result = MockXHR.handler ? MockXHR.handler(this) : {};
		this.status = result.status ?? 200;
		this.responseText = result.text ?? '';
		this.response = this.responseText;
		this.responseHeaders = result.headers || {};
		if (this.onload) {
			this.onload();
		}
	}
}

// 载入真实 request 模块，验证菜单请求确实经过它（并携带全局鉴权头）
async function loadMenuWithRequest(options = {}) {
	const state = { html: '', ajax: [], handlers: {}, currentAttrs: {} };

	const $ = createJQuery(state);
	$.ajax = createAjaxMock(state, options);

	const store = new Map();
	const localStorageMock = {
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

	const layui = {
		jquery: $,
		element: { init() {} },
		define(deps, factory) {
			const exports = (name, value) => {
				layui[name] = value;
				sandbox.exported = value;
			};
			if (typeof deps === 'function') {
				deps(exports);
			} else {
				factory(exports);
			}
		},
	};

	const sandbox = {
		layui,
		window: {
			REQUEST_GLOBAL_DEFAULTS: options.globalDefaults || {},
		},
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
		URL: Object.assign(function URL() {}, {
			createObjectURL: () => 'blob:mock',
			revokeObjectURL() {},
		}),
		document: {
			createElement: () => ({ click() {} }),
			body: { appendChild() {}, removeChild() {} },
		},
		console,
	};
	vm.createContext(sandbox);

	for (const file of REQUEST_MODULES) {
		const moduleSource = await readFile(new URL('../' + file, import.meta.url), 'utf8');
		vm.runInContext(moduleSource, sandbox, { filename: file });
	}
	vm.runInContext(source, sandbox);

	return { api: layui.menu, state, sandbox, MockXHR, localStorage: localStorageMock };
}

function flush() {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('menu 渲染', () => {
	it('async 关闭时同步渲染，不再有额外延迟', () => {
		const env = loadMenu();
		let done = 0;

		env.api.render({
			elem: 'nav',
			async: false,
			parseData: false,
			data: [],
			done() {
				done++;
			},
		});

		assert.match(env.state.html, /暂无菜单数据/);
		assert.equal(done, 1);
		assert.equal(env.state.ajax.length, 0);
	});

	it('默认使用 GET 请求并渲染菜单', async () => {
		const env = loadMenu({
			data: [{ id: '1', title: '首页', icon: 'layui-icon-home', type: 1 }],
		});
		let done = 0;

		env.api.render({
			elem: 'nav',
			url: 'api/menu.json',
			parseData: false,
			done() {
				done++;
			},
		});
		await flush();

		assert.equal(env.state.ajax[0].type, 'GET');
		assert.match(env.state.html, /首页/);
		assert.equal(done, 1);
	});

	it('指定 POST 时复用同一请求函数', async () => {
		const env = loadMenu({ data: [] });

		env.api.render({
			elem: 'nav',
			url: 'api/menu',
			method: 'POST',
			parseData: false,
		});
		await flush();

		assert.equal(env.state.ajax[0].type, 'POST');
		assert.equal(env.state.ajax[0].dataType, 'json');
	});

	it('请求失败时返回可读错误文案', async () => {
		const env = loadMenu({ fail: 'timeout' });
		let message = '';

		env.api.render({
			elem: 'nav',
			url: 'api/menu.json',
			parseData: false,
			error(error) {
				message = error.message;
			},
		});
		await flush();

		assert.equal(message, '菜单加载失败（请求超时）');
	});
});

describe('menu 菜单请求', () => {
	it('经 request 模块发起请求并携带全局鉴权头', async () => {
		const env = await loadMenuWithRequest({
			globalDefaults: {
				auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
			},
		});
		env.localStorage.setItem('mytsa-token', 'abc123');
		env.MockXHR.handler = () => ({
			status: 200,
			text: JSON.stringify([{ id: '1', title: '首页', icon: 'layui-icon-home', type: 1 }]),
			headers: { 'Content-Type': 'application/json' },
		});

		let done = 0;
		env.api.render({
			elem: 'nav',
			url: 'api/menu.json',
			parseData: false,
			done() {
				done++;
			},
		});
		await flush();

		assert.equal(env.state.ajax.length, 0, '不应再使用裸 $.ajax');
		assert.equal(env.MockXHR.instances.length, 1, '菜单请求应经 request 模块发出');
		assert.equal(env.MockXHR.instances[0].url, 'api/menu.json');
		assert.equal(
			env.MockXHR.instances[0].requestHeaders['Authorization'],
			'Bearer abc123',
			'菜单请求应携带全局鉴权头'
		);
		assert.match(env.state.html, /首页/);
		assert.equal(done, 1);
	});

	it('request 模块报错时给出可读文案', async () => {
		const env = await loadMenuWithRequest({
			globalDefaults: {
				auth: { header: 'Authorization', scheme: 'Bearer', storageKey: 'mytsa-token' },
			},
		});
		env.MockXHR.handler = () => ({ status: 500, text: 'boom' });

		let message = '';
		env.api.render({
			elem: 'nav',
			url: 'api/menu.json',
			parseData: false,
			error(error) {
				message = error.message;
			},
		});
		await flush();

		assert.equal(message, '菜单加载失败（HTTP 500）');
	});
});

describe('menu 交互回调', () => {
	it('点击菜单项时触发 change 回调', () => {
		const env = loadMenu();
		let changed = 0;
		let clicked = 0;

		env.api.render({
			elem: 'nav',
			async: false,
			parseData: false,
			data: [{ id: '1', title: '首页', icon: 'layui-icon-home', type: 1 }],
			change() {
				changed++;
			},
		});
		env.api.click(() => {
			clicked++;
		});

		env.state.currentAttrs = {
			'menu-id': '1',
			'menu-title': '首页',
			'menu-icon': 'layui-icon-home',
			'menu-url': 'iframe/home.html',
			'menu-type': '1',
			'menu-open-type': '_iframe',
		};
		const handler = env.state.handlers['#nav .site-demo-active'];
		assert.equal(typeof handler, 'function', '应注册菜单点击事件');
		handler.call({});

		assert.equal(clicked, 1, '点击回调应执行');
		assert.equal(changed, 1, 'change 回调应被触发');
	});
});
