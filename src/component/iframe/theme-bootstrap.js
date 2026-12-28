(function () {
	'use strict';

	var root = document.documentElement;

	// 嵌入主框架时背景透明，必须在首屏样式生效前挂上
	if (window.self !== window.top) {
		root.classList.add('mytsa-embedded');
	}

	var lockedMode = root.getAttribute('data-theme-mode');
	if (lockedMode !== 'light' && lockedMode !== 'dark') {
		lockedMode = '';
	}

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

	// 首屏执行于 layui.js 之前，按 layui.data 的表结构直接读取主题缓存
	function readCachedTheme() {
		try {
			var scope = getThemeScope();
			var prefix = scope ? 'mytsa:' + scope + ':' : '';
			var raw = window.localStorage.getItem(prefix + 'mytsa-theme');
			var table = raw ? JSON.parse(raw) : null;
			var cached = table && table['theme-iframe-vars'];
			if (!cached) {
				return null;
			}
			return typeof cached === 'string' ? JSON.parse(cached) : cached;
		} catch (error) {
			return null;
		}
	}

	function getParentSkinAlpha() {
		try {
			if (!window.parent || window.parent === window || !window.parent.document) {
				return '';
			}
			var parentRoot = window.parent.document.documentElement;
			var computed = window.parent.getComputedStyle
				? window.parent.getComputedStyle(parentRoot)
				: null;
			return (
				(computed && computed.getPropertyValue('--iframe-skin-alpha')) ||
				(computed && computed.getPropertyValue('--skin-alpha')) ||
				''
			);
		} catch (error) {
			return '';
		}
	}

	var cached = readCachedTheme();
	var mode = lockedMode || (cached && cached.mode) || '';

	if (mode === 'dark') {
		root.classList.remove('light');
		root.classList.add('dark');

		var themeMeta = document.querySelector('meta[name="theme-color"]');
		if (themeMeta) {
			themeMeta.setAttribute('content', '#17171a');
		}
		var tsaMeta = document.querySelector('meta[name="color-scheme"]');
		if (tsaMeta) {
			tsaMeta.setAttribute('content', 'dark');
		}

		// 复用页面已有的 dark.css（如 dark.html），避免重复下载
		var darkLink = document.querySelector(
			'link[data-mytsa-dark-style], link[href*="dark.css"]'
		);
		if (darkLink) {
			darkLink.setAttribute('data-mytsa-dark-style', '1');
		} else {
			// 解析期写入，保证 dark.css 在首屏绘制前就绪并排在 light.css 之后
			document.write(
				'<link rel="stylesheet" href="../theme/iframe/css/dark.css?t=__MYTSA_DARK_CSS_STAMP__" data-mytsa-dark-style="1" />'
			);
		}
	}

	var vars = cached && cached.vars;
	var rules = {};
	if (vars && typeof vars === 'object') {
		Object.keys(vars).forEach(function (name) {
			if (/^--[a-z0-9-]+$/i.test(name)) {
				rules[name] = vars[name];
			}
		});
	}
	var skinAlpha = getParentSkinAlpha();
	if (skinAlpha) {
		rules['--skin-alpha'] = skinAlpha;
	}
	if (Object.keys(rules).length) {
		var style = document.createElement('style');
		style.id = 'mytsa-theme-vars';
		style.textContent =
			':root,html.dark{' +
			Object.keys(rules)
				.map(function (name) {
					return name + ':' + rules[name] + ';';
				})
				.join('') +
			'}';
		document.head.appendChild(style);
	}
})();
