// 主题运行时桩：在 Node 中真实执行 src/component/mytsa/module/theme.js
//
// 目的：让 e2e 与单测能断言"主题引擎实际写出的 CSS 变量"与"交互后的实际结果"，
// 而不是去匹配源码字符串。引擎本身不做任何改动，这里只补齐它依赖的最小宿主环境
// （document / window / layui），并记录事件处理器以便模拟交互。

import vm from 'node:vm';

function createStorage(initial) {
	const data = { ...(initial || {}) };
	return {
		data,
		local(scope) {
			const prefix = scope || '';
			return {
				get(key) {
					const full = prefix + key;
					return Object.prototype.hasOwnProperty.call(data, full) ? data[full] : null;
				},
				set(key, value) {
					data[prefix + key] = String(value);
				},
				setMany(values) {
					for (const [key, value] of Object.entries(values || {})) {
						data[prefix + key] = String(value);
					}
				},
				remove(key) {
					delete data[prefix + key];
				},
			};
		},
	};
}

function createJquery(handlers) {
	function createCollection(element) {
		const collection = {
			length: element ? 1 : 0,
			element: element || null,
		};
		const chain = [
			'on',
			'each',
			'find',
			'closest',
			'children',
			'parent',
			'siblings',
			'filter',
			'not',
			'eq',
			'first',
			'last',
			'map',
			'slice',
			'addClass',
			'removeClass',
			'toggleClass',
			'removeAttr',
			'prop',
			'val',
			'html',
			'css',
			'empty',
			'remove',
			'append',
			'animate',
			'click',
			'trigger',
			'blur',
			'focus',
			'show',
			'hide',
		];
		for (const name of chain) {
			collection[name] = () => collection;
		}
		collection.attr = function (name) {
			if (!element || !element.__attrs) {
				return undefined;
			}
			return element.__attrs[name];
		};
		collection.text = function () {
			return element && element.__text ? element.__text : '';
		};
		collection.ready = function (callback) {
			if (typeof callback === 'function') {
				callback();
			}
			return collection;
		};
		collection.hasClass = () => false;
		collection.is = () => false;
		collection.index = () => -1;
		collection.on = function (event, selectorOrHandler, maybeHandler) {
			const selector = typeof selectorOrHandler === 'string' ? selectorOrHandler : null;
			const handler =
				typeof selectorOrHandler === 'function' ? selectorOrHandler : maybeHandler;
			if (typeof handler === 'function') {
				handlers.push({ event, selector, handler });
			}
			return collection;
		};
		return collection;
	}

	const jquery = function (target) {
		if (target && target.__attrs) {
			return createCollection(target);
		}
		return createCollection(null);
	};
	jquery.each = function (list, callback) {
		if (!list) {
			return list;
		}
		const items = Array.isArray(list) ? list : Array.prototype.slice.call(list);
		for (let index = 0; index < items.length; index += 1) {
			if (callback.call(items[index], index, items[index]) === false) {
				break;
			}
		}
		return list;
	};
	return jquery;
}

/**
 * 构造宿主环境：document / window / layui 桩
 *
 * @param {object} options
 * @param {object} options.vars   运行时写入的 CSS 变量表（会被原地填充）
 * @param {object} options.data   URL → JSON 数据的映射
 * @param {object} options.storage 初始 localStorage 内容
 */
