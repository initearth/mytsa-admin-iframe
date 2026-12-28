import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/iframe/theme-bootstrap.js', import.meta.url),
	'utf8'
);

// 与 layui.data 的表结构一致：主题缓存字段存放在 mytsa-theme 表中
function themeStorage(cached, table = 'mytsa-theme') {
	return {
		[table]: JSON.stringify({ 'theme-iframe-vars': JSON.stringify(cached) }),
	};
}

function loadBootstrap(options = {}) {
	const state = {
		classes: options.initialClasses || ['light'],
		written: [],
		style: null,
		storageKeys: [],
	};
	const meta = {
		'theme-color': {
			value: '',
			setAttribute(name, value) {
				if (name === 'content') this.value = value;
			},
		},
		'color-scheme': {
			value: '',
			setAttribute(name, value) {
				if (name === 'content') this.value = value;
			},
		},
	};
	const style = { id: '', textContent: '' };
	const root = {
		getAttribute(name) {
			return name === 'data-theme-mode' ? options.themeMode || null : null;
		},
		classList: {
			add(name) {
				if (state.classes.indexOf(name) === -1) state.classes.push(name);
			},
			remove(name) {
				state.classes = state.classes.filter((item) => item !== name);
			},
			contains(name) {
				return state.classes.indexOf(name) !== -1;
			},
		},
	};
	const document = {
		documentElement: root,
		querySelector(selector) {
			if (selector.indexOf('theme-color') !== -1) return meta['theme-color'];
			if (selector.indexOf('color-scheme') !== -1) return meta['color-scheme'];
			if (selector.indexOf('dark.css') !== -1) return options.existingDarkLink || null;
			return null;
		},
		write(html) {
			state.written.push(html);
		},
		createElement(tagName) {
			return tagName === 'style' ? style : { setAttribute() {} };
		},
		head: {
			appendChild(element) {
				state.style = element;
			},
		},
	};
	const window = {
		self: null,
		top: null,
		parent: options.parent || null,
		location: {
			search: options.search || '',
			href: options.href || 'http://localhost/iframe/workbench.html',
		},
		localStorage: {
			getItem(key) {
				state.storageKeys.push(key);
				return Object.prototype.hasOwnProperty.call(options.storage || {}, key)
					? options.storage[key]
					: null;
			},
		},
		getComputedStyle() {
			return { getPropertyValue: () => '' };
		},
	};
	window.self = window;
	window.top = window;
	if (!window.parent) window.parent = window;

	const sandbox = {
		window,
		document,
		Object,
		Array,
		JSON,
		String,
		RegExp,
		console,
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);

	return { state, meta, style, root };
}

describe('iframe 首屏主题预置', () => {
	it('缓存为暗色时在首屏样式前挂 dark 并插入 dark.css', () => {
		const env = loadBootstrap({
			search: '?mytsa_scope=default',
			storage: themeStorage(
				{ mode: 'dark', vars: { '--brand': '#123456' } },
				'mytsa:default:mytsa-theme'
			),
		});
		assert.deepEqual(env.state.classes, ['dark']);
		assert.equal(env.state.written.length, 1);
		assert.match(env.state.written[0], /dark\.css\?t=__MYTSA_DARK_CSS_STAMP__/);
		assert.match(env.state.written[0], /data-mytsa-dark-style="1"/);
		assert.equal(env.meta['color-scheme'].value, 'dark');
		assert.match(env.state.style.textContent, /--brand:#123456/);
	});

	it('锁定浅色时忽略缓存中的暗色模式', () => {
		const env = loadBootstrap({
			themeMode: 'light',
			storage: themeStorage(
				{ mode: 'dark', vars: { '--brand': '#123456' } },
				'mytsa:default:mytsa-theme'
			),
		});
		assert.deepEqual(env.state.classes, ['light']);
		assert.equal(env.state.written.length, 0);
	});

	it('锁定暗色时即使缓存为浅色也预置暗色样式', () => {
		const env = loadBootstrap({
			themeMode: 'dark',
			initialClasses: ['light'],
			storage: themeStorage({ mode: 'light' }, 'mytsa:default:mytsa-theme'),
		});
		assert.deepEqual(env.state.classes, ['dark']);
		assert.equal(env.state.written.length, 1);
	});

	it('内部跳转丢失 scope 时回退父页面 scope 读取缓存', () => {
		const parent = {
			location: { search: '?mytsa_scope=default', href: '' },
			document: null,
		};
		const env = loadBootstrap({
			parent,
			storage: themeStorage({ mode: 'dark' }, 'mytsa:default:mytsa-theme'),
		});
		assert.deepEqual(env.state.storageKeys, ['mytsa:default:mytsa-theme']);
		assert.deepEqual(env.state.classes, ['dark']);
	});

	it('页面已有 dark.css 时复用而不重复注入', () => {
		const attributes = {};
		const existingDarkLink = {
			setAttribute(name, value) {
				attributes[name] = value;
			},
		};
		const env = loadBootstrap({
			existingDarkLink,
			storage: themeStorage({ mode: 'dark' }),
		});
		assert.equal(env.state.written.length, 0);
		assert.equal(attributes['data-mytsa-dark-style'], '1');
		assert.deepEqual(env.state.classes, ['dark']);
	});
});
