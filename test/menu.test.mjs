import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/mytsa/module/menu.js', import.meta.url),
	'utf8'
);

function loadMenu(options = {}) {
	const state = { html: '', ajax: [], done: 0, error: null };

	function $() {
		return {
			html(value) {
				if (value !== undefined) {
					state.html = String(value);
				}
				return this;
			},
			height() {
				return this;
			},
		};
	}
	$.each = function (list, callback) {
		(list || []).forEach((item, index) => callback(index, item));
	};
	$.isArray = Array.isArray;
	$.ajax = function (settings) {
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

function flush() {
	return Promise.resolve().then(() => Promise.resolve());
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
