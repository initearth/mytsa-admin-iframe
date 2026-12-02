import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const modulePath = resolve(__dirname, '..', 'src', 'component', 'mytsa', 'module', 'tabPage.js');
const source = await readFile(modulePath, 'utf8');
const scopePath = resolve(__dirname, '..', 'src', 'component', 'mytsa', 'module', 'scope.js');
const scopeSource = await readFile(scopePath, 'utf8');

// 直接加载真实的 scope 模块，避免测试桩与实现各写一份
function loadScopeModule() {
	let exported = null;
	const sandbox = {
		layui: {
			define(factory) {
				factory((name, value) => {
					exported = value;
				});
			},
		},
	};
	vm.runInNewContext(scopeSource, sandbox, { filename: scopePath });
	return exported;
}

function makeNode(tag, className = '') {
	return {
		tag,
		className,
		classes: new Set(className.split(/\s+/).filter(Boolean)),
		attrs: {},
		events: {},
		children: [],
		parent: null,
		textContent: '',
		contentWindow: { location: { href: 'about:blank' } },
		contentDocument: { URL: 'about:blank', readyState: 'complete', body: { textContent: '' } },
	};
}

function parseNode(html) {
	const tag = (html.match(/^\s*<([a-z]+)/i) || [])[1] || 'div';
	const className = (html.match(/class=["']([^"']*)["']/i) || [])[1] || '';
	const text = (html.match(/>([^<]*)</) || [])[1] || '';
	const node = makeNode(tag, className);
	node.textContent = text.trim();
	return node;
}

function collectText(node, result = []) {
	if (node.textContent) {
		result.push(node.textContent);
	}
	node.children.forEach((child) => collectText(child, result));
	return result;
}

// 最小 jQuery 桩：只覆盖 tabPage 的标签新增、加载守卫与刷新路径
function loadModule() {
	const state = {
		frames: [],
		titles: [],
		timers: new Map(),
		nextTimer: 1,
		api: null,
		storageWrites: [],
	};

	function wrapper(nodes) {
		const list = Array.isArray(nodes) ? nodes : nodes ? [nodes] : [];
		const api = {
			__nodes: list,
			length: list.length,
			get(index = 0) {
				return list[index];
			},
			each(callback) {
				list.forEach((node, index) => callback.call(node, index, node));
				return api;
			},
			filter(callback) {
				return wrapper(list.filter((node, index) => callback.call(node, index, node)));
			},
			on(event, handler) {
				list.forEach((node) => {
					node.events[event] = [...(node.events[event] || []), handler];
				});
				return api;
			},
			off(event) {
				list.forEach((node) => {
					delete node.events[event];
				});
				return api;
			},
			attr(name, value) {
				if (value === undefined) {
					return list[0] && list[0].attrs[name];
				}
				list.forEach((node) => {
					node.attrs[name] = value;
				});
				return api;
			},
			parent() {
				return wrapper(list.map((node) => node.parent).filter(Boolean));
			},
			siblings(selector) {
				const className = selector.replace(/^\./, '');
				const siblings = [];
				list.forEach((node) => {
					if (!node.parent) return;
					node.parent.children.forEach((child) => {
						if (child !== node && child.classes.has(className)) siblings.push(child);
					});
				});
				return wrapper(siblings);
			},
			after(value) {
				const inserted = value && value.__nodes ? value.__nodes : [value];
				list.forEach((node) => {
					if (!node.parent) return;
					const position = node.parent.children.indexOf(node);
					inserted.forEach((item) => {
						item.parent = node.parent;
					});
					node.parent.children.splice(position + 1, 0, ...inserted);
				});
				return api;
			},
			append(value) {
				list.forEach((node) => {
					if (value && value.__nodes) {
						value.__nodes.forEach((child) => {
							child.parent = node;
							node.children.push(child);
						});
						return;
					}
					const child = parseNode(String(value));
					child.parent = node;
					node.children.push(child);
				});
				return api;
			},
			text(value) {
				if (value === undefined) {
					return list[0] ? list[0].textContent : '';
				}
				list.forEach((node) => {
					node.textContent = String(value);
				});
				return api;
			},
			css() {
				return api;
			},
			find() {
				return wrapper([]);
			},
			remove() {
				list.forEach((node) => {
					node.removed = true;
					if (node.parent) {
						const position = node.parent.children.indexOf(node);
						if (position >= 0) node.parent.children.splice(position, 1);
					}
				});
				return api;
			},
		};
		return api;
	}

	function query(selector) {
		if (selector.includes('[data-frameid]')) return state.frames;
		if (selector.includes('li[lay-id]')) return state.titles;
		if (selector.startsWith('#')) return [makeNode('div')];
		return [];
	}

	function $(input) {
		if (typeof input === 'string') {
			return wrapper(input.trim().startsWith('<') ? [parseNode(input)] : query(input));
		}
		return wrapper(input && input.__nodes ? input.__nodes : input);
	}

	const element = {
		init() {},
		tabChange() {},
		tabAdd(elem, options) {
			const frame = makeNode('iframe');
			frame.attrs['data-frameid'] = String(options.id);
			frame.attrs.id = String(options.id);
			frame.attrs.src = (options.content.match(/src="([^"]*)"/) || [])[1] || '';
			const pane = makeNode('div');
			pane.children.push(frame);
			frame.parent = pane;
			state.frames.push(frame);

			const title = makeNode('li');
			title.attrs['lay-id'] = String(options.id);
			state.titles.push(title);
		},
	};

	const windowStub = {
		sessionStorage: {
			getItem() {
				return null;
			},
			setItem(key, value) {
				state.storageWrites.push([key, value]);
			},
			removeItem() {},
		},
		setTimeout(callback, ms) {
			const id = state.nextTimer;
			state.nextTimer += 1;
			state.timers.set(id, { callback, ms });
			return id;
		},
		clearTimeout(id) {
			state.timers.delete(id);
		},
	};

	const sandbox = {
		layui: {
			define(deps, factory) {
				factory((name, value) => {
					state.api = value;
				});
			},
			jquery: $,
			element,
			dropdown: { render() {} },
			layer: { msg() {}, open() {} },
			scope: loadScopeModule(),
		},
		window: windowStub,
	};
	vm.runInNewContext(source, sandbox, { filename: modulePath });
	state.api.option = { elem: 'content', tabMax: 10 };
	return { ...state, $ };
}

