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
const framePath = resolve(__dirname, '..', 'src', 'component', 'mytsa', 'module', 'frame.js');
const frameSource = await readFile(framePath, 'utf8');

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

// 直接加载真实的 frame 模块，保证守卫与主题同步共用同一判定
function loadFrameModule() {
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
	vm.runInNewContext(frameSource, sandbox, { filename: framePath });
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
	for (const match of html.matchAll(/([a-zA-Z_:][-\w:.]*)="([^"]*)"/g)) {
		node.attrs[match[1]] = match[2];
	}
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
		panes: [],
		timers: new Map(),
		nextTimer: 1,
		api: null,
		storageWrites: [],
		selectors: [],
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
			data(name, value) {
				if (value === undefined) {
					return list[0] && list[0].data ? list[0].data[name] : undefined;
				}
				list.forEach((node) => {
					node.data = node.data || {};
					node.data[name] = value;
				});
				return api;
			},
			removeData(name) {
				list.forEach((node) => {
					if (node.data) delete node.data[name];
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
			click() {
				return api;
			},
			width() {
				return api;
			},
			height() {
				return api;
			},
			// 惰性标签在首次激活时通过 pane.html(iframeHtml) 注入页面
			html(value) {
				if (value === undefined) {
					return list[0] ? list[0].innerHTML || '' : '';
				}
				list.forEach((node) => {
					const child = parseNode(String(value));
					child.parent = node;
					node.children.push(child);
					if (child.attrs['data-frameid'] !== undefined) {
						state.frames.push(child);
					}
				});
				return api;
			},
			addClass(className) {
				const names = String(className).split(/\s+/).filter(Boolean);
				list.forEach((node) => {
					names.forEach((name) => node.classes.add(name));
				});
				return api;
			},
			find(selector) {
				return wrapper(query(selector));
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
			children(selector) {
				const children = [];
				list.forEach((node) => {
					node.children.forEach((child) => {
						if (!selector) {
							children.push(child);
							return;
						}
						const className = selector.replace(/^\./, '');
						if (child.classes.has(className)) {
							children.push(child);
						}
					});
				});
				return wrapper(children);
			},
			hasClass(className) {
				return list.length > 0 && list[0].classes.has(className);
			},
			outerWidth() {
				return 100;
			},
			animate() {
				return api;
			},
		};
		return api;
	}

	function query(selector) {
		state.selectors.push(selector);
		// 模拟浏览器的选择器解析：属性值未加引号且不是合法 CSS 标识符时直接报错
		const attrMatch = /\[([a-zA-Z-]+)=([^\]'"]+)\]/.exec(selector);
		if (attrMatch && !/^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(attrMatch[2])) {
			throw new Error('Syntax error, unrecognized expression: ' + selector);
		}
		if (selector.includes('.layui-tab-item')) return state.panes;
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

	$.each = function (list, callback) {
		(list || []).forEach((item, index) => callback(index, item));
	};

	const element = {
		init() {},
		on() {},
		tabChange() {},
		tabAdd(elem, options) {
			// 新增标签只创建空内容容器，iframe 在首次激活时注入
			const pane = makeNode('div', 'layui-tab-item');
			pane.attrs['lay-id'] = String(options.id);
			state.panes.push(pane);

			const title = makeNode('li');
			title.attrs['lay-id'] = String(options.id);
			title.html = options.title;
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
				// 依赖必须在测试桩里全部提供，避免漏注册导致真实环境加载失败
				deps.forEach((name) => {
					if (!(name in sandbox.layui)) {
						throw new Error('测试桩缺少依赖：' + name);
					}
				});
				factory((name, value) => {
					state.api = value;
				});
			},
			jquery: $,
			element,
			dropdown: {
				render() {
					return { config: { id: 1 } };
				},
				close() {},
			},
			layer: { msg() {}, open() {} },
			scope: loadScopeModule(),
			frame: loadFrameModule(),
			storage: {
				session() {
					return {
						get(key) {
							return windowStub.sessionStorage.getItem(key);
						},
						set(key, value) {
							windowStub.sessionStorage.setItem(key, value);
						},
						remove(key) {
							windowStub.sessionStorage.removeItem(key);
						},
					};
				},
			},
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

describe('tabPage 惰性加载', () => {
	it('初始/会话恢复时只加载当前标签，其余标签保持空容器', () => {
		const env = loadModule();
		env.api.render({
			elem: 'content',
			data: [
				{ id: '10', title: '首页', url: 'iframe/home.html', close: false },
				{ id: '20', title: '表格', url: 'iframe/table.html', close: true },
				{ id: '30', title: '表单', url: 'iframe/form.html', close: true },
			],
			index: 0,
			session: false,
		});

		assert.equal(env.titles.length, 3, '应渲染全部标签标题');
		assert.equal(env.frames.length, 1, '只应为当前标签创建 iframe');
		assert.equal(env.frames[0].attrs['data-frameid'], '10');
		assert.equal(
			env.panes.filter((pane) => pane.children.length === 0).length,
			2,
			'未激活标签的内容容器应为空'
		);
		assert.equal(env.timers.size, 1, '未激活标签不应启动加载守卫定时器');
		assert.match(env.titles[0].html, /role="button"/);
		assert.match(env.titles[0].html, /aria-label="关闭标签"/);
	});
});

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
		// 模拟切回已加载完成的标签，此时自动刷新才应重新请求
		finishLoad(frame);

		const hint = makeNode('div', 'mytsa-frame-error');
		hint.parent = frame.parent;
		frame.parent.children.push(hint);

		env.api.refresh(false);
		assert.equal((frame.events['load.mytsaGuard'] || []).length, 1, '刷新不应解绑加载守卫');
		assert.equal((frame.events['load.mytsaRefresh'] || []).length, 1);
		assert.equal(errorNodes(frame).length, 0, '刷新应清除旧的错误遮罩');
	});

	it('自动刷新不会重复请求刚创建、仍在加载的 iframe', () => {
		const env = loadModule();
		const frame = addPage(env);
		const src = frame.attrs.src;

		env.api.refresh(false);

		assert.equal(frame.attrs.src, src, '加载中的 iframe 不应被再次设置 src');
		assert.equal((frame.events['load.mytsaRefresh'] || []).length, 0, '不应绑定刷新回调');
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

describe('tabPage 选择器', () => {
	it('元素标识不是合法 CSS 标识符时 positionTab 仍能工作', () => {
		const env = loadModule();
		// render 返回携带 option 的新实例，elem 以数字开头时不是合法的 CSS 标识符
		const tab = env.api.render({
			elem: '1tab',
			data: [{ id: '10', title: '首页', url: 'iframe/home.html', close: false }],
			index: 0,
			session: false,
		});

		// 属性值未加引号时浏览器会直接抛 unrecognized expression
		assert.doesNotThrow(() => tab.positionTab());
	});

	it('positionTab 使用带引号的属性值选择器', () => {
		const env = loadModule();
		const tab = env.api.render({
			elem: 'content',
			data: [{ id: '10', title: '首页', url: 'iframe/home.html', close: false }],
			index: 0,
			session: false,
		});
		tab.positionTab();

		const selector = env.selectors.find(
			(item) => item.includes('lay-filter') && item.includes('layui-tab-title')
		);
		assert.ok(selector, '应通过 lay-filter 定位标签标题');
		assert.match(selector, /\[lay-filter='[^']+'\]/, '属性值必须加引号');
	});
});
