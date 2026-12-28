layui.define(
	// 依赖由 Layui 内核与本项目模块组成
	['jquery', 'form', 'layer', 'colorpicker', 'themeColor'],
	function (exports) {
		'use strict';

		var MOD_NAME = 'theme';

		var $ = layui.jquery,
			form = layui.form,
			layer = layui.layer,
			colorpicker = layui.colorpicker,
			themeColor = layui.themeColor;

		var config = null;

		// 主题存储直接使用 Layui 内置的 localStorage 封装（layui.data）。
		// 按站点隔离表名：scope 为空时沿用全局表，避免破坏旧行为
		var THEME_TABLE = 'mytsa-theme';
		var themePrefix = '';

		function themeTable() {
			return themePrefix + THEME_TABLE;
		}

		function readTheme(key) {
			var table = layui.data(themeTable());
			return table && table[key] !== undefined ? table[key] : null;
		}

		function writeTheme(key, value) {
			layui.data(themeTable(), { key: key, value: value });
		}

		function writeThemeMany(values) {
			Object.keys(values || {}).forEach(function (key) {
				writeTheme(key, values[key]);
			});
		}

		function removeTheme(key) {
			layui.data(themeTable(), { key: key, remove: true });
		}

		var body = $('body');

		var STYLE_ELEMENT_ID = 'mytsa-theme-vars';
		var themeStyleElement = null;
		var themeStyleRules = {};

		function renderThemeStyle() {
			if (!themeStyleElement) {
				return;
			}
			var content = Object.keys(themeStyleRules)
				.map(function (name) {
					return name + ':' + themeStyleRules[name] + ';';
				})
				.join('');
			themeStyleElement.textContent = ':root{' + content + '}';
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
				getPropertyValue: function (name) {
					return themeStyleRules[name] || '';
				},
				removeProperty: function (name) {
					delete themeStyleRules[name];
					renderThemeStyle();
				},
			};
		}

		function getItemById(list, id) {
			var result = null;
			$.each(list || [], function (i, item) {
				if (String(item.id) === String(id)) {
					result = item;
				}
			});
			return result;
		}

		// 界面布局四区当前生效底色，供四区自定义色值控件展示初始值
		var areaColors = { side: '', header: '', tabs: '', logo: '' };

		// 所有配色角色直接来自 colors.json；这里只保留明暗分流与透明度格式化工具
		var isLightColor = themeColor.isLightColor,
			withAlpha = themeColor.withAlpha,
			isDarkHeaderText = themeColor.isDarkHeaderText;

		// 将分组配置展开为运行时字段；所有配色角色均由 colors.json 显式声明
		function expandColor(color) {
			if (!color) {
				return color;
			}
			var shadeVars = [
				color.first,
				color.second,
				color.third,
				color.fourth,
				color.fifth,
				color.sixth,
				color.seventh,
				color.eighth,
				color.ninth,
				color.tenth,
			].filter(Boolean);
			var global = color.global || {};
			var header = color.header || {};
			var headerSwitch = header.switch || {};
			var headerLight = header.light || {};
			var headerDark = header.dark || {};
			var tabs = color.tabs || {};
			var tabsLight = tabs.light || {};
			var tabsDark = tabs.dark || {};
			var side = color.side || {};
			var sideLight = side.light || {};
			var sideDark = side.dark || {};
			var body = color.body || {};
			var logo = color.logo || {};
			var logoLight = logo.light || {};
			var logoDark = logo.dark || {};
			var roles = color.roles || {};
			var headerSwitchLight = headerSwitch.light || {};
			var headerSwitchDark = headerSwitch.dark || {};

			return Object.assign({}, color, {
				shadeVars: shadeVars,
				paletteBg: global.bg || color.primary,
				paletteText: global.text || '#FFFFFF',
				side: side.bg,
				sideText: side.text || '',
				menuText: side.menuText || side.text || '',
				hrefText: side.hrefText || side.text || '',
				sideIndicator: side.indicator || '',
				sideLightText: sideLight.text || '',
				sideLightMenuText: sideLight.menuText || sideLight.text || '',
				sideLightHrefText: sideLight.hrefText || sideLight.text || '',
				sideLightIndicator: sideLight.indicator || '',
				sideDarkText: sideDark.text || '',
				sideDarkMenuText: sideDark.menuText || sideDark.text || '',
				sideDarkHrefText: sideDark.hrefText || sideDark.text || '',
				sideDarkIndicator: sideDark.indicator || '',
				header: header.bg,
				headerText: header.text || '',
				headerHrefText: header.hrefText || header.text || '',
				headerIndicator: header.indicator || '',
				headerLightText: headerLight.text || '',
				headerLightHrefText: headerLight.hrefText || headerLight.text || '',
				headerLightIndicator: headerLight.indicator || '',
				headerDarkText: headerDark.text || '',
				headerDarkHrefText: headerDark.hrefText || headerDark.text || '',
				headerDarkIndicator: headerDark.indicator || '',
				headerSwitchFg: headerSwitch.fg || '',
				headerSwitchBorder: headerSwitch.border || '',
				headerSwitchThumb: headerSwitch.thumb || '',
				headerSwitchOnBg: headerSwitch.onBg || '',
				headerSwitchLightFg: headerSwitchLight.fg || '',
				headerSwitchLightBorder: headerSwitchLight.border || '',
				headerSwitchLightThumb: headerSwitchLight.thumb || '',
				headerSwitchLightOnBg: headerSwitchLight.onBg || '',
				headerSwitchDarkFg: headerSwitchDark.fg || '',
				headerSwitchDarkBorder: headerSwitchDark.border || '',
				headerSwitchDarkThumb: headerSwitchDark.thumb || '',
				headerSwitchDarkOnBg: headerSwitchDark.onBg || '',
				logo: logo.bg || side.bg,
				logoBg: logo.bg || side.bg,
				logoText: logo.text || '',
				logoLightText: logoLight.text || '',
				logoDarkText: logoDark.text || '',
				tab: tabs.bg,
				tabText: tabs.text || '',
				tabChecked: tabs.checked || tabs.text || '',
				tabIndicator: tabs.indicator || '',
				tabLightText: tabsLight.text || '',
				tabLightChecked: tabsLight.checked || tabsLight.text || '',
				tabLightIndicator: tabsLight.indicator || '',
				tabDarkText: tabsDark.text || '',
				tabDarkChecked: tabsDark.checked || tabsDark.text || '',
				tabDarkIndicator: tabsDark.indicator || '',
				body: body.bg,
				rolesSelectedText: roles.selectedText || '',
				rolesSelectedFg: roles.selectedFg || '',
				rolesContentText: roles.contentText || '',
				rolesIndicatorPanel: roles.indicatorPanel || '',
			});
		}

		function getColorList() {
			var colors = config && Array.isArray(config.colors) ? config.colors : [];
			return colors.map(expandColor);
		}

		function getColorById(id) {
			var colors = getColorList();
			var defaultColor = config && config.theme && config.theme.defaultColor;
			return (
				getItemById(colors, id) || getItemById(colors, defaultColor) || colors[0] || null
			);
		}

		// 归一化主题模式（仅 light/dark，不含配色）
		function normalizeMode(mode) {
			return {
				id: mode.id,
				label: mode.label,
				mode: mode.mode || (mode.id === 'dark' ? 'dark' : 'light'),
			};
		}

		function getModeList() {
			var list = config && config.theme && config.theme.modes;
			return list && list.length
				? list.map(normalizeMode)
				: [normalizeMode({ id: 'light', label: '浅色模式', mode: 'light' })];
		}

		function resolveMode(option) {
			var modes = getModeList();
			var fallback = getItemById(modes, option.theme.defaultMode) || modes[0];
			return getItemById(modes, readTheme('theme-mode')) || fallback;
		}

		function resolveColor(option) {
			var fallback = getColorById(option.theme.defaultColor);
			return getItemById(getColorList(), readTheme('theme-color')) || fallback;
		}

		function getCurrentMode() {
			var id =
				readTheme('theme-mode') || (config && config.theme && config.theme.defaultMode);
			return getItemById(getModeList(), id) || getModeList()[0];
		}

		// 后台外壳始终使用所选配色方案的角色配置，暗黑模式只作用于默认标签栏
		function buildEffectiveTsa(color) {
			return Object.assign({}, color, { id: 'light', mode: 'light' });
		}

		// 应用当前配色方案；iframe 使用自身样式，不接收主题同步
		function applyActiveTheme() {
			var mode = resolveMode(config);
			var color = resolveColor(config);
			var tsa = buildEffectiveTsa(color);
			applyRootMode();
			applyColor(tsa);
			applyTsa(tsa);
			writeThemeMany({ 'theme-mode': mode.id, 'theme-color': color.id });
			return color;
		}

		// 侧栏/顶栏/标签栏/LOGO 预设：亮色、暗色、主色；未选择时沿用当前配色方案
		var LAYOUT_SIDE_KEY = 'theme-layout-side';
		var LAYOUT_HEADER_KEY = 'theme-layout-header';
		var LAYOUT_TABS_KEY = 'theme-layout-tabs';
		var LAYOUT_LOGO_KEY = 'theme-layout-logo';
		var LAYOUT_COLOR_KEYS = {
			side: 'theme-layout-color-side',
			header: 'theme-layout-color-header',
			tabs: 'theme-layout-color-tabs',
			logo: 'theme-layout-color-logo',
		};
		var LAYOUT_COLOR_LABELS = {
			side: '侧栏色',
			header: '顶栏色',
			tabs: '标签栏色',
			logo: 'LOGO 色',
		};
		var TSA_LAYOUT_VALUE = 'tsa';
		var LIGHT_LAYOUT_COLOR = '#FAFAFA';
		var DARK_LAYOUT_COLOR = '#364248';
		// 皮肤背景独立于主题模式与配色方案，默认不加载
		var DEFAULT_SKIN_OPACITY = 15;
		var SKIN_LOGO_OPACITY_KEY = 'skin-logo-opacity';
		var SKIN_MENU_OPACITY_KEY = 'skin-menu-opacity';
		var SKIN_HEADER_OPACITY_KEY = 'skin-header-opacity';
		var SKIN_TABS_OPACITY_KEY = 'skin-tabs-opacity';
		var SKIN_BODY_OPACITY_KEY = 'skin-body-opacity';
		var IFRAME_SKIN_OPACITY_KEY = 'skin-iframe-opacity';
		var SKIN_ALPHA_TABLE = 'mytsa-skin';
		var SKIN_ALPHA_KEY = 'alpha';
		var SKIN_AREA_OPACITIES = [
			{ key: SKIN_LOGO_OPACITY_KEY, label: '左侧标识', name: 'logo' },
			{ key: SKIN_MENU_OPACITY_KEY, label: '左侧菜单', name: 'side' },
			{ key: SKIN_HEADER_OPACITY_KEY, label: '右侧顶栏', name: 'header' },
			{ key: SKIN_TABS_OPACITY_KEY, label: '右上标签', name: 'tabs' },
			{ key: SKIN_BODY_OPACITY_KEY, label: '框架主题', name: 'body' },
		];
		var SKIN_ALL_OPACITY_AREAS = SKIN_AREA_OPACITIES.concat([
			{ key: IFRAME_SKIN_OPACITY_KEY, label: '内容组件', name: 'iframe' },
		]);

		function normalizeOpacity(value, fallback) {
			if (value === null || value === undefined || value === '') {
				return fallback;
			}
			var number = Number(value);
			return isNaN(number) ? fallback : Math.min(100, Math.max(0, number));
		}

		function readOpacity(key, fallback) {
			return normalizeOpacity(readTheme(key), fallback);
		}

		function getSkinOpacity(skin, name, fallback) {
			return normalizeOpacity(skin && skin.opacity && skin.opacity[name], fallback);
		}

		function getSkins() {
			return (config && config.theme && config.theme.skins) || [];
		}

		function applySkin() {
			var skinId = readTheme('skin-background');
			var skin = skinId ? getItemById(getSkins(), skinId) : null;
			var fallbackOpacity = skin ? DEFAULT_SKIN_OPACITY : 0;
			var logoOpacity = readOpacity(
				SKIN_LOGO_OPACITY_KEY,
				getSkinOpacity(skin, 'logo', fallbackOpacity)
			);
			var menuOpacity = readOpacity(
				SKIN_MENU_OPACITY_KEY,
				getSkinOpacity(skin, 'side', fallbackOpacity)
			);
			var headerOpacity = readOpacity(
				SKIN_HEADER_OPACITY_KEY,
				getSkinOpacity(skin, 'header', fallbackOpacity)
			);
			var tabsOpacity = readOpacity(
				SKIN_TABS_OPACITY_KEY,
				getSkinOpacity(skin, 'tabs', fallbackOpacity)
			);
			var bodyOpacity = readOpacity(
				SKIN_BODY_OPACITY_KEY,
				getSkinOpacity(skin, 'body', fallbackOpacity)
			);
			var iframeOpacity = readOpacity(
				IFRAME_SKIN_OPACITY_KEY,
				getSkinOpacity(skin, 'iframe', fallbackOpacity)
			);
			var iframeAlpha = skin ? 1 - iframeOpacity / 100 : 1;
			var style = getThemeStyle();
			var maskColor = readTheme('skin-mask-color');
			if (!maskColor && skin && skin.mask) {
				maskColor = skin.mask;
			}
			style.setProperty(
				'--skin-image',
				skin && skin.src ? 'url("' + skin.src + '")' : 'none'
			);
			// 启用皮肤时解除内容区实底，让固定默认色按框架透明度透出背景图
			document.documentElement.classList.toggle('skin-active', !!(skin && skin.src));
			style.setProperty('--skin-logo-alpha', String(1 - logoOpacity / 100));
			style.setProperty('--skin-menu-alpha', String(1 - menuOpacity / 100));
			style.setProperty('--skin-header-alpha', String(1 - headerOpacity / 100));
			style.setProperty('--skin-tabs-alpha', String(1 - tabsOpacity / 100));
			style.setProperty('--skin-body-alpha', String(1 - bodyOpacity / 100));
			style.setProperty('--skin-alpha', String(iframeAlpha));
			style.setProperty('--skin-mask-color', maskColor || getDefaultMaskColor());
			// 只共享内容组件的表面透明度（不含主题配色与明暗模式）；同源 iframe 通过 storage 事件即时更新，不重载
			if (iframeAlpha < 1) {
				layui.sessionData(SKIN_ALPHA_TABLE, {
					key: SKIN_ALPHA_KEY,
					value: String(iframeAlpha),
				});
			} else {
				layui.sessionData(SKIN_ALPHA_TABLE, { key: SKIN_ALPHA_KEY, remove: true });
			}
		}

		function getDefaultMaskColor() {
			return 'rgba(222, 242, 249, 0.4)';
		}

		// 主框架文字 token 全部来自当前配色方案，仅在透明度上区分层级
		function setTextVars(contentText, headerText, sideText) {
			var style = getThemeStyle();
			var darkHeader = isDarkHeaderText(headerText);
			style.setProperty('--tsa-text-strong', contentText);
			style.setProperty('--tsa-text', contentText);
			style.setProperty('--tsa-text-muted', withAlpha(headerText, 0.65));
			style.setProperty('--tsa-text-disabled', withAlpha(contentText, 0.3));
			style.setProperty('--tsa-dropdown-text', withAlpha(sideText, 0.8));
			style.setProperty(
				'--tsa-subtle-fill',
				darkHeader ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.1)'
			);
			style.setProperty(
				'--tsa-hover-fill',
				darkHeader ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.16)'
			);
		}

		// 主题数据源由 config.theme 的 data/method 描述符声明，统一经 layui.request 加载
		function loadList(source, isValid, fallback) {
			var url = source && source.data;
			if (typeof url !== 'string' || !url) {
				return Promise.resolve(fallback());
			}
			return layui.request
				.request({ url: url, method: (source && source.method) || 'GET', timeout: 8000 })
				.then(function (response) {
					var data = response && response.data;
					return isValid(data) ? data : fallback();
				}, fallback);
		}

		var LAYOUT_TARGETS = ['side', 'header', 'tabs', 'logo'];

		function normalizeLayouts(data) {
			var list = [];
			if (Array.isArray(data)) {
				list = data;
			} else if (data && typeof data === 'object') {
				LAYOUT_TARGETS.forEach(function (target) {
					if (!Array.isArray(data[target])) {
						return;
					}
					data[target].forEach(function (item) {
						if (item && typeof item === 'object') {
							list.push(Object.assign({}, item, { target: target }));
						}
					});
				});
			}
			return list.filter(function (item) {
				return (
					item && LAYOUT_TARGETS.indexOf(item.target) !== -1 && item.value && item.label
				);
			});
		}

		function isLayoutData(data) {
			return (
				Array.isArray(data) ||
				(data &&
					typeof data === 'object' &&
					LAYOUT_TARGETS.some(function (target) {
						return Array.isArray(data[target]);
					}))
			);
		}

		function loadLayouts(source) {
			return loadList(source, isLayoutData, function () {
				return [];
			}).then(normalizeLayouts);
		}

		function loadThemeData(option) {
			var theme = (option && option.theme) || {};
			return Promise.all([
				loadList(theme.colors, Array.isArray, function () {
					return [];
				}),
				loadLayouts(theme.layouts),
				loadList(theme.skins, Array.isArray, function () {
					return [];
				}),
			]).then(function (results) {
				return { colors: results[0], layouts: results[1], skins: results[2] };
			});
		}

		function getCurrentTsa() {
			return buildEffectiveTsa(resolveColor(config));
		}

		// 主题色同步到 theme-color，移动端状态栏颜色跟随当前方案
		function syncThemeColor(color) {
			var meta = document.querySelector('meta[name="theme-color"]');
			if (meta && color) {
				meta.setAttribute('content', color);
			}
		}

		// 后台外壳按浅色表面渲染，暗色层次由配色方案与四区自定义色值决定
		function applyRootMode() {
			var root = document.documentElement;
			root.classList.remove('dark');
			getThemeStyle().setProperty('color-scheme', 'light');
			var tsaMeta = document.querySelector('meta[name="color-scheme"]');
			if (tsaMeta) {
				tsaMeta.setAttribute('content', 'light');
			}
		}

		var AREA_SELECTED_VARS = [
			['side', '--tsa-side-selected'],
			['header', '--tsa-header-selected'],
			['logo', '--tsa-logo-selected'],
			['tabs', '--tsa-tab-selected'],
		];

		function applyAreaSelectedVars(style, current) {
			var value = current.primary;
			if (value) {
				AREA_SELECTED_VARS.forEach(function (item) {
					style.setProperty(item[1], value);
				});
			}
		}

		// 主题色阶写入 CSS 变量：主色、辅助色、深色，以及任意扩展色阶
		function applyColor(color) {
			if (!color) {
				return;
			}
			var style = getThemeStyle();
			var colorPrimary = color.primary;
			// 三个角色彼此独立：品牌表面色（primary）、表面文字色（各区域 text）、指示色（indicator）
			var indicator = color.indicator || colorPrimary;
			if (colorPrimary) {
				style.setProperty('--global-selected-color', colorPrimary);
				style.setProperty('--tsa-surface', colorPrimary);
				style.setProperty('--tsa-indicator', indicator);
			}
			if (color.rolesSelectedText) {
				style.setProperty('--tsa-selected-text', color.rolesSelectedText);
			}
			if (color.rolesSelectedFg) {
				style.setProperty('--tsa-selected-fg', color.rolesSelectedFg);
			}
			var paletteBg = color.paletteBg;
			var paletteText = color.paletteText;
			if (paletteBg) {
				style.setProperty('--palette-bg', paletteBg);
			}
			if (paletteText) {
				style.setProperty('--palette-fg', paletteText);
			}
			applyAreaSelectedVars(style, color);
			if (color.tab) {
				style.setProperty('--global-tab-color', color.tab);
			}
			if (color.header) {
				style.setProperty('--global-header-color', color.header);
			}
			if (color.accent) {
				style.setProperty('--global-accent-color', color.accent);
			}
			// 具名十色字段写入 --global-color-1~10
			$.each(color.shadeVars, function (i, value) {
				style.setProperty('--global-color-' + (i + 1), value);
			});
		}

		// 全部角色由 colors.json 直接指定，applyTsa 与 applyLayoutPreset 共用写入口，
		// 避免在运行时按对比度改写已声明的文字色、指示色与开关配色。
		function applyConfiguredRoles(style, params) {
			var headerSwitch = params.headerSwitch || {};
			style.setProperty('--tsa-side-text', params.sideText);
			style.setProperty('--tsa-side-menu-text', params.menuText);
			style.setProperty('--tsa-side-href-text', params.hrefText);
			style.setProperty('--tsa-logo-text', params.logoText);
			style.setProperty('--tsa-header-text', params.headerText);
			style.setProperty('--tsa-header-href-text', params.headerHrefText);
			style.setProperty('--tsa-tab-text', params.tabText);
			style.setProperty('--tsa-tab-checked', params.tabActiveText);
			style.setProperty('--tsa-indicator-side', params.sideIndicator);
			style.setProperty('--tsa-indicator-header', params.headerIndicator);
			style.setProperty('--tsa-indicator-tabs', params.tabIndicator);
			style.setProperty('--tsa-indicator-panel', params.panelIndicator);
			style.setProperty('--tsa-header-switch-fg', headerSwitch.fg);
			style.setProperty('--tsa-header-switch-border', headerSwitch.border);
			style.setProperty('--tsa-header-switch-thumb', headerSwitch.thumb);
			style.setProperty('--tsa-header-switch-on-bg', headerSwitch.onBg);
			if (params.selectedText) {
				style.setProperty('--tsa-selected-text', params.selectedText);
			}
			if (params.selectedFg) {
				style.setProperty('--tsa-selected-fg', params.selectedFg);
			}
		}

		function applyTsa(tsa) {
			var side = tsa.side;
			var header = tsa.header;
			var tab = tsa.tab;
			var logo = tsa.logoBg || side;
			var darkContent = !isLightColor(tab);
			var darkSide = !isLightColor(side);
			var style = getThemeStyle();
			var shades = tsa.shadeVars;
			var sideText = tsa.sideText || '';
			var menuText = tsa.menuText || sideText;
			var hrefText = tsa.hrefText || sideText;
			var logoText = tsa.logoText || '';
			var headerText = tsa.headerText || '';
			var headerHrefText = tsa.headerHrefText || headerText;
			var selected = tsa.primary;
			// selected 是品牌表面色（各区域主色）；指示色由 indicator 角色单独承载
			var indicator = tsa.indicator || selected;
			applyAreaSelectedVars(style, tsa);
			if (indicator) {
				style.setProperty('--tsa-indicator', indicator);
			}
			var tabText = tsa.tabText || '';
			var tabActiveText = tsa.tabChecked || tabText;
			applyConfiguredRoles(style, {
				sideText: sideText,
				menuText: menuText,
				hrefText: hrefText,
				logoText: logoText,
				headerText: headerText,
				headerHrefText: headerHrefText,
				tabText: tabText,
				tabActiveText: tabActiveText,
				sideIndicator: tsa.sideIndicator || '',
				headerIndicator: tsa.headerIndicator || '',
				tabIndicator: tsa.tabIndicator || '',
				panelIndicator: tsa.rolesIndicatorPanel || '',
				selectedText: tsa.rolesSelectedText,
				selectedFg: tsa.rolesSelectedFg,
				headerSwitch: {
					fg: tsa.headerSwitchFg,
					border: tsa.headerSwitchBorder,
					thumb: tsa.headerSwitchThumb,
					onBg: tsa.headerSwitchOnBg,
				},
			});
			style.setProperty('--tsa-side', side);
			style.setProperty('--tsa-header', header);
			style.setProperty('--tsa-tab', tab);
			style.setProperty('--tsa-logo', logo);
			// 预设色块专用：始终显示配色方案配置的区域色，不随当前布局预设变化
			style.setProperty('--tsa-side-source', tsa.side || side);
			style.setProperty('--tsa-side-source-text', tsa.sideText || sideText);
			style.setProperty('--tsa-header-source', tsa.header || header);
			style.setProperty('--tsa-header-source-text', tsa.headerText || headerText);
			style.setProperty('--tsa-tab-source', tsa.tab || tab);
			style.setProperty('--tsa-tab-source-text', tsa.tabText || tabText);
			style.setProperty('--tsa-logo-source', logo);
			style.setProperty('--tsa-logo-source-text', tsa.logoText || logoText);
			style.setProperty('--tsa-selected-bg', shades[0] || tab);
			setTextVars(tsa.rolesContentText || '', headerText, sideText);
			style.setProperty(
				'--tsa-tab-border',
				isLightColor(tab) ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'
			);
			style.setProperty('--tsa-body-bg', tsa.body || (darkContent ? side : '#F7F7F7'));
			style.setProperty('--tsa-card-bg', darkContent ? tab : '#FAFAFA');
			style.setProperty(
				'--tsa-border-muted',
				darkContent ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'
			);
			style.setProperty(
				'--tsa-side-border',
				darkSide ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'
			);
			syncThemeColor(side);
		}

		// 是否暗黑模式：只由“主题模式”决定，用于 iframe 明暗与默认标签栏预设
		function isDarkTsa() {
			var mode = getCurrentMode();
			return !!(mode && mode.mode === 'dark');
		}

		function getMaskColor() {
			return readTheme('skin-mask-color') || getDefaultMaskColor();
		}

		function renderMaskPicker() {
			var elem = $('.skin-mask-color');
			if (!elem.length) {
				return;
			}
			elem.empty().removeClass('layui-inline').removeAttr('lay-colorpicker-id');
			colorpicker.render({
				elem: elem[0],
				color: getMaskColor(),
				alpha: true,
				format: 'rgb',
				predefine: true,
				change: function (value) {
					getThemeStyle().setProperty('--skin-mask-color', value);
				},
				done: function (value) {
					writeTheme('skin-mask-color', value);
					applySkin();
				},
			});
		}

		function buildPanelHeaderHtml() {
			return (
				'<div class="theme-panel-header">\n' +
				'<span class="theme-panel-title">主题风格设置</span>\n' +
				'<button type="button" class="theme-panel-close" aria-label="关闭主题风格设置" title="关闭主题风格设置">' +
				'<i class="layui-icon layui-icon-close"></i>' +
				'</button>\n' +
				'</div>'
			);
		}

		function buildResetHtml() {
			return (
				'<div class="mytsaone-color">\n' +
				'<div class="color-title">主题重置</div>\n' +
				'<div class="theme-panel-footer">\n' +
				'<span>清除全部主题偏好并恢复默认</span>\n' +
				'<button type="button" class="layui-btn layui-btn-primary reset-theme" title="恢复默认设置"><i class="layui-icon layui-icon-refresh-1"></i></button>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		function buildPaletteHtml() {
			var colors = getColorList();
			var current =
				readTheme('theme-color') ||
				(config && config.theme ? config.theme.defaultColor : '');
			var items = '';
			$.each(colors, function (i, color) {
				var label = color.label || color.primary || color.selected;
				items +=
					'<li' +
					(String(color.id) === String(current) ? ' class="layui-this"' : '') +
					' data-select-color="' +
					color.id +
					'" title="' +
					label +
					'">' +
					'<span class="palette-swatch" style="background: ' +
					(color.paletteBg || color.primary || color.selected) +
					'; color: ' +
					(color.paletteText || '#FFFFFF') +
					';">' +
					label +
					'</span>' +
					'</li>';
			});
			return (
				'<div class="mytsaone-color">\n' +
				'<div class="color-title">配色方案</div>\n' +
				'<div class="tsa-content palette-content">\n' +
				'<ul>\n' +
				items +
				'</ul>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		// 布局预设 token 与 colors.json 配置字段一一对应，不做运行时对比度派生
		var LAYOUT_ROLE_MAP = {
			'tsa-tabs': 'tab',
			'tsa-tabs-text': 'tabText',
			'tsa-tabs-checked': 'tabChecked',
			'tsa-tabs-indicator': 'tabIndicator',
			'tsa-tabs-light-text': 'tabLightText',
			'tsa-tabs-light-checked': 'tabLightChecked',
			'tsa-tabs-light-indicator': 'tabLightIndicator',
			'tsa-tabs-dark-text': 'tabDarkText',
			'tsa-tabs-dark-checked': 'tabDarkChecked',
			'tsa-tabs-dark-indicator': 'tabDarkIndicator',
			'tsa-side': 'side',
			'tsa-side-text': 'sideText',
			'tsa-menu-text': 'menuText',
			'tsa-side-menu-text': 'menuText',
			'tsa-href-text': 'hrefText',
			'tsa-side-href-text': 'hrefText',
			'tsa-side-indicator': 'sideIndicator',
			'tsa-side-light-text': 'sideLightText',
			'tsa-side-light-menu-text': 'sideLightMenuText',
			'tsa-side-light-href-text': 'sideLightHrefText',
			'tsa-side-light-indicator': 'sideLightIndicator',
			'tsa-side-dark-text': 'sideDarkText',
			'tsa-side-dark-menu-text': 'sideDarkMenuText',
			'tsa-side-dark-href-text': 'sideDarkHrefText',
			'tsa-side-dark-indicator': 'sideDarkIndicator',
			'tsa-header': 'header',
			'tsa-header-text': 'headerText',
			'tsa-header-href-text': 'headerHrefText',
			'tsa-header-indicator': 'headerIndicator',
			'tsa-header-light-text': 'headerLightText',
			'tsa-header-light-href-text': 'headerLightHrefText',
			'tsa-header-light-indicator': 'headerLightIndicator',
			'tsa-header-dark-text': 'headerDarkText',
			'tsa-header-dark-href-text': 'headerDarkHrefText',
			'tsa-header-dark-indicator': 'headerDarkIndicator',
			'tsa-logo': 'logoBg',
			'tsa-logo-text': 'logoText',
			'tsa-logo-light-text': 'logoLightText',
			'tsa-logo-dark-text': 'logoDarkText',
		};

		function getConfiguredSwitch(current, token) {
			var prefix =
				token === 'tsa-header-switch-light'
					? 'headerSwitchLight'
					: token === 'tsa-header-switch-dark'
						? 'headerSwitchDark'
						: 'headerSwitch';
			return {
				fg: current[prefix + 'Fg'] || '',
				border: current[prefix + 'Border'] || '',
				thumb: current[prefix + 'Thumb'] || '',
				onBg: current[prefix + 'OnBg'] || '',
			};
		}

		function getLayoutPresets() {
			return normalizeLayouts(config && config.theme && config.theme.layouts);
		}

		function isHexColor(value) {
			return (
				typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())
			);
		}

		function getLayoutPreset(target, value) {
			var key = value === TSA_LAYOUT_VALUE ? 'primary' : value;
			var found = null;
			$.each(getLayoutPresets(), function (i, item) {
				if (item.target === target && String(item.value) === String(key)) {
					found = item;
				}
			});
			return found;
		}

		// 主色预设取各区域自己的 bg，primary 作为兜底
		function getTsaSurfaceColor(target, current, fallback) {
			if (target === 'side') {
				return current.side || fallback;
			}
			if (target === 'header') {
				return current.header || fallback;
			}
			if (target === 'logo') {
				return current.logoBg || fallback;
			}
			if (target === 'tabs') {
				return current.tab || fallback;
			}
			return fallback;
		}

		function getLayoutColor(target, value, field) {
			// 取当前配色方案，用于布局预设取色
			var current = getCurrentTsa() || {};
			var computed = getComputedStyle(document.documentElement);
			var primary =
				current.primary ||
				computed.getPropertyValue('--global-selected-color').trim() ||
				LIGHT_LAYOUT_COLOR;
			var colorKey = field || 'bg';
			if (!field && target === 'tabs' && (!value || value === TSA_LAYOUT_VALUE)) {
				return isDarkTsa() ? DARK_LAYOUT_COLOR : current.tab || LIGHT_LAYOUT_COLOR;
			}
			var preset = getLayoutPreset(target, value);
			var color = preset && preset[colorKey];
			if (!color && colorKey === 'bg' && preset) {
				color = preset.color;
			}
			if (color === 'primary' || color === 'tsa') {
				return getTsaSurfaceColor(target, current, primary);
			}
			if (Object.prototype.hasOwnProperty.call(LAYOUT_ROLE_MAP, color)) {
				var role = LAYOUT_ROLE_MAP[color];
				if (
					role === 'tabChecked' ||
					role === 'tabLightChecked' ||
					role === 'tabDarkChecked'
				) {
					return current[role] || current[role.replace('Checked', 'Text')] || '';
				}
				return current[role] || '';
			}
			if (color) {
				return color;
			}
			if (field) {
				return null;
			}
			if (value === 'primary' || value === TSA_LAYOUT_VALUE) {
				return getTsaSurfaceColor(target, current, primary);
			}
			if (value === 'dark') {
				return DARK_LAYOUT_COLOR;
			}
			return (target === 'side' ? current.side : current.header) || LIGHT_LAYOUT_COLOR;
		}

		function applyLayoutPreset() {
			var style = getThemeStyle();
			var current = getCurrentTsa() || {};
			var sideValue = readTheme(LAYOUT_SIDE_KEY) || TSA_LAYOUT_VALUE;
			var forceLightSide = sideValue !== 'light';
			var side = getLayoutColor('side', sideValue);
			var sidePreset = getLayoutPreset('side', sideValue);
			var headerValue = readTheme(LAYOUT_HEADER_KEY) || TSA_LAYOUT_VALUE;
			var header = getLayoutColor('header', headerValue);
			var headerPreset = getLayoutPreset('header', headerValue);
			// LOGO 背景有独立预设；未选择时沿用当前配色方案
			var logoValue = readTheme(LAYOUT_LOGO_KEY) || TSA_LAYOUT_VALUE;
			var logo =
				logoValue === TSA_LAYOUT_VALUE
					? current.logoBg || side
					: getLayoutColor('logo', logoValue) || current.logoBg || side;
			var logoPreset = getLayoutPreset('logo', logoValue);
			var tabsValue = readTheme(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var tab = getLayoutColor('tabs', tabsValue);
			var tabPreset = getLayoutPreset('tabs', tabsValue);
			// 四区自定义色值优先于亮/暗/主色预设，文字与指示色按底色明暗取对应分组
			var customColors = {};
			LAYOUT_TARGETS.forEach(function (target) {
				var custom = readTheme(LAYOUT_COLOR_KEYS[target]);
				if (!isHexColor(custom)) {
					return;
				}
				customColors[target] = custom.trim().toUpperCase();
				var tone = isLightColor(customColors[target]) ? 'light' : 'dark';
				var tonePreset = getLayoutPreset(target, tone);
				if (target === 'side') {
					side = customColors[target];
					sideValue = tone;
					sidePreset = tonePreset;
					forceLightSide = false;
				} else if (target === 'header') {
					header = customColors[target];
					headerValue = tone;
					headerPreset = tonePreset;
				} else if (target === 'tabs') {
					tab = customColors[target];
					tabsValue = tone;
					tabPreset = tonePreset;
				} else if (target === 'logo') {
					logo = customColors[target];
					logoValue = tone;
					logoPreset = tonePreset;
				}
			});
			areaColors = { side: side, header: header, tabs: tab, logo: logo };
			var sideText =
				sidePreset && sidePreset.text
					? getLayoutColor('side', sideValue, 'text') || ''
					: current.sideText || '';
			var menuText =
				sidePreset && sidePreset.menuText
					? getLayoutColor('side', sideValue, 'menuText') || ''
					: current.menuText || sideText;
			var hrefText =
				sidePreset && sidePreset.hrefText
					? getLayoutColor('side', sideValue, 'hrefText') || ''
					: current.hrefText || sideText;
			var logoText =
				logoPreset && logoPreset.text
					? getLayoutColor('logo', logoValue, 'text') || ''
					: current.logoText || '';
			var headerText =
				headerPreset && headerPreset.text
					? getLayoutColor('header', headerValue, 'text') || ''
					: current.headerText || '';
			var headerHrefText =
				headerPreset && headerPreset.hrefText
					? getLayoutColor('header', headerValue, 'hrefText') || ''
					: current.headerHrefText || headerText;
			applyAreaSelectedVars(style, current);
			var tabText =
				tabPreset && tabPreset.text
					? getLayoutColor('tabs', tabsValue, 'text') || ''
					: current.tabText || '';
			var tabActiveText =
				tabPreset && tabPreset.checked
					? getLayoutColor('tabs', tabsValue, 'checked') || ''
					: current.tabChecked || tabText;
			var sideIndicator =
				sidePreset && sidePreset.indicator
					? getLayoutColor('side', sideValue, 'indicator') || ''
					: current.sideIndicator || '';
			var headerIndicator =
				headerPreset && headerPreset.indicator
					? getLayoutColor('header', headerValue, 'indicator') || ''
					: current.headerIndicator || '';
			var tabIndicator =
				tabPreset && tabPreset.indicator
					? getLayoutColor('tabs', tabsValue, 'indicator') || ''
					: current.tabIndicator || '';
			var headerSwitch = getConfiguredSwitch(
				current,
				(headerPreset && headerPreset.switch) || 'tsa-header-switch'
			);
			applyConfiguredRoles(style, {
				sideText: sideText,
				menuText: menuText,
				hrefText: hrefText,
				logoText: logoText,
				headerText: headerText,
				headerHrefText: headerHrefText,
				tabText: tabText,
				tabActiveText: tabActiveText,
				sideIndicator: sideIndicator,
				headerIndicator: headerIndicator,
				tabIndicator: tabIndicator,
				panelIndicator: current.rolesIndicatorPanel || '',
				selectedText: current.rolesSelectedText,
				selectedFg: current.rolesSelectedFg,
				headerSwitch: headerSwitch,
			});
			style.setProperty('--tsa-side', side);
			style.setProperty('--tsa-logo', logo);
			style.setProperty(
				'--tsa-side-border',
				isLightColor(side) ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)'
			);
			style.setProperty('--tsa-header', header);
			style.setProperty('--tsa-tab', tab);
			style.setProperty(
				'--tsa-tab-border',
				isLightColor(tab) ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'
			);
			setTextVars(current.rolesContentText || '', headerText, sideText);
			// 菜单/顶栏交互态按底色明暗分流：亮底用指示色浅底高亮，深底用白色叠加
			var selected = sideIndicator;
			style.setProperty(
				'--tsa-menu-hover-bg',
				isLightColor(side) ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.1)'
			);
			style.setProperty(
				'--tsa-menu-active-bg',
				isLightColor(side)
					? 'color-mix(in srgb, ' + selected + ' 12%, transparent)'
					: 'rgba(255, 255, 255, 0.18)'
			);
			style.setProperty(
				'--tsa-menu-active-fg',
				isLightColor(side) && !forceLightSide ? selected : sideText
			);
			style.setProperty(
				'--tsa-header-hover-bg',
				isLightColor(header) ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.1)'
			);
			if (customColors.tabs) {
				var darkContent = !isLightColor(tab);
				style.setProperty(
					'--tsa-body-bg',
					current.body || (darkContent ? side : '#F7F7F7')
				);
				style.setProperty('--tsa-card-bg', darkContent ? tab : '#FAFAFA');
				style.setProperty(
					'--tsa-border-muted',
					darkContent ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'
				);
			}
			syncLayoutColorLabels({
				side: sideText,
				header: headerText,
				tabs: tabText,
				logo: logoText,
			});
			syncThemeColor(side);
		}

		function getLayoutColorText(target) {
			var key = target === 'tabs' ? '--tsa-tab-text' : '--tsa-' + target + '-text';
			return getComputedStyle(document.documentElement).getPropertyValue(key).trim();
		}

		function syncLayoutColorLabels(colors) {
			LAYOUT_TARGETS.forEach(function (target) {
				var color = colors && colors[target] ? colors[target] : getLayoutColorText(target);
				$('.layout-color-label[data-layout-color-label="' + target + '"]').css(
					'color',
					color
				);
				$(
					'.layout-color-picker[data-layout-color-target="' +
						target +
						'"] .layui-colorpicker-trigger-i'
				).css('color', color);
			});
		}

		function getLayoutColorValue(target) {
			var stored = readTheme(LAYOUT_COLOR_KEYS[target]);
			return isHexColor(stored) ? stored.trim() : areaColors[target] || LIGHT_LAYOUT_COLOR;
		}

		function updateLayoutColorInfo(target, value) {
			var color = isHexColor(value) ? value.trim() : '';
			$('.layout-color-info[data-layout-color-swatch="' + target + '"]').css(
				'background-color',
				color
			);
		}

		function buildLayoutColorRows() {
			var rows = LAYOUT_TARGETS.map(function (target) {
				return (
					'<div class="layout-color-row">\n' +
					'<div class="layout-color-info" data-layout-color-swatch="' +
					target +
					'" style="background-color:' +
					getLayoutColorValue(target) +
					'">\n' +
					'<span class="layout-color-label" data-layout-color-label="' +
					target +
					'">' +
					LAYOUT_COLOR_LABELS[target] +
					'</span>\n' +
					'</div>\n' +
					'<div class="layout-color-control">\n' +
					'<div class="layout-color-picker" data-layout-color-target="' +
					target +
					'"></div>\n' +
					'</div>\n' +
					'</div>\n'
				);
			}).join('');
			return '<div class="layout-color-list">' + rows + '</div>\n';
		}

		function renderLayoutColorPickers() {
			LAYOUT_TARGETS.forEach(function (target) {
				var elem = $('.layout-color-picker[data-layout-color-target="' + target + '"]');
				if (!elem.length) {
					return;
				}
				var color = getLayoutColorValue(target);
				elem.empty().removeClass('layui-inline').removeAttr('lay-colorpicker-id');
				colorpicker.render({
					elem: elem[0],
					color: color,
					format: 'hex',
					predefine: true,
					change: function (value) {
						updateLayoutColorInfo(target, value);
					},
					done: function (value) {
						if (!isHexColor(value)) {
							return;
						}
						writeTheme(LAYOUT_COLOR_KEYS[target], value.trim().toUpperCase());
						applyLayoutPreset();
						updateLayoutColorInfo(target, value);
					},
				});
				updateLayoutColorInfo(target, color);
			});
			syncLayoutColorLabels();
		}

		function buildLayoutHtml() {
			return (
				'<div class="mytsaone-color layout-content">\n' +
				'<div class="color-title">界面布局</div>\n' +
				'<div class="tsa-content palette-content layout-preset-content">\n' +
				buildLayoutColorRows() +
				'</div>\n' +
				'</div>'
			);
		}

		// 透明度滑块的 DOM 结构一致，仅标签、存储键与初始值不同
		function buildOpacityRow(label, key, value, disabled) {
			return (
				'<div class="skin-opacity' +
				(disabled ? ' is-disabled' : '') +
				'">\n' +
				'<span class="skin-opacity-label">' +
				label +
				'</span>\n' +
				'<input type="range" class="skin-opacity-range" data-opacity-key="' +
				key +
				'" min="0" max="100" step="1" value="' +
				value +
				'"' +
				(disabled ? ' disabled' : '') +
				'>\n' +
				'<span class="skin-opacity-value">' +
				value +
				'%</span>\n' +
				'</div>\n'
			);
		}

		function buildSkinSection(title, className, content, empty) {
			return (
				'<div class="mytsaone-color skin-group ' +
				className +
				(empty ? ' is-empty' : '') +
				'">\n' +
				'<div class="color-title">' +
				title +
				'</div>\n' +
				'<div class="skin-content">' +
				content +
				'</div>\n' +
				'</div>'
			);
		}

		function buildSkinHtml() {
			var skins = getSkins();
			var current = readTheme('skin-background') || '';
			var hasSkin = !!current;

			var areaRows = SKIN_AREA_OPACITIES.map(function (area) {
				return buildOpacityRow(
					area.label,
					area.key,
					readOpacity(area.key, DEFAULT_SKIN_OPACITY),
					!hasSkin
				);
			}).join('');
			var iframeOpacity = readOpacity(IFRAME_SKIN_OPACITY_KEY, DEFAULT_SKIN_OPACITY);
			var items =
				'<li' +
				(current ? '' : ' class="layui-this"') +
				' data-select-skin=""><span class="skin-thumb skin-empty">无背景</span></li>';
			$.each(skins, function (i, skin) {
				items +=
					'<li' +
					(String(skin.id) === String(current) ? ' class="layui-this"' : '') +
					' data-select-skin="' +
					skin.id +
					'" title="' +
					(skin.label || '') +
					'"><span class="skin-thumb" style="background-image: url(\'' +
					(skin.thumb || skin.src) +
					'\');"></span></li>';
			});
			var opacityRows =
				areaRows +
				buildOpacityRow('内容组件', IFRAME_SKIN_OPACITY_KEY, iframeOpacity, !hasSkin);
			var maskRow =
				'<div class="skin-mask-row">\n' +
				'<span class="skin-mask-label">背景蒙层</span>\n' +
				'<div class="skin-mask-color"></div>\n' +
				'</div>\n';
			return (
				buildSkinSection(
					'背景皮肤',
					'skin-gallery-group',
					'<ul class="skin-list">' + items + '</ul>\n'
				) +
				buildSkinSection('透明度调整', 'skin-opacity-group', opacityRows, !hasSkin) +
				buildSkinSection('背景蒙层', 'skin-mask-group', maskRow, !hasSkin)
			);
		}

		function syncThemeModeSwitch(checked) {
			var changed = false;
			$.each($('#ID-header-theme-mode-nav'), function (i, elem) {
				if (elem.checked !== !!checked) {
					elem.checked = !!checked;
					changed = true;
				}
			});
			if (changed) {
				form.render('checkbox');
			}
		}

		var theme = {
			/**
			 * 主题初始化：配色方案 + 布局预设 + 皮肤 + 自动顶栏
			 *
			 * @param {*} option mytsa.config 配置
			 */
			render: function (option) {
				config = option;
				themeStyleRules = {};
				themeStyleElement = document.getElementById(STYLE_ELEMENT_ID);
				renderThemeStyle();

				// 按站点隔离主题存储，避免同源多站点共用 localStorage 造成串站
				var site = (option && option.site) || {};
				themePrefix = site.scope ? 'mytsa:' + site.scope + ':' : '';

				return loadThemeData(option).then(function (data) {
					config.colors = data.colors;
					config.theme = config.theme || {};
					config.theme.skins = data.skins;
					config.theme.layouts = data.layouts;
					// 应用配色方案；暗黑模式同时影响 iframe 与未显式选择的标签栏预设
					applyActiveTheme();
					applyLayoutPreset();
					applySkin();
					syncThemeModeSwitch(isDarkTsa());
					return config;
				});
			},
		};

		body.on('click', '.setting', function () {
			var headerHtml = buildPanelHeaderHtml();
			var layoutHtml = buildLayoutHtml();
			var paletteHtml = buildPaletteHtml();
			var skinHtml = buildSkinHtml();
			var resetHtml = buildResetHtml();

			layer.open({
				type: 1,
				offset: 'r',
				area: ['320px', '100%'],
				title: false,
				shade: 0.1,
				closeBtn: 0,
				shadeClose: false,
				anim: -1,
				skin: 'layer-anim-right',
				move: false,
				content: headerHtml + paletteHtml + layoutHtml + skinHtml + resetHtml,
				success: function (layero, index) {
					layero.find('.layui-layer-content').css({
						height: '100%',
						overflowY: 'auto',
					});

					form.render();

					renderMaskPicker();
					renderLayoutColorPickers();

					function closePanel() {
						var $layero = $('#layui-layer' + index);
						var offset = $layero.length ? $layero.offset() : null;
						if (!offset) {
							layer.close(index);
							return;
						}
						$layero.animate(
							{
								left: offset.left + $layero.width(),
							},
							200,
							function () {
								layer.close(index);
							}
						);
					}
					layero.find('.theme-panel-close').on('click', closePanel);
					$('#layui-layer-shade' + index).click(closePanel);

					form.render('checkbox');
				},
			});
		});

		form.on('switch(header-theme-mode)', function (data) {
			var id = data.elem.checked ? 'dark' : 'light';
			var mode = getItemById(getModeList(), id);
			if (!mode) {
				return;
			}
			writeTheme('theme-mode', mode.id);
			applyActiveTheme();
			applyLayoutPreset();
			renderLayoutColorPickers();
			renderMaskPicker();
			syncThemeModeSwitch(data.elem.checked);
		});

		body.on('click', '[data-select-skin]', function () {
			var id = $(this).attr('data-select-skin');
			var skin = id ? getItemById(getSkins(), id) : null;
			$('[data-select-skin]').removeClass('layui-this');
			$(this).addClass('layui-this');
			if (id) {
				writeTheme('skin-background', id);
			} else {
				removeTheme('skin-background');
			}
			// 点击皮肤时套用配置中的默认方案（各区透明度 + 背景蒙层）
			if (skin) {
				$.each(SKIN_ALL_OPACITY_AREAS, function (i, area) {
					writeTheme(
						area.key,
						String(getSkinOpacity(skin, area.name, DEFAULT_SKIN_OPACITY))
					);
				});
				if (skin.mask) {
					writeTheme('skin-mask-color', skin.mask);
				}
			}
			applySkin();
			var $panel = $(this).closest('.layui-layer');
			var $groups = $panel.find('.skin-opacity-group, .skin-mask-group');
			$groups.toggleClass('is-empty', !id);
			$panel.find('.skin-opacity').toggleClass('is-disabled', !id);
			$panel.find('.skin-opacity-range').prop('disabled', !id);
			if (skin) {
				$.each(SKIN_AREA_OPACITIES, function (i, area) {
					var opacity = readOpacity(area.key, DEFAULT_SKIN_OPACITY);
					$panel
						.find('[data-opacity-key="' + area.key + '"]')
						.val(opacity)
						.closest('.skin-opacity')
						.find('.skin-opacity-value')
						.text(opacity + '%');
				});
				var iframeOpacity = readOpacity(IFRAME_SKIN_OPACITY_KEY, DEFAULT_SKIN_OPACITY);
				$panel
					.find('[data-opacity-key="' + IFRAME_SKIN_OPACITY_KEY + '"]')
					.val(iframeOpacity)
					.closest('.skin-opacity')
					.find('.skin-opacity-value')
					.text(iframeOpacity + '%');
				renderMaskPicker();
			}
		});

		var opacityFrame = null;
		var pendingOpacity = null;

		var requestFrame = window.requestAnimationFrame
			? function (callback) {
					return window.requestAnimationFrame(callback);
				}
			: function (callback) {
					return window.setTimeout(callback, 16);
				};
		var cancelFrame = window.cancelAnimationFrame
			? function (id) {
					window.cancelAnimationFrame(id);
				}
			: function (id) {
					window.clearTimeout(id);
				};

		function readOpacityValue(input) {
			var value = Number($(input).val());
			if (isNaN(value)) {
				value = DEFAULT_SKIN_OPACITY;
			}
			return Math.min(100, Math.max(0, value));
		}

		function showOpacityValue(input, value) {
			$(input)
				.closest('.skin-opacity')
				.find('.skin-opacity-value')
				.text(value + '%');
		}

		// 拖拽期间按帧合并更新：写入会话键后同源 iframe 通过 storage 事件即时生效，无需重载
		function scheduleOpacityApply(key, value) {
			pendingOpacity = { key: key, value: value };
			if (opacityFrame !== null) {
				return;
			}
			opacityFrame = requestFrame(function () {
				opacityFrame = null;
				if (!pendingOpacity) {
					return;
				}
				writeTheme(pendingOpacity.key, String(pendingOpacity.value));
				pendingOpacity = null;
				applySkin();
			});
		}

		function flushOpacityApply(key, value) {
			if (opacityFrame !== null) {
				cancelFrame(opacityFrame);
				opacityFrame = null;
			}
			pendingOpacity = null;
			writeTheme(key, String(value));
			applySkin();
		}

		body.on('input', '.skin-opacity-range', function () {
			var key = $(this).attr('data-opacity-key') || SKIN_BODY_OPACITY_KEY;
			var value = readOpacityValue(this);
			showOpacityValue(this, value);
			scheduleOpacityApply(key, value);
		});

		body.on('change', '.skin-opacity-range', function () {
			var key = $(this).attr('data-opacity-key') || SKIN_BODY_OPACITY_KEY;
			var value = readOpacityValue(this);
			showOpacityValue(this, value);
			flushOpacityApply(key, value);
		});

		// 切换配色方案时背景皮肤回到“无背景”，避免背景图与新配色叠加
		function resetSkinBackground() {
			removeTheme('skin-background');
			applySkin();
			$('[data-select-skin]').removeClass('layui-this');
			$('[data-select-skin=""]').addClass('layui-this');
			var $groups = $('.skin-opacity-group, .skin-mask-group').addClass('is-empty');
			$groups.find('.skin-opacity').addClass('is-disabled');
			$groups.find('.skin-opacity-range').prop('disabled', true);
		}

		function applyPresetColor(color, active) {
			$('[data-select-color]').removeClass('layui-this');
			if (active) {
				active.addClass('layui-this');
			}
			// 选择配色方案时清除历史布局预设，四区自定义色值独立保留，文字与指示色随新方案明暗分组刷新
			removeTheme(LAYOUT_SIDE_KEY);
			removeTheme(LAYOUT_HEADER_KEY);
			removeTheme(LAYOUT_TABS_KEY);
			removeTheme(LAYOUT_LOGO_KEY);
			resetSkinBackground();
			writeTheme('theme-color', color.id);
			// 后台外壳使用所选配色，iframe 使用自身静态样式
			var tsa = buildEffectiveTsa(color);
			applyRootMode();
			applyColor(tsa);
			applyTsa(tsa);
			applyLayoutPreset();
			renderLayoutColorPickers();
			renderMaskPicker();
		}

		body.on('click', '[data-select-color]', function () {
			var color = getItemById(getColorList(), $(this).attr('data-select-color'));
			if (color) {
				applyPresetColor(color, $(this));
			}
		});

		// 主题重置：清除全部主题偏好，刷新后回到配置中的默认模式、配色与皮肤
		body.on('click', '.reset-theme', function () {
			$.each(
				[
					'theme-mode',
					'theme-color',
					'theme-layout-side',
					'theme-layout-header',
					'theme-layout-tabs',
					'theme-layout-logo',
					'skin-background',
					'skin-logo-opacity',
					'skin-menu-opacity',
					'skin-header-opacity',
					'skin-tabs-opacity',
					'skin-body-opacity',
					'skin-iframe-opacity',
					'skin-mask-color',
				],
				function (i, key) {
					removeTheme(key);
				}
			);
			LAYOUT_TARGETS.forEach(function (target) {
				removeTheme(LAYOUT_COLOR_KEYS[target]);
			});
			layui.sessionData(SKIN_ALPHA_TABLE, { key: SKIN_ALPHA_KEY, remove: true });
			window.location.reload();
		});

		exports(MOD_NAME, theme);
	}
);
