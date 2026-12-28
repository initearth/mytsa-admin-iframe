(function () {
	var rootPath = (function (src) {
		src = document.currentScript
			? document.currentScript.src
			: document.scripts[document.scripts.length - 1].src;
		return src.substring(0, src.lastIndexOf('/') + 1);
	})();

	var themeMeta = document.querySelector('meta[name="theme-color"]');
	var tsaMeta = document.querySelector('meta[name="color-scheme"]');
	var defaultThemeColor = themeMeta ? themeMeta.getAttribute('content') : '';
	var defaultTsa = tsaMeta ? tsaMeta.getAttribute('content') : '';

	// 嵌入主框架时背景透明，透出 panel 的皮肤背景
	if (window.self !== window.top) {
		document.documentElement.classList.add('mytsa-embedded');
	}

	// 组件演示页可通过 data-theme-mode 锁定模式，避免父窗口切换主题时覆盖示例
	var lockedMode = document.documentElement.getAttribute('data-theme-mode');
	if (lockedMode !== 'light' && lockedMode !== 'dark') {
		lockedMode = '';
	}

	// 页面默认带 light 类；HTML 已静态声明，这里兼容未声明的旧页面。
	// 预置脚本已在首屏前挂上 dark 时不再补 light，避免一帧明暗并存。
	if (lockedMode !== 'dark' && !document.documentElement.classList.contains('dark')) {
		document.documentElement.classList.add('light');
	}

	// 暗色皮肤按需注入：浅色模式不下载 dark.css，进入暗色后再加载，
	// 样式就绪后再统一挂 .dark，避免先暗后亮的闪烁。
	var darkStyleState = 'idle';
	var darkStyleWaiters = [];
	var darkIntent = false;

	// 历史缓存可能仍带配色方案派生的底色/文字，iframe 不再消费这些变量
	var legacySurfaceVars = ['--tsa-body-bg', '--tsa-card-bg', '--tsa-text', '--tsa-border-muted'];

	// 主题变量统一写入独立 style 节点，避免 documentElement 上出现内联变量
	var STYLE_ELEMENT_ID = 'mytsa-theme-vars';
	var themeStyleElement = null;
	var themeStyleRules = {};

	function renderThemeStyle() {
		if (!themeStyleElement) {
			return;
		}
		themeStyleElement.textContent =
			':root,html.dark{' +
			Object.keys(themeStyleRules)
				.map(function (name) {
					return name + ':' + themeStyleRules[name] + ';';
				})
				.join('') +
			'}';
	}

	function getThemeStyle() {
		if (!themeStyleElement) {
			themeStyleElement = document.getElementById(STYLE_ELEMENT_ID);
			if (!themeStyleElement) {
				themeStyleElement = document.createElement('style');
				themeStyleElement.id = STYLE_ELEMENT_ID;
				document.head.appendChild(themeStyleElement);
			}
		}
		return {
			setProperty: function (name, value) {
				themeStyleRules[name] = value;
				renderThemeStyle();
			},
			removeProperty: function (name) {
				delete themeStyleRules[name];
				renderThemeStyle();
			},
			getPropertyValue: function (name) {
				return themeStyleRules[name] || '';
			},
		};
	}

	function flushDarkStyleWaiters() {
		var waiters = darkStyleWaiters;
		darkStyleWaiters = [];
		waiters.forEach(function (callback) {
			callback();
		});
	}

	function whenDarkStylesReady(callback) {
		if (darkStyleState === 'loaded') {
			callback();
			return;
		}
		darkStyleWaiters.push(callback);
	}

	// 预置脚本可能在首屏前已插入 dark.css；复用同一份样式，避免重复下载
	function adoptExistingDarkStyle() {
		var existing = document.querySelector('link[data-mytsa-dark-style]');
		if (!existing) {
			return;
		}
		if (existing.sheet) {
			darkStyleState = 'loaded';
			return;
		}
		darkStyleState = 'loading';
		var done = function () {
			darkStyleState = 'loaded';
			flushDarkStyleWaiters();
		};
		existing.addEventListener('load', done);
		existing.addEventListener('error', done);
	}
	adoptExistingDarkStyle();

	function loadDarkStyles() {
		if (darkStyleState !== 'idle') {
			return;
		}
		darkStyleState = 'loading';
		var link = document.createElement('link');
		link.rel = 'stylesheet';
		// __MYTSA_DARK_CSS_STAMP__ 由构建脚本替换为 dark.css 的内容哈希
		link.href = rootPath + '../../theme/iframe/css/dark.css?t=__MYTSA_DARK_CSS_STAMP__';
		link.onload = link.onerror = function () {
			darkStyleState = 'loaded';
			flushDarkStyleWaiters();
		};
		document.head.appendChild(link);
	}

	function applyDarkMode(root) {
		darkIntent = true;
		loadDarkStyles();
		whenDarkStylesReady(function () {
			if (darkIntent) {
				root.classList.remove('light');
				root.classList.add('dark');
			}
		});
	}

	function applyThemeVars(data) {
		if (!data || typeof data !== 'object') {
			return;
		}
		var root = document.documentElement;
		var style = getThemeStyle();
		legacySurfaceVars.forEach(function (name) {
			style.removeProperty(name);
		});
		if (data.reset) {
			if (lockedMode === 'dark') {
				applyDarkMode(root);
				if (themeMeta) {
					themeMeta.setAttribute('content', '#17171a');
				}
				if (tsaMeta) {
					tsaMeta.setAttribute('content', 'dark');
				}
			} else {
				darkIntent = false;
				root.classList.remove('dark');
				root.classList.add('light');
				if (themeMeta && defaultThemeColor) {
					themeMeta.setAttribute('content', defaultThemeColor);
				}
				if (tsaMeta && defaultTsa) {
					tsaMeta.setAttribute('content', defaultTsa);
				}
			}
			(data.names || []).forEach(function (name) {
				style.removeProperty(name);
			});
			// 重置配色不应清掉独立的 iframe 皮肤透明度
			syncSkinFromParent();
			return;
		}
		var mode = lockedMode || data.mode;
		if (mode === 'dark') {
			applyDarkMode(root);
		} else if (mode === 'light') {
			darkIntent = false;
			root.classList.remove('dark');
			root.classList.add('light');
		}
		if (!data.vars || typeof data.vars !== 'object') {
			return;
		}
		Object.keys(data.vars).forEach(function (name) {
			if (legacySurfaceVars.indexOf(name) !== -1) {
				return;
			}
			if (/^--[a-z0-9-]+$/i.test(name)) {
				style.setProperty(name, data.vars[name]);
			}
		});
		if (mode === 'dark') {
			if (themeMeta) {
				themeMeta.setAttribute('content', '#17171a');
			}
			if (tsaMeta) {
				tsaMeta.setAttribute('content', 'dark');
			}
		} else if (mode === 'light') {
			if (themeMeta && defaultThemeColor) {
				themeMeta.setAttribute('content', defaultThemeColor);
			}
			if (tsaMeta && defaultTsa) {
				tsaMeta.setAttribute('content', defaultTsa);
			}
		}
	}

	// 皮肤透明度独立于主题配色，嵌入时读取父文档的 iframe 专用变量，保证首屏一致
	function syncSkinFromParent() {
		try {
			if (window.parent && window.parent !== window && window.parent.document) {
				var parentWindow = window.parent;
				var parentRoot = parentWindow.document.documentElement;
				var parentComputed = parentWindow.getComputedStyle
					? parentWindow.getComputedStyle(parentRoot)
					: null;
				var value =
					parentComputed && parentComputed.getPropertyValue('--iframe-skin-alpha');
				if (!value) {
					// 兼容旧版父页面未下发独立变量的情况
					value = parentComputed && parentComputed.getPropertyValue('--skin-alpha');
				}
				if (!value && parentRoot.style) {
					value =
						parentRoot.style.getPropertyValue('--iframe-skin-alpha') ||
						parentRoot.style.getPropertyValue('--skin-alpha');
				}
				if (value) {
					getThemeStyle().setProperty('--skin-alpha', value);
				}
			}
		} catch (error) {
			// 跨域时忽略
		}
	}

	// 站点标识随父页面下发的 mytsa_scope 参数传递，子页据此读取本站点的主题缓存
	function getScopeFromUrl(url) {
		try {
			var match = /[?&]mytsa_scope=([^&]*)/.exec(String(url || ''));
			return match ? decodeURIComponent(match[1]) : '';
		} catch (error) {
			return '';
		}
	}

	function getThemeScope() {
		var ownScope = getScopeFromUrl(window.location.search || window.location.href);
		if (ownScope) {
			return ownScope;
		}
		// iframe 内部跳转可能丢掉查询参数，回退读取父页面 scope 以复用同一份主题缓存
		try {
			if (window.parent && window.parent !== window && window.parent.location) {
				return getScopeFromUrl(
					window.parent.location.search || window.parent.location.href
				);
			}
		} catch (error) {
			// 跨域父页面无法读取，忽略
		}
		return '';
	}

	var themeScope = getThemeScope();
	var themeStoragePrefix = themeScope ? 'mytsa:' + themeScope + ':' : '';

	syncSkinFromParent();

	// 首屏必须同步读取，避免等待 layui 模块加载造成明暗切换闪烁
	var cachedRaw = layui.data(themeStoragePrefix + 'mytsa-theme')['theme-iframe-vars'];
	var cachedTheme = null;
	if (typeof cachedRaw === 'string') {
		try {
			cachedTheme = JSON.parse(cachedRaw);
		} catch (error) {
			cachedTheme = null;
		}
	} else if (cachedRaw && typeof cachedRaw === 'object') {
		cachedTheme = cachedRaw;
	}
	if (cachedTheme) {
		applyThemeVars(cachedTheme);
	}
	if (lockedMode) {
		applyThemeVars({ mode: lockedMode });
	}

	window.addEventListener('message', function (event) {
		// 只接受同源页面推送，避免其他站点 iframe 的消息串入
		if (event.origin && event.origin !== window.location.origin) {
			return;
		}
		// 只接受父窗口（后台面板）下发的消息：同源的其他窗口也能发消息，
		// 缺少来源校验时任意页面都能伪造主题指令
		if (event.source !== window.parent) {
			return;
		}
		if (event.data && event.data.type === 'mytsa-theme') {
			applyThemeVars(event.data);
		}
	});

	layui
		.config({
			version: '',
		})
		.extend({
			watermark: '{/}' + rootPath + 'module/watermark',
		})
		.use(['watermark'], function () {
			// 默认不执行：只有页面中存在 .watermark 容器时才绘制
			if (document.querySelector('.watermark')) {
				layui.watermark.render();
			}
		});
})();
