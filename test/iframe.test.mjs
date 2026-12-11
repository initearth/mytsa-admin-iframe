import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/iframe/iframe.js', import.meta.url),
	'utf8'
);

function loadIframe(options = {}) {
	const state = { listeners: {}, vars: [], removed: [], classes: [] };

	const documentElement = {
		getAttribute(name) {
			return name === 'data-theme-mode' ? options.themeMode || null : null;
		},
		classList: {
			add(name) {
				state.classes.push(name);
			},
			remove(name) {
				state.classes = state.classes.filter((item) => item !== name);
			},
			contains(name) {
				return state.classes.indexOf(name) !== -1;
			},
		},
		style: {
			setProperty(name, value) {
				state.vars.push([name, value]);
			},
			removeProperty(name) {
				state.removed.push(name);
			},
			getPropertyValue() {
				return '';
			},
		},
	};

	const parentWindow = options.parent || { name: 'parent-window' };

	const sandbox = {
		window: {
			parent: parentWindow,
			location: { origin: 'http://localhost', search: options.search || '' },
			addEventListener(type, handler) {
				state.listeners[type] = handler;
			},
			console,
			MytsaStorage: {
				local() {
					return {
						getJSON() {
							return options.cachedTheme || null;
						},
						setJSON() {},
						get() {
							return null;
						},
						set() {},
					};
				},
			},
		},
		document: {
			currentScript: { src: 'http://localhost/component/iframe/iframe.js' },
			scripts: [],
			querySelector() {
				return null;
			},
			documentElement,
			head: { appendChild() {} },
			createElement() {
				return { setAttribute() {}, href: '', rel: '' };
			},
			body: {},
		},
		layui: {
			config() {
				return {
					extend() {
						return {
							use(deps, callback) {
								callback();
							},
						};
					},
				};
			},
		},
		console,
		setTimeout,
		clearTimeout,
		Object,
		Array,
		JSON,
		String,
		Number,
		Boolean,
		Date,
		RegExp,
		Math,
	};
	sandbox.window.self = sandbox.window;
	sandbox.window.top = options.top || sandbox.window;
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);

	return { state, sandbox, parent: parentWindow };
}

describe('iframe 主题消息', () => {
	it('只接受父窗口下发的消息', () => {
		const env = loadIframe();
		const handler = env.state.listeners.message;
		assert.equal(typeof handler, 'function', '应注册 message 监听');

		// 同源但非父窗口的其他窗口：不应被采纳
		handler({
			origin: 'http://localhost',
			source: { name: 'other-window' },
			data: { type: 'mytsa-theme', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.vars.length, 0, '非父窗口来源的消息应被忽略');

		// 父窗口下发的消息：正常应用
		handler({
			origin: 'http://localhost',
			source: env.parent,
			data: { type: 'mytsa-theme', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.vars.length, 1, '父窗口的消息应被应用');
		assert.deepEqual(env.state.vars[0], ['--brand', 'red']);
	});

	it('跨域消息仍被忽略', () => {
		const env = loadIframe();
		const handler = env.state.listeners.message;

		handler({
			origin: 'http://evil.example.com',
			source: env.parent,
			data: { type: 'mytsa-theme', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.vars.length, 0, '跨域消息应被忽略');
	});

	it('非主题消息不触发样式变更', () => {
		const env = loadIframe();
		const handler = env.state.listeners.message;

		handler({
			origin: 'http://localhost',
			source: env.parent,
			data: { type: 'other-message', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.vars.length, 0);
	});

	it('data-theme-mode 锁定暗黑模式时不被父窗口消息覆盖', () => {
		const env = loadIframe({ themeMode: 'dark' });
		const handler = env.state.listeners.message;

		assert.equal(env.state.classes.indexOf('light'), -1, '锁定暗黑模式时不应添加 light 类');

		handler({
			origin: 'http://localhost',
			source: env.parent,
			data: { type: 'mytsa-theme', mode: 'light', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.classes.indexOf('light'), -1, '父窗口下发浅色模式时仍保持锁定');
		assert.deepEqual(env.state.vars[0], ['--brand', 'red'], '强调色仍应正常同步');
	});
});
