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

// 最小 jQuery 桩：覆盖官方 tabs 生成的标签头/内容容器与 tabPage 的加载路径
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
		tabsEvents: {},
		dropdowns: [],
		activeId: undefined,
		refreshCalls: 0,
		elem: 'content',
		headerId: 'content-header',
		bodyId: 'content-body',
	};

	function byLayId(nodes, selector) {
		const match = /lay-id="([^"]*)"/.exec(selector);
		return match ? nodes.filter((node) => String(node.attrs['lay-id']) === match[1]) : nodes;
	}

	function matches(node, selector) {
		if (!selector) {
			return true;
		}
		const layId = /lay-id(?:="([^"]*)")?/.exec(selector);
		if (layId && layId.index >= 0 && selector.includes('lay-id')) {
			if (node.attrs['lay-id'] === undefined) {
				return false;
			}
			if (layId[1] !== undefined && String(node.attrs['lay-id']) !== layId[1]) {
				return false;
			}
		}
		const className = /\.([\w-]+)/.exec(selector);
		if (className && !node.classes.has(className[1])) {
			return false;
		}
		const tag = /^([a-z]+)/i.exec(selector);
		if (tag && node.tag !== tag[1]) {
			return false;
		}
		return true;
	}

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
				if (typeof name === 'object') {
					list.forEach((node) => Object.assign(node.attrs, name));
					return api;
				}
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
			stop() {
				return api;
			},
			fadeOut(time, callback) {
				if (typeof callback === 'function') callback();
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
					child.__pane = true;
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
			removeClass(className) {
				const names = String(className).split(/\s+/).filter(Boolean);
				list.forEach((node) => {
					names.forEach((name) => node.classes.delete(name));
				});
				return api;
			},
			find(selector) {
				if (list[0] && list[0].__title && selector.includes('.title')) {
					return wrapper(list[0].titleNode ? [list[0].titleNode] : []);
				}
				if (list[0] && list[0].__title && selector.includes('.layui-tabs-close')) {
					return wrapper(list[0].closeNode ? [list[0].closeNode] : []);
				}
				if (list[0] && list[0].__pane && selector.includes('[data-frameid]')) {
					return wrapper(
						list[0].children.filter(
							(child) => child.attrs['data-frameid'] !== undefined
						)
					);
				}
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
				state.selectors.push(selector || '');
				const children = [];
				list.forEach((node) => {
					if (node.__headerRoot) {
						children.push(...state.titles);
					} else if (node.__bodyRoot) {
						children.push(...state.panes);
					} else {
						children.push(...node.children);
					}
				});
				const result = selector
					? children.filter((node) => matches(node, selector))
					: children;
				return wrapper(result);
			},
			hasClass(className) {
				return list.length > 0 && list[0].classes.has(className);
			},
			index() {
				return list[0] ? state.titles.indexOf(list[0]) : -1;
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
		if (selector.includes('.layui-tabs-item')) return byLayId(state.panes, selector);
		if (selector.includes('[data-frameid]')) return state.frames;
		if (selector.includes('.layui-tabs-header') && selector.includes('li')) {
			return byLayId(state.titles, selector);
		}
		if (selector.includes('li[lay-id')) return byLayId(state.titles, selector);
		if (selector.includes('.layui-tabs-close')) {
			return state.titles.map((title) => title.closeNode).filter(Boolean);
		}
		if (selector.includes('.title')) {
			return state.titles.map((title) => title.titleNode).filter(Boolean);
		}
		if (selector.startsWith('#')) {
			const node = makeNode('div');
			if (selector.includes('#' + state.headerId)) node.__headerRoot = true;
			if (selector.includes('#' + state.bodyId)) node.__bodyRoot = true;
			return [node];
		}
		return [];
	}

	function $(input) {
		if (typeof input === 'string') {
			return wrapper(input.trim().startsWith('<') ? [parseNode(input)] : query(input));
		}
		return wrapper(input && input.__nodes ? input.__nodes : input);
	}

	$.each = function (listData, callback) {
		(listData || []).forEach((item, index) => callback(index, item));
	};

	function fireTabsEvent(name, data) {
		(state.tabsEvents[name] || []).forEach((callback) => callback(data));
	}

	function findTitle(idOrIndex) {
		return typeof idOrIndex === 'string'
			? state.titles.find((title) => String(title.attrs['lay-id']) === idOrIndex)
			: state.titles[idOrIndex];
	}

	function removeTitle(title) {
		const index = state.titles.indexOf(title);
		if (index < 0) {
			return;
		}
		state.titles.splice(index, 1);
		const id = title.attrs['lay-id'];
		const paneIndex = state.panes.findIndex(
			(pane) => String(pane.attrs['lay-id']) === String(id)
		);
		if (paneIndex >= 0) {
			state.panes.splice(paneIndex, 1);
		}
		state.frames = state.frames.filter(
			(frame) => String(frame.attrs['data-frameid']) !== String(id)
		);
	}

	function changeTab(idOrIndex) {
		const title = findTitle(idOrIndex);
		if (!title) {
			return;
		}
		state.activeId = title.attrs['lay-id'];
		state.titles.forEach((item) => {
			item.classes[item === title ? 'add' : 'delete']('layui-this');
		});
		state.panes.forEach((pane) => {
			pane.classes[
				String(pane.attrs['lay-id']) === String(state.activeId) ? 'add' : 'delete'
			]('layui-show');
		});
		fireTabsEvent('afterChange(' + state.elem + ')', {
			thisHeaderItem: wrapper(title),
			index: state.titles.indexOf(title),
		});
	}

	const tabs = {
		render(options) {
			state.elem = String(options.elem || '#content').replace(/^#/, '');
			state.headerId = String(options.header[0]).replace(/^#/, '');
			state.bodyId = String(options.body[0]).replace(/^#/, '');
			return {};
		},
		on(event, callback) {
			state.tabsEvents[event] = [...(state.tabsEvents[event] || []), callback];
		},
		add(elem, options) {
			const closable = !/lay-closable="false"/.test(options.headerItem || '');
			const title = makeNode('li');
			title.__title = true;
			title.attrs['lay-id'] = String(options.id);
			if (!closable) {
				title.attrs['lay-closable'] = 'false';
			}
			title.html = options.title;
			const titleText = /class="title"[^>]*>([^<]*)</.exec(options.title || '');
			const titleNode = makeNode('span', 'title');
			titleNode.textContent = titleText ? titleText[1] : '';
			titleNode.parent = title;
			title.titleNode = titleNode;
			if (closable) {
				const close = makeNode('i', 'layui-tabs-close layui-icon layui-icon-close');
				close.parent = title;
				title.closeNode = close;
			}
			state.titles.push(title);

			const pane = makeNode('div', 'layui-tabs-item');
			pane.__pane = true;
			pane.attrs['lay-id'] = String(options.id);
			state.panes.push(pane);

			if (typeof options.done === 'function') {
				options.done({
					headerItem: title,
					bodyItem: pane,
					options,
				});
			}
		},
		change(elem, idOrIndex, force) {
			changeTab(idOrIndex, force);
		},
		close(elem, idOrIndex) {
			const title = findTitle(idOrIndex);
			if (!title || title.attrs['lay-closable'] === 'false') {
				return;
			}
			const index = state.titles.indexOf(title);
			const wasActive = title.classes.has('layui-this');
			// 真实 layui 的 next() 会命中 hover 条等非标签节点，最后一个标签关闭时
			// 不会回退到 prev()；测试桩保留这一行为以覆盖回退逻辑。
			const next =
				index < state.titles.length - 1
					? state.titles[index + 1]
					: { attrs: {}, classes: new Set() };
			removeTitle(title);
			if (wasActive && next) {
				changeTab(next.attrs['lay-id'], true);
			}
			fireTabsEvent('afterClose(' + state.elem + ')', {});
		},
		closeMult(elem, mode, index) {
			const targetIndex =
				index === undefined
					? state.titles.findIndex((t) => t.attrs['lay-id'] === state.activeId)
					: index;
			const target = state.titles[targetIndex];
			const targets = state.titles.filter(
				(title, i) =>
					title.attrs['lay-closable'] !== 'false' &&
					(mode === 'all' ||
						(mode === 'other' && i !== targetIndex) ||
						(mode === 'right' && targetIndex < i) ||
						(mode === 'left' && i < targetIndex))
			);
			targets.forEach(removeTitle);
			if (target && !state.titles.includes(target) && state.titles.length) {
				changeTab(state.titles[0].attrs['lay-id'], true);
			}
			fireTabsEvent('afterClose(' + state.elem + ')', {});
		},
		data() {
			const title = findTitle(state.activeId);
			return {
				thisHeaderItem: title ? wrapper(title) : wrapper([]),
				index: title ? state.titles.indexOf(title) : -1,
				length: state.titles.length,
			};
		},
		refresh() {
			state.refreshCalls += 1;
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
			tabs,
			dropdown: {
				render(options) {
					state.dropdowns.push(options);
					return { config: { id: 1 } };
				},
				close() {},
			},
			layer: { msg() {}, open() {} },
			scope: loadScopeModule(),
			frame: loadFrameModule(),
			sessionData(table, settings) {
				const name = table || 'layui';
				let fields;
				try {
					fields = JSON.parse(windowStub.sessionStorage.getItem(name) || '{}');
				} catch (error) {
					fields = {};
				}
				if (settings === null || settings === undefined) {
					return fields;
				}
				if ('value' in settings) {
					fields[settings.key] = settings.value;
				}
				if (settings.remove) {
					delete fields[settings.key];
				}
				windowStub.sessionStorage.setItem(name, JSON.stringify(fields));
				return settings.key ? fields[settings.key] : fields;
			},
		},
		window: windowStub,
	};
	vm.runInNewContext(source, sandbox, { filename: modulePath });
	return {
		...state,
		get activeId() {
			return state.activeId;
		},
		get refreshCalls() {
			return state.refreshCalls;
		},
		$,
	};
}

function render(env, options = {}) {
	env.tab = env.api.render({
		elem: 'content',
		data: [],
		index: 0,
		session: false,
		...options,
	});
	return env.tab;
}

function addPage(env, id = 'grid', renderOptions = {}) {
	render(env, renderOptions);
	env.tab.changePage({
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
		render(env, {
			data: [
				{ id: '10', title: '首页', url: 'iframe/home.html', close: false },
				{ id: '20', title: '表格', url: 'iframe/table.html', close: true },
				{ id: '30', title: '表单', url: 'iframe/form.html', close: true },
			],
			index: 0,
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
		assert.equal(env.titles[0].attrs['lay-closable'], 'false', '首页标签不可关闭');
		assert.equal(env.titles[1].closeNode.attrs['aria-label'], '关闭标签');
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

		env.tab.refresh(false);
		assert.equal((frame.events['load.mytsaGuard'] || []).length, 1, '刷新不应解绑加载守卫');
		assert.equal((frame.events['load.mytsaRefresh'] || []).length, 1);
		assert.equal(errorNodes(frame).length, 0, '刷新应清除旧的错误遮罩');
	});

	it('自动刷新不会重复请求刚创建、仍在加载的 iframe', () => {
		const env = loadModule();
		const frame = addPage(env);
		const src = frame.attrs.src;

		env.tab.refresh(false);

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
		addPage(env, 'grid', { session: false });
		assert.deepEqual(env.storageWrites, [], '关闭会话时不应写入标签缓存');
	});

	it('session 为 true 时切换标签写入标签缓存', () => {
		const env = loadModule();
		addPage(env, 'grid', { session: true });
		assert.ok(
			env.storageWrites.some(
				([key, value]) =>
					key === 'mytsa-tab-page' && value.includes('content-mytsa-tab-page-data')
			),
			'开启会话时应写入标签缓存'
		);
	});
});

describe('tabPage 官方 tabs API', () => {
	it('通过 tabs.render/add/change 创建与切换标签，不再使用 element.tabAdd', () => {
		assert.doesNotMatch(source, /element\.tabAdd/);
		assert.doesNotMatch(source, /element\.tabChange/);
		assert.match(source, /tabs\.render\(/);
		assert.match(source, /tabs\.add\(/);
		assert.match(source, /tabs\.change\(/);
		assert.match(source, /tabs\.close\(/);
		assert.match(source, /tabs\.closeMult\(/);
	});

	it('监听官方 afterChange/afterClose 事件同步状态与会话', () => {
		assert.match(source, /tabs\.on\(['"]afterChange/);
		assert.match(source, /tabs\.on\(['"]afterClose/);
	});

	it('positionTab 使用官方 tabs.refresh 滚动到当前标签', () => {
		const env = loadModule();
		const tab = render(env);
		tab.positionTab();
		assert.equal(env.refreshCalls, 1);
	});

	it('关闭当前标签后从状态与会话中移除对应项', () => {
		const env = loadModule();
		const tab = render(env, { session: true });
		tab.changePage({ id: '20', title: '表格', url: 'iframe/table.html', close: true });
		assert.equal(env.titles.length, 1);
		tab.removeCurrentTab();
		assert.equal(env.titles.length, 0);
		assert.equal(tab.state.tabs.length, 0);
		assert.ok(
			env.storageWrites.some(([key, value]) => {
				if (key !== 'mytsa-tab-page') return false;
				const fields = JSON.parse(value);
				return fields['content-mytsa-tab-page-data'] === '[]';
			}),
			'关闭后应写回空标签缓存'
		);
	});

	it('关闭最后一个可关闭标签后回退到首页', () => {
		const env = loadModule();
		const tab = render(env, {
			session: true,
			data: [
				{ id: '10', title: '首页', url: 'iframe/home.html', close: false },
				{ id: '20', title: '工作台', url: 'iframe/workbench.html', close: true },
			],
			index: 1,
		});
		assert.equal(env.activeId, '20');

		tab.removeCurrentTab();

		assert.equal(env.titles.length, 1, '应只剩首页标签');
		assert.equal(env.activeId, '10', '应激活首页标签');
		assert.equal(tab.state.current, '10', '当前状态应同步为首页');
		assert.equal(
			env.panes
				.find((pane) => String(pane.attrs['lay-id']) === '10')
				.classes.has('layui-show'),
			true,
			'首页内容区应显示'
		);
		assert.ok(
			env.storageWrites.some(([key, value]) => {
				if (key !== 'mytsa-tab-page') return false;
				return JSON.parse(value)['content-mytsa-tab-page-data-current'] === '10';
			}),
			'会话中的当前标签应写回首页'
		);
	});

	it('元素标识不是合法 CSS 标识符时仍能按 lay-id 定位标签', () => {
		const env = loadModule();
		const tab = render(env, {
			elem: '1tab',
			data: [{ id: '10', title: '首页', url: 'iframe/home.html', close: false }],
		});
		tab.changeTabTitleById('10', '新标题');
		assert.equal(env.titles[0].titleNode.textContent, '新标题');
		assert.ok(
			env.selectors.some(
				(selector) => selector.includes('lay-id="10"') && !selector.includes('lay-id=10')
			),
			'lay-id 属性值必须加引号'
		);
	});
});

describe('标签右键菜单', () => {
	function setupTabs(env) {
		return render(env, {
			session: true,
			data: [
				{ id: '10', title: '首页', url: 'iframe/home.html', close: false },
				{ id: '20', title: '工作台', url: 'iframe/workbench.html', close: true },
				{ id: '30', title: '请求模块', url: 'iframe/request.html', close: true },
			],
			index: 0,
		});
	}

	it('关闭其他按 lay-id 保留目标标签，不使用受非 li 节点影响的索引口径', () => {
		assert.doesNotMatch(source, /closeMult\([^)]*['"]other['"]/);
		const env = loadModule();
		setupTabs(env);
		const menu = env.dropdowns.find((item) => item.elem.attr('lay-id') === '20');
		assert.ok(menu, '应为标签渲染右键菜单');
		menu.click({ id: 2 });
		assert.deepEqual(
			env.titles.map((item) => item.attrs['lay-id']),
			['10', '20']
		);
		assert.equal(env.activeId, '20');
	});

	it('对最后一个标签关闭其他时不会把所有可关闭标签清空', () => {
		const env = loadModule();
		setupTabs(env);
		const menu = env.dropdowns.find((item) => item.elem.attr('lay-id') === '30');
		assert.ok(menu, '应为标签渲染右键菜单');
		menu.click({ id: 2 });
		assert.deepEqual(
			env.titles.map((item) => item.attrs['lay-id']),
			['10', '30']
		);
		assert.equal(env.activeId, '30');
	});
});
