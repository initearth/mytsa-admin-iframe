// 主题运行时桩：在 Node 中真实执行 src/component/mytsa/module/theme.js
//
// 目的：让 e2e 与单测能断言"主题引擎实际写出的 CSS 变量"与"交互后的实际结果"，
// 而不是去匹配源码字符串。引擎本身不做任何改动，这里只补齐它依赖的最小宿主环境
// （document / window / layui），并记录事件处理器以便模拟交互。

import vm from 'node:vm';

// 与 Layui 内置的 layui.data / layui.sessionData 保持一致的表结构
function createStorage(initial) {
	const storage = { ...(initial || {}) };

	function data(table, settings) {
		const name = table || 'layui';
		let tableData;
		try {
			tableData = JSON.parse(storage[name] || '{}');
		} catch (error) {
			tableData = {};
		}
		if (settings === null || settings === undefined) {
			return tableData;
		}
		if ('value' in settings) {
			tableData[settings.key] = settings.value;
		}
		if (settings.remove) {
			delete tableData[settings.key];
		}
		storage[name] = JSON.stringify(tableData);
		return settings.key ? tableData[settings.key] : tableData;
	}

	return {
		storage,
		data,
		sessionData: data,
	};
}

function createJquery(handlers, swatches, labelColors, iconColors) {
	function createCollection(element) {
		const collection = {
			0: element || null,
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
		collection.css = function (name, value) {
			var attrs = element && element.__attrs;
			if (attrs && attrs['data-layout-color-swatch'] && name === 'background-color') {
				swatches[attrs['data-layout-color-swatch']] = value;
			}
			if (attrs && attrs['data-layout-color-label'] && name === 'color') {
				labelColors[attrs['data-layout-color-label']] = value;
			}
			if (attrs && attrs['data-layout-color-icon'] && name === 'color') {
				iconColors[attrs['data-layout-color-icon']] = value;
			}
			return collection;
		};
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
		// 四区自定义取色容器按区域返回独立桩元素，便于记录 colorpicker 回调
		const match =
			typeof target === 'string' &&
			target.match(/^\.layout-color-picker\[data-layout-color-target="(\w+)"\]$/);
		if (match) {
			return createCollection({ __attrs: { 'data-layout-color-target': match[1] } });
		}
		const swatch =
			typeof target === 'string' &&
			target.match(/^\.layout-color-info\[data-layout-color-swatch="(\w+)"\]$/);
		if (swatch) {
			return createCollection({ __attrs: { 'data-layout-color-swatch': swatch[1] } });
		}
		const label =
			typeof target === 'string' &&
			target.match(/^\.layout-color-label\[data-layout-color-label="(\w+)"\]$/);
		if (label) {
			return createCollection({ __attrs: { 'data-layout-color-label': label[1] } });
		}
		const icon =
			typeof target === 'string' &&
			target.match(
				/^\.layout-color-picker\[data-layout-color-target="(\w+)"\] \.layui-colorpicker-trigger-i$/
			);
		if (icon) {
			return createCollection({ __attrs: { 'data-layout-color-icon': icon[1] } });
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

	let styleText = '';
	const styleElement = {
		id: '',
		setAttribute() {},
		appendChild() {},
	};
	Object.defineProperty(styleElement, 'textContent', {
		get() {
			return styleText;
		},
		set(value) {
			styleText = String(value);
			const match = styleText.match(/^:root\{(.*)\}$/);
			if (match) {
				for (const declaration of match[1].split(';')) {
					const colon = declaration.indexOf(':');
					if (colon > 0) {
						vars[declaration.slice(0, colon).trim()] = declaration
							.slice(colon + 1)
							.trim();
					}
				}
			}
		},
	});

	const document = {
		documentElement: root,
		createElement() {
			return styleElement;
		},
		getElementById(id) {
			return styleElement.id === id ? styleElement : null;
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
	const pickers = [];
	const swatches = {};
	const labelColors = {};
	const iconColors = {};
	const storageApi = createStorage(storage);
	const layero = {
		find() {
			return layero;
		},
		on() {
			return layero;
		},
		css() {
			return layero;
		},
		animate(_props, _duration, callback) {
			if (typeof callback === 'function') {
				callback();
			}
			return layero;
		},
		offset() {
			return { left: 0 };
		},
		width() {
			return 320;
		},
	};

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
		jquery: createJquery(handlers, swatches, labelColors, iconColors),
		form: {
			render() {},
			on() {},
		},
		layer: {
			open(options) {
				if (options && typeof options.success === 'function') {
					options.success(layero, 1);
				}
			},
			close() {},
		},
		colorpicker: {
			render(options) {
				pickers.push(options);
			},
		},
		data: storageApi.data,
		sessionData: storageApi.sessionData,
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

	return {
		layui,
		modules,
		document,
		window,
		metaElements,
		handlers,
		pickers,
		swatches,
		labelColors,
		iconColors,
		storageApi,
	};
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
	const {
		layui,
		modules,
		document,
		window,
		metaElements,
		handlers,
		pickers,
		swatches,
		labelColors,
		iconColors,
		storageApi,
	} = createEnvironment({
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
	await theme.render(runtimeConfig);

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
		pickers,
		swatches,
		labelColors,
		iconColors,
		storage: storageApi.storage,
		config: runtimeConfig,
	};
}

/**
 * 生成主题表名（与 theme.js 的 layui.data 表名一致）
 */
export function themeTableKey(scope) {
	return scope ? `${scope}:mytsa-theme` : 'mytsa-theme';
}

/**
 * 按表结构生成初始主题本地存储内容
 */
export function createThemeStorage(scope, fields = {}) {
	return { [themeTableKey(scope)]: JSON.stringify(fields) };
}
