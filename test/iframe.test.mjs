import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/iframe/iframe.js', import.meta.url),
	'utf8'
);

function loadIframe(options = {}) {
	const state = {
		listeners: {},
		classes: options.initialClasses || [],
		created: [],
		storageRead: 0,
		sessionTables: [],
	};

	const documentElement = {
		style: {
			vars: {},
			setProperty(name, value) {
				this.vars[name] = String(value);
			},
			removeProperty(name) {
				delete this.vars[name];
			},
		},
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
	};

	const sandbox = {
		window: {
			parent: options.parent || { name: 'parent-window' },
			location: { origin: 'http://localhost', search: '' },
			addEventListener(type, handler) {
				state.listeners[type] = handler;
			},
			console,
		},
		document: {
			currentScript: { src: 'http://localhost/component/iframe/iframe.js' },
			scripts: [],
			querySelector(selector) {
				return selector === '.watermark' ? options.watermarkContainer || null : null;
			},
			documentElement,
			head: {
				appendChild(element) {
					state.created.push(element);
				},
			},
			createElement(tagName) {
				const element = { tagName, textContent: '', id: '', href: '', rel: '' };
				state.created.push(element);
				return element;
			},
			body: {},
		},
		layui: {
			data() {
				state.storageRead += 1;
				return {};
			},
			sessionData(table) {
				state.sessionTables.push(table);
				return table === 'mytsa-skin' ? options.skinData || {} : {};
			},
			config() {
				return {
					extend() {
						return {
							use(deps, callback) {
								state.deps = deps;
								callback();
							},
						};
					},
				};
			},
			watermark: {
				render() {
					state.watermarkRendered = true;
				},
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

	return { state, sandbox };
}

describe('iframe 入口脚本', () => {
	it('不注入主题样式、不读主题缓存、不监听父窗口消息', () => {
		const env = loadIframe();
		assert.equal(env.state.listeners.message, undefined, '不应监听主题消息');
		assert.equal(env.state.storageRead, 0, '不应读取主题缓存');
		assert.deepEqual(env.state.created, [], '不应创建 style 或 link 节点');
		assert.ok(env.state.classes.includes('light'), '默认使用自身浅色样式');
	});

	it('嵌入后台时标记 mytsa-embedded 且不注入 CSS', () => {
		const env = loadIframe({ top: { name: 'parent-frame' } });
		assert.ok(env.state.classes.includes('mytsa-embedded'));
		assert.deepEqual(env.state.created, []);
	});

	it('data-theme-mode 锁定暗黑模式时只保留静态 dark 类', () => {
		const env = loadIframe({ themeMode: 'dark' });
		assert.equal(env.state.classes.includes('light'), false);
		assert.deepEqual(env.state.created, []);
	});

	it('仅读取内容组件表面透明度并自行应用 --skin-alpha，不读取主题缓存', () => {
		const env = loadIframe({ skinData: { alpha: '0.85' } });
		assert.deepEqual(Array.from(env.state.sessionTables), ['mytsa-skin']);
		assert.equal(env.sandbox.document.documentElement.style.vars['--skin-alpha'], '0.85');
		assert.equal(env.state.storageRead, 0, '不应读取主题缓存');
		assert.deepEqual(env.state.created, []);

		const plain = loadIframe();
		assert.equal(plain.sandbox.document.documentElement.style.vars['--skin-alpha'], undefined);
	});

	it('监听同源 storage 事件实时更新 --skin-alpha 且不重载子页', () => {
		const env = loadIframe({ skinData: { alpha: '0.85' } });
		const handler = env.state.listeners.storage;
		assert.equal(typeof handler, 'function', '应注册 storage 监听');

		handler({ key: 'other-table', newValue: '{"alpha":"0.2"}' });
		assert.equal(env.sandbox.document.documentElement.style.vars['--skin-alpha'], '0.85');

		handler({ key: 'mytsa-skin', newValue: '{"alpha":"0.4"}' });
		assert.equal(env.sandbox.document.documentElement.style.vars['--skin-alpha'], '0.4');

		handler({ key: 'mytsa-skin', newValue: '{}' });
		assert.equal(env.sandbox.document.documentElement.style.vars['--skin-alpha'], undefined);
		assert.deepEqual(env.state.created, []);
	});

	it('仍按需渲染水印', () => {
		const container = { name: 'watermark' };
		const env = loadIframe({ watermarkContainer: container });
		assert.deepEqual(Array.from(env.state.deps), ['watermark']);
		assert.equal(env.state.watermarkRendered, true);

		const plain = loadIframe();
		assert.equal(plain.state.watermarkRendered, undefined);
	});
});