function addPage(env, id = 'grid') {
	env.api.changePage({
		id,
		title: '栅格',
		url: 'iframe/grid.html',
		type: '_iframe',
		close: true,
	});
	return env.frames[env.frames.length - 1];
}

function finishLoad(frame, url = 'http://127.0.0.1/iframe/grid.html', text = '') {
	frame.contentDocument.URL = url;
	frame.contentDocument.readyState = 'complete';
	frame.contentDocument.body.textContent = text;
	frame.contentWindow.location.href = url;
	(frame.events['load.mytsaGuard'] || []).forEach((handler) => handler.call(frame));
}

function errorNodes(frame) {
	return frame.parent.children.filter((node) => node.classes.has('mytsa-frame-error'));
}

describe('tabPage 加载守卫', () => {
	it('load 时正文仍为空不误报，脚本注入内容后不再显示失败', () => {
		const env = loadModule();
		const frame = addPage(env);
		assert.equal((frame.events['load.mytsaGuard'] || []).length, 1);

		finishLoad(frame, 'http://127.0.0.1/iframe/grid.html', '');
		assert.equal(errorNodes(frame).length, 0, '空正文不应在 load 时判为加载失败');
		assert.equal(env.timers.size, 0, 'load 后应清除超时定时器');
	});

	it('超过等待时间仍会显示加载失败', () => {
		const env = loadModule();
		const frame = addPage(env);
		const [timer] = [...env.timers.values()];
		assert.equal(timer.ms, 15000);

		timer.callback();
		assert.equal(errorNodes(frame).length, 1);
		assert.ok(
			collectText(errorNodes(frame)[0]).some((text) => text.includes('页面加载失败')),
			'遮罩应包含页面加载失败文案'
		);
	});

	it('refresh 保留加载守卫并清除旧遮罩', () => {
		const env = loadModule();
		const frame = addPage(env);

		const hint = makeNode('div', 'mytsa-frame-error');
		hint.parent = frame.parent;
		frame.parent.children.push(hint);

		env.api.refresh(false);
		assert.equal((frame.events['load.mytsaGuard'] || []).length, 1, '刷新不应解绑加载守卫');
		assert.equal((frame.events['load.mytsaRefresh'] || []).length, 1);
		assert.equal(errorNodes(frame).length, 0, '刷新应清除旧的错误遮罩');
	});

	it('不再以正文是否为空判定加载失败，且刷新事件使用独立命名空间', () => {
		assert.doesNotMatch(source, /isFrameBlank/);
		assert.match(source, /load\.mytsaGuard/);
		assert.match(source, /load\.mytsaRefresh/);
		assert.doesNotMatch(source, /\.off\('load'\)/);
	});

	it('session 为 false 时切换标签不写 sessionStorage', () => {
		const env = loadModule();
		env.api.option = { elem: 'content', tabMax: 10, session: false };
		addPage(env);
		assert.deepEqual(env.storageWrites, [], '关闭会话时不应写入标签缓存');
	});

	it('session 为 true 时切换标签写入标签缓存', () => {
		const env = loadModule();
		env.api.option = { elem: 'content', tabMax: 10, session: true };
		addPage(env);
		assert.ok(
			env.storageWrites.some(([key]) => key.includes('-mytsa-tab-page-data')),
			'开启会话时应写入标签缓存'
		);
	});
});