function createEnvironment({ vars, data, storage }) {
	const metaElements = {
		'theme-color': {
			attributes: {},
			setAttribute(name, value) {
				this.attributes[name] = value;
			},
		},
		'color-scheme': {
			attributes: {},
			setAttribute(name, value) {
				this.attributes[name] = value;
			},
		},
	};

	const root = {
		style: {
			setProperty(name, value) {
				vars[name] = String(value);
			},
			getPropertyValue(name) {
				return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : '';
			},
			removeProperty(name) {
				delete vars[name];
			},
		},
		classList: {
			names: [],
			add(name) {
				if (!this.names.includes(name)) {
					this.names.push(name);
				}
			},
			remove(name) {
				this.names = this.names.filter((item) => item !== name);
			},
			toggle(name, force) {
				const shouldAdd = force === undefined ? !this.names.includes(name) : Boolean(force);
				if (shouldAdd) {
					this.add(name);
				} else {
					this.remove(name);
				}
			},
			contains(name) {
				return this.names.includes(name);
			},
		},
		getAttribute() {
			return null;
		},
	};

	const document = {
		documentElement: root,
		createElement() {
			return { id: '', textContent: '', attributes: {}, setAttribute() {}, appendChild() {} };
		},
		getElementById() {
			return null;
		},
		querySelector(selector) {
			const text = String(selector || '');
			if (text.includes('theme-color')) {
				return metaElements['theme-color'];
			}
			if (text.includes('color-scheme')) {
				return metaElements['color-scheme'];
			}
			return null;
		},
		querySelectorAll() {
			return [];
		},
		head: { appendChild() {} },
	};

	const window = {
		location: { origin: 'http://localhost' },
		getComputedStyle() {
			return {
				getPropertyValue(name) {
					return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : '';
				},
			};
		},
		requestAnimationFrame(callback) {
			return setTimeout(() => callback(Date.now()), 0);
		},
		cancelAnimationFrame(id) {
			clearTimeout(id);
		},
	};

	const modules = {};
	const handlers = [];
	const storageApi = createStorage(storage);

	const layui = {
		define(dependencies, factory) {
			const isFactoryOnly = typeof dependencies === 'function';
			const callback = isFactoryOnly ? dependencies : factory;
			const deps = isFactoryOnly ? [] : Array.isArray(dependencies) ? dependencies : [];
			const exportsFn = function (name, value) {
				modules[name] = value;
				layui[name] = value;
			};
			callback(exportsFn, ...deps.map((name) => modules[name]));
		},
		jquery: createJquery(handlers),
		form: {
			render() {},
			on() {},
		},
		layer: {
			open() {},
			close() {},
		},
		colorpicker: {
			render() {},
		},
		storage: storageApi,
		themeColor: null,
		request: {
			request(options) {
				const url = String((options && options.url) || '').split(/[?#]/)[0];
				const payload = data[url];
				if (payload === undefined) {
					return Promise.reject(new Error(`未提供数据：${url}`));
				}
				return Promise.resolve({ data: payload });
			},
		},
	};

	return { layui, modules, document, window, metaElements, handlers, storageApi };
}

/**
 * 运行主题模块，返回引擎实际写出的 CSS 变量
 *
 * @param {object} options
 * @param {string} options.themeSource       theme.js 源码
 * @param {string} options.themeColorSource  themeColor.js 源码
 * @param {object} options.config            mytsa.config.json 内容
 * @param {object} options.data              URL → JSON 数据映射
 * @param {object} options.storage           localStorage 初始内容
 * @returns {Promise<{vars: object, modules: object, metaElements: object, fire: Function, storage: object}>}
 */
export async function runThemeModule({
	themeSource,
	themeColorSource,
	config,
	data = {},
	storage = {},
}) {
	const vars = {};
	const { layui, modules, document, window, metaElements, handlers, storageApi } =
		createEnvironment({
			vars,
			data,
			storage,
		});

	const sandbox = {
		layui,
		document,
		window,
		// 浏览器里 getComputedStyle 是全局函数，主题模块按全局方式调用
		getComputedStyle: window.getComputedStyle,
		console: { log() {}, warn() {}, error() {} },
	};
	vm.createContext(sandbox);
	vm.runInContext(themeColorSource, sandbox, { filename: 'themeColor.js' });
	vm.runInContext(themeSource, sandbox, { filename: 'theme.js' });

	const theme = modules.theme;
	if (!theme || typeof theme.render !== 'function') {
		throw new Error('主题模块未导出 render');
	}

	const runtimeConfig = JSON.parse(JSON.stringify(config));
	await theme.render(runtimeConfig, { styleTarget: 'inline' });

	/**
	 * 触发注册过的事件处理器，用于模拟真实交互
	 *
	 * @param {string} event    事件名
	 * @param {string} selector 委托选择器
	 * @param {object} attrs    事件目标元素的属性
	 */
	const fire = (event, selector, attrs = {}) => {
		const element = { __attrs: attrs };
		const matched = handlers.filter(
			(item) => item.event === event && item.selector === selector
		);
		for (const item of matched) {
			item.handler.call(element);
		}
		return matched.length;
	};

	return {
		vars,
		modules,
		metaElements,
		fire,
		storage: storageApi.data,
		config: runtimeConfig,
	};
}

/**
 * 生成存储键（与 layui storage.local(scope) 的作用域前缀一致）
 */
export function storageKey(scope, key) {
	return scope ? `${scope}:${key}` : key;
}
