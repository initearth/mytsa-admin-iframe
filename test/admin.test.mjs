import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/mytsa/module/admin.js', import.meta.url),
	'utf8'
);

const VALID_CONFIG = {
	logo: { image: 'logo.webp', title: 'MyTSA' },
	menu: { data: 'api/menu.json', method: 'GET', async: true, collapse: true, select: '1' },
	tab: {
		max: 20,
		session: true,
		index: { id: 'home', href: 'iframe/home.html', title: '首页' },
	},
	theme: {},
	other: { keepLoad: 3000, links: { repository: 'https://example.com' } },
};

function createChainable(overrides = {}) {
	const chain = {
		length: 0,
		fadeOut() {
			return chain;
		},
		is() {
			return false;
		},
		attr() {
			return chain;
		},
		addClass() {
			return chain;
		},
		removeClass() {
			return chain;
		},
		html() {
			return chain;
		},
		text() {
			return '';
		},
		on() {
			return chain;
		},
		find() {
			return chain;
		},
		prev() {
			return chain;
		},
		parent() {
			return chain;
		},
		each() {
			return chain;
		},
		first() {
			return chain;
		},
		last() {
			return chain;
		},
		get() {
			return [];
		},
		width() {
			return 1280;
		},
		...overrides,
	};
	return chain;
}

function loadAdmin(options = {}) {
	const state = {
		keepLoad: [],
		reportError: [],
		hideLoader: [],
		loaderFadeOut: [],
		menuOptions: null,
		tabPageOptions: null,
	};

	const $ = function (selector) {
		if (selector === '.loader-wrapper') {
			return createChainable({
				length: 1,
				fadeOut() {
					state.loaderFadeOut.push(true);
					return this;
				},
			});
		}
		return createChainable();
	};
	$.each = function (list, callback) {
		(list || []).forEach((item, index) => callback(index, item));
	};
	$.isArray = Array.isArray;

	const menuMock = {
		render(menuOptions) {
			state.menuOptions = menuOptions;
			if (options.menuRenderThrows) {
				throw new Error('菜单渲染失败');
			}
			return {
				isCollapse: false,
				selectItem() {},
				click() {},
				collapse() {},
			};
		},
	};

	const tabPageMock = {
		render(tabPageOptions) {
			state.tabPageOptions = tabPageOptions;
			return {
				click() {},
				changePage() {},
				refresh() {},
				positionTab() {},
				clear() {},
			};
		},
	};

	const sandbox = {
		layui: {
			jquery: $,
			element: { init() {} },
			layer: { open() {}, close() {} },
			menu: menuMock,
			tabPage: tabPageMock,
			theme: {
				render() {
					if (options.themeRenderThrows) {
						throw new Error('主题渲染失败');
					}
				},
				changeTheme() {},
			},
			scope: {
				appendScope(url) {
					return url;
				},
			},
			frame: {
				waitFrameLoad() {
					return Promise.resolve();
				},
			},
			debounce(fn) {
				return fn;
			},
			define(deps, factory) {
				factory((name, value) => {
					sandbox.exported = value;
				});
			},
		},
		document: { title: 'MyTSA' },
		window: {
			console: { error() {}, warn() {} },
			innerWidth: 1280,
			alert() {},
			location: { reload() {} },
		},
		Promise,
		setTimeout,
		clearTimeout,
		Object,
		Array,
		JSON,
		Error,
		String,
		Number,
		Boolean,
		Date,
		Math,
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);

	const admin = sandbox.exported;
	const spies = {
		keepLoad: admin.keepLoad,
		reportError: admin.reportError,
		hideLoader: admin.hideLoader,
	};
	admin.keepLoad = function (param) {
		state.keepLoad.push(param);
		return spies.keepLoad.call(admin, param);
	};
	admin.reportError = function (title, error) {
		state.reportError.push({ title, error });
		return spies.reportError.call(admin, title, error);
	};
	admin.hideLoader = function () {
		state.hideLoader.push(true);
		return spies.hideLoader.call(admin);
	};

	return { admin, state };
}

function flush() {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('admin 配置读取', () => {
	it('getConfiguration 返回已加载的配置', () => {
		const env = loadAdmin();
		env.admin.apply(VALID_CONFIG);
		const configuration = env.admin.getConfiguration();
		assert.equal(configuration, VALID_CONFIG, 'getConfiguration 应返回本次加载的配置');
		assert.equal(configuration.other.links.repository, 'https://example.com');
	});

	it('未加载任何配置时返回空对象', () => {
		const env = loadAdmin();
		const configuration = env.admin.getConfiguration();
		assert.equal(typeof configuration, 'object');
		assert.deepEqual(Object.keys(configuration), []);
	});

	it('配置缺字段时仍记录已加载的配置', () => {
		const env = loadAdmin();
		const partial = { logo: { image: 'logo.webp', title: 'MyTSA' } };
		env.admin.apply(partial);
		assert.equal(env.admin.getConfiguration(), partial);
	});
});

describe('admin 首屏收尾', () => {
	it('配置非法时只收尾一次', () => {
		const env = loadAdmin();
		env.admin.apply(null);
		assert.equal(env.state.keepLoad.length, 1);
	});

	it('配置缺字段时只收尾一次', () => {
		const env = loadAdmin();
		env.admin.apply({ logo: { image: 'x', title: 'y' } });
		assert.equal(env.state.keepLoad.length, 1);
	});

	it('配置完整时只收尾一次', () => {
		const env = loadAdmin();
		env.admin.apply(VALID_CONFIG);
		assert.equal(env.state.keepLoad.length, 1);
	});

	it('渲染抛错时只收尾一次', () => {
		const env = loadAdmin({ menuRenderThrows: true });
		env.admin.apply(VALID_CONFIG);
		assert.equal(env.state.keepLoad.length, 1);
	});

	it('失败路径只结束一次首屏 loading', async () => {
		const env = loadAdmin();
		env.admin.apply(null);
		await flush();
		assert.equal(env.state.loaderFadeOut.length, 1, '失败路径不应重复隐藏 loading');
	});

	it('keepLoad 重复调用只收尾一次', async () => {
		const env = loadAdmin();
		env.admin.keepLoad(null);
		env.admin.keepLoad(null);
		await flush();
		assert.equal(env.state.loaderFadeOut.length, 1, '重复调用 keepLoad 不应重复收尾');
	});

	it('报错后清理首屏兜底定时器', () => {
		const env = loadAdmin();
		env.admin.startLoaderGuard(5000);
		assert.notEqual(env.admin.loaderGuard, null);
		env.admin.reportError('配置加载失败', new Error('boom'));
		assert.equal(env.admin.loaderGuard, null, '报错后不应残留兜底定时器');
	});
});
