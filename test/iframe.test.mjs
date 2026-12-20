import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/iframe/iframe.js', import.meta.url),
	'utf8'
);

function loadIframe(options = {}) {
	const styleElement = { id: '', textContent: '', setAttribute() {} };
	const state = {
		listeners: {},
		removed: [],
		classes: options.initialClasses || [],
		linksCreated: [],
		inlineVars: [],
		styleElement,
		styleCreated: false,
		storagePrefix: null,
	};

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
				state.inlineVars.push([name, value]);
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
				local(prefix) {
					state.storagePrefix = prefix;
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
			querySelector(selector) {
				if (selector.indexOf('data-mytsa-dark-style') !== -1 && options.existingDarkLink) {
					return options.existingDarkLink;
				}
				return null;
			},
			documentElement,
			getElementById(id) {
				return id === 'mytsa-theme-vars' && state.styleCreated ? styleElement : null;
			},
			head: { appendChild() {} },
			createElement(tagName) {
				if (tagName === 'style') {
					state.styleCreated = true;
					return styleElement;
				}
				if (tagName === 'link') {
					const link = { setAttribute() {}, href: '', rel: '' };
					state.linksCreated.push(link);
					return link;
				}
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
		assert.ok(
			!/--brand/.test(env.state.styleElement.textContent),
			'非父窗口来源的消息应被忽略'
		);

		// 父窗口下发的消息：正常应用
		handler({
			origin: 'http://localhost',
			source: env.parent,
			data: { type: 'mytsa-theme', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.styleCreated, true, '应创建独立样式节点');
		assert.equal(env.state.styleElement.id, 'mytsa-theme-vars');
		assert.ok(/--brand:red/.test(env.state.styleElement.textContent), '父窗口的消息应被应用');
		assert.deepEqual(env.state.inlineVars, [], '主题变量不应写入 html style');
	});

	it('跨域消息仍被忽略', () => {
		const env = loadIframe();
		const handler = env.state.listeners.message;

		handler({
			origin: 'http://evil.example.com',
			source: env.parent,
			data: { type: 'mytsa-theme', vars: { '--brand': 'red' } },
		});
		assert.ok(!/--brand/.test(env.state.styleElement.textContent), '跨域消息应被忽略');
		assert.deepEqual(env.state.inlineVars, []);
	});

	it('非主题消息不触发样式变更', () => {
		const env = loadIframe();
		const handler = env.state.listeners.message;

		handler({
			origin: 'http://localhost',
			source: env.parent,
			data: { type: 'other-message', vars: { '--brand': 'red' } },
		});
		assert.ok(!/--brand/.test(env.state.styleElement.textContent));
		assert.deepEqual(env.state.inlineVars, []);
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
		assert.ok(/--brand:red/.test(env.state.styleElement.textContent), '强调色仍应正常同步');
		assert.deepEqual(env.state.inlineVars, []);
	});

	it('主题变量写入独立样式节点而非 html style', () => {
		const env = loadIframe();
		env.state.listeners.message({
			origin: 'http://localhost',
			source: env.parent,
			data: { type: 'mytsa-theme', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.styleElement.id, 'mytsa-theme-vars');
		assert.equal(env.state.styleElement.textContent, ':root,html.dark{--brand:red;}');
		assert.deepEqual(env.state.inlineVars, []);
	});

	it('iframe 内部跳转丢失 scope 时回退父页面 scope', () => {
		const env = loadIframe({
			search: '',
			parent: {
				location: { href: 'http://localhost/panel.html?mytsa_scope=default' },
			},
			cachedTheme: { mode: 'light', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.storagePrefix, 'mytsa:default:', '应回退父页面 scope 读取缓存');
		assert.ok(/--brand:red/.test(env.state.styleElement.textContent), '应应用缓存主题变量');
	});

	it('复用预置暗色样式且不再补 light 类', () => {
		const env = loadIframe({
			initialClasses: ['dark'],
			existingDarkLink: { sheet: {}, addEventListener() {} },
			cachedTheme: { mode: 'dark', vars: { '--brand': 'red' } },
		});
		assert.equal(env.state.classes.indexOf('light'), -1, '首屏已暗时不应补 light');
		assert.equal(env.state.linksCreated.length, 0, '不应重复注入 dark.css');
		assert.ok(/--brand:red/.test(env.state.styleElement.textContent));
	});
});
