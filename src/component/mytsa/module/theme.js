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

		// 主题变量默认写入 html style 以兼容外部调用；后台与登录页显式改用独立 style 标签，
		// 避免 documentElement 上出现大量内联变量。
		var STYLE_ELEMENT_ID = 'mytsa-theme-vars';
		var styleTarget = 'inline';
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
			if (styleTarget !== 'stylesheet') {
				return document.documentElement.style;
			}
			if (!themeStyleElement) {
				themeStyleElement = document.getElementById(STYLE_ELEMENT_ID);
				if (!themeStyleElement) {
					themeStyleElement = document.createElement('style');
					themeStyleElement.id = STYLE_ELEMENT_ID;
					(document.head || document.documentElement).appendChild(themeStyleElement);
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

		// 兜底数据地址与默认区域色：默认色在加载 colors.fallback.json 后填充
		var COLOR_FALLBACK_URL = 'api/colors.fallback.json';
		var areaDefaults = { side: '', header: '' };

		// 所有配色角色直接来自 colors.json；这里只保留明暗分流与透明度格式化工具
		var isLightColor = themeColor.isLightColor,
			withAlpha = themeColor.withAlpha,
			isDarkHeaderText = themeColor.isDarkHeaderText;

		// 将分组配置展开为运行时字段，同时兼容旧版扁平配置。
		function expandColor(color) {
			if (!color) {
				return color;
			}
			if (typeof color.side === 'string') {
				return color;
			}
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
			var logo = color.logo && typeof color.logo === 'object' ? color.logo : {};
			var logoLight = logo.light || {};
			var logoDark = logo.dark || {};
			var roles = color.roles || {};
			var headerSwitchLight = headerSwitch.light || {};
			var headerSwitchDark = headerSwitch.dark || {};
			var legacyLogo = typeof color.logo === 'string' ? color.logo : side.logo;
			// 主色取顶层 primary，兼容旧版 global.primary / global.selected；四区只提供 bg/text。
			var primary = color.primary || global.primary || global.selected;
			return Object.assign({}, color, {
				side: side.bg,
				sideText: side.text || color.sideText || '',
				menuText: side.menuText || color.menuText || side.text || '',
				hrefText: side.hrefText || color.hrefText || side.text || '',
				sideIndicator: side.indicator || '',
				// 亮/暗侧栏文字色与指示色独立于当前方案，供亮色/暗色侧栏预设取色
				sideLightText: sideLight.text || '',
				sideLightMenuText: sideLight.menuText || sideLight.text || '',
				sideLightHrefText: sideLight.hrefText || sideLight.text || '',
				sideLightIndicator: sideLight.indicator || '',
				sideDarkText: sideDark.text || '',
				sideDarkMenuText: sideDark.menuText || sideDark.text || '',
				sideDarkHrefText: sideDark.hrefText || sideDark.text || '',
				sideDarkIndicator: sideDark.indicator || '',
				// 亮/暗顶栏文字色与指示色独立于当前方案，供亮色/暗色顶栏预设取色
				headerLightText: headerLight.text || '',
				headerLightHrefText: headerLight.hrefText || headerLight.text || '',
				headerLightIndicator: headerLight.indicator || '',
				headerDarkText: headerDark.text || '',
				headerDarkHrefText: headerDark.hrefText || headerDark.text || '',
				headerDarkIndicator: headerDark.indicator || '',
				// 亮/暗 LOGO 文字色独立于当前方案，供亮色/暗色 LOGO 预设取色
				logoLightText: logoLight.text || '',
				logoDarkText: logoDark.text || '',
				// 亮/暗标签栏文字色与指示色独立于当前方案，供亮色/暗色标签栏预设取色
				tabLightText: tabsLight.text || '',
				tabLightChecked: tabsLight.checked || tabsLight.text || '',
				tabLightIndicator: tabsLight.indicator || '',
				tabDarkText: tabsDark.text || '',
				tabDarkChecked: tabsDark.checked || tabsDark.text || '',
				tabDarkIndicator: tabsDark.indicator || '',
				sidePrimary: primary,
				sideSelected: primary,
				headerPrimary: primary,
				headerSelected: primary,
				logoPrimary: primary,
				logoSelected: primary,
				tabPrimary: primary,
				tabSelected: primary,
				primary: primary,
				selected: primary,
				// 指示色角色：与品牌表面色分离，白色方案由配置提供深色指示色
				indicator: color.indicator || primary,
				// 配色方案色块背景与文字色，缺省沿用主色与白字
				paletteBg: global.bg || primary,
				paletteText: global.text || '#FFFFFF',
				logo: logo.bg || legacyLogo,
				logoBg: logo.bg || side.logoBg || legacyLogo,
				logoText: logo.text || color.logoText || '',
				header: header.bg,
				headerText: header.text,
				headerHrefText: header.hrefText || header.text || color.headerHrefText || '',
				headerIndicator: header.indicator || '',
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
				tab: tabs.bg,
				tabText: tabs.text || color.tabText || '',
				// 选中标签文字色独立配置，缺省沿用 tabs.text
				tabChecked: tabs.checked || tabs.text || color.tabChecked || '',
				tabIndicator: tabs.indicator || '',
				body: body.bg,
				shades: global.shades,
				color: global.color || primary,
				maskColor: global.maskColor,
				cardBg: body.cardBg,
				defaultLayout: global.defaultLayout,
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

		// 具名十色字段（对应 light.css 的 --global-color-1 ~ --global-color-10）；
		// 旧配置只写 global.shades 时按原顺序回退
		var TSA_SHADE_FIELDS = [
			'first',
			'second',
			'third',
			'fourth',
			'fifth',
			'sixth',
			'seventh',
			'eighth',
			'ninth',
			'tenth',
		];
		function getShadeValues(color) {
			var values = [];
			$.each(TSA_SHADE_FIELDS, function (i, field) {
				if (color && color[field]) {
					values.push(color[field]);
				}
			});
			return values;
		}

		// 归一化一套配色方案（colors 每项即完整六位置配色）
		function normalizeColor(color) {
			color = expandColor(color) || {};
			var side = color.side || color.base || areaDefaults.side;
			var header = color.header || areaDefaults.header;
			return {
				id: color.id,
				label: color.label,
				side: side,
				sideText: color.sideText || '',
				menuText: color.menuText || color.sideText || '',
				hrefText: color.hrefText || color.sideText || '',
				sideIndicator: color.sideIndicator || '',
				sideLightText: color.sideLightText || '',
				sideLightMenuText: color.sideLightMenuText || '',
				sideLightHrefText: color.sideLightHrefText || '',
				sideLightIndicator: color.sideLightIndicator || '',
				sideDarkText: color.sideDarkText || '',
				sideDarkMenuText: color.sideDarkMenuText || '',
				sideDarkHrefText: color.sideDarkHrefText || '',
				sideDarkIndicator: color.sideDarkIndicator || '',
				headerLightText: color.headerLightText || '',
				headerLightHrefText: color.headerLightHrefText || color.headerLightText || '',
				headerLightIndicator: color.headerLightIndicator || '',
				headerDarkText: color.headerDarkText || '',
				headerDarkHrefText: color.headerDarkHrefText || color.headerDarkText || '',
				headerDarkIndicator: color.headerDarkIndicator || '',
				logoLightText: color.logoLightText || '',
				logoDarkText: color.logoDarkText || '',
				tabLightText: color.tabLightText || '',
				tabLightChecked: color.tabLightChecked || color.tabLightText || '',
				tabLightIndicator: color.tabLightIndicator || '',
				tabDarkText: color.tabDarkText || '',
				tabDarkChecked: color.tabDarkChecked || color.tabDarkText || '',
				tabDarkIndicator: color.tabDarkIndicator || '',
				sidePrimary:
					color.sidePrimary || color.sideSelected || color.primary || color.selected,
				header: header,
				headerText: color.headerText || '',
				headerHrefText: color.headerHrefText || color.headerText || '',
				headerIndicator: color.headerIndicator || '',
				headerSwitchFg: color.headerSwitchFg || '',
				headerSwitchBorder: color.headerSwitchBorder || '',
				headerSwitchThumb: color.headerSwitchThumb || '',
				headerSwitchOnBg: color.headerSwitchOnBg || '',
				headerSwitchLightFg: color.headerSwitchLightFg || '',
				headerSwitchLightBorder: color.headerSwitchLightBorder || '',
				headerSwitchLightThumb: color.headerSwitchLightThumb || '',
				headerSwitchLightOnBg: color.headerSwitchLightOnBg || '',
				headerSwitchDarkFg: color.headerSwitchDarkFg || '',
				headerSwitchDarkBorder: color.headerSwitchDarkBorder || '',
				headerSwitchDarkThumb: color.headerSwitchDarkThumb || '',
				headerSwitchDarkOnBg: color.headerSwitchDarkOnBg || '',
				headerPrimary:
					color.headerPrimary || color.headerSelected || color.primary || color.selected,
				tab: color.tab || header,
				tabText: color.tabText || '',
				tabChecked: color.tabChecked || color.tabText || '',
				tabIndicator: color.tabIndicator || '',
				tabPrimary:
					color.tabPrimary || color.tabSelected || color.primary || color.selected,
				logo: color.logo || side,
				logoBg: color.logoBg || color.logo || side,
				logoText: color.logoText || '',
				logoPrimary:
					color.logoPrimary || color.logoSelected || color.primary || color.selected,
				body: color.body,
				primary: color.primary || color.selected,
				// 指示色角色：缺省沿用主色；单独配置后用于选中/激活等指示性前景
				indicator: color.indicator || color.primary || color.selected,
				accent: color.accent || '',
				selected: color.selected || color.primary,
				paletteBg: color.paletteBg || color.primary || color.selected,
				paletteText: color.paletteText || '#FFFFFF',
				shades: color.shades || [],
				shadeVars: getShadeValues(color),
				color: color.color || color.primary || color.selected,
				maskColor: color.maskColor,
				cardBg: color.cardBg,
				rolesSelectedText: color.rolesSelectedText || '',
				rolesSelectedFg: color.rolesSelectedFg || '',
				rolesContentText: color.rolesContentText || '',
				rolesIndicatorPanel: color.rolesIndicatorPanel || '',
			};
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
			var byId = getItemById(getColorList(), readTheme('theme-color'));
			return byId || getStoredColor() || fallback;
		}

		function getCurrentMode() {
			var id =
				readTheme('theme-mode') || (config && config.theme && config.theme.defaultMode);
			return getItemById(getModeList(), id) || getModeList()[0];
		}

		// 暗黑模式只作用于 iframe 与默认标签栏；后台外壳始终使用所选配色方案的浅色方案。
		function buildEffectiveTsa(color) {
			var c = normalizeColor(color);
			return {
				id: 'light',
				label: c.label,
				mode: 'light',
				side: c.side,
				sideText: c.sideText,
				menuText: c.menuText,
				hrefText: c.hrefText,
				sideIndicator: c.sideIndicator,
				sideLightText: c.sideLightText,
				sideLightMenuText: c.sideLightMenuText,
				sideLightHrefText: c.sideLightHrefText,
				sideLightIndicator: c.sideLightIndicator,
				sideDarkText: c.sideDarkText,
				sideDarkMenuText: c.sideDarkMenuText,
				sideDarkHrefText: c.sideDarkHrefText,
				sideDarkIndicator: c.sideDarkIndicator,
				headerLightText: c.headerLightText,
				headerLightHrefText: c.headerLightHrefText,
				headerLightIndicator: c.headerLightIndicator,
				headerDarkText: c.headerDarkText,
				headerDarkHrefText: c.headerDarkHrefText,
				headerDarkIndicator: c.headerDarkIndicator,
				logoLightText: c.logoLightText,
				logoDarkText: c.logoDarkText,
				tabLightText: c.tabLightText,
				tabLightChecked: c.tabLightChecked,
				tabLightIndicator: c.tabLightIndicator,
				tabDarkText: c.tabDarkText,
				tabDarkChecked: c.tabDarkChecked,
				tabDarkIndicator: c.tabDarkIndicator,
				sidePrimary: c.sidePrimary,
				sideSelected: c.sidePrimary,
				header: c.header,
				headerText: c.headerText,
				headerHrefText: c.headerHrefText,
				headerIndicator: c.headerIndicator,
				headerSwitchFg: c.headerSwitchFg,
				headerSwitchBorder: c.headerSwitchBorder,
				headerSwitchThumb: c.headerSwitchThumb,
				headerSwitchOnBg: c.headerSwitchOnBg,
				headerSwitchLightFg: c.headerSwitchLightFg,
				headerSwitchLightBorder: c.headerSwitchLightBorder,
				headerSwitchLightThumb: c.headerSwitchLightThumb,
				headerSwitchLightOnBg: c.headerSwitchLightOnBg,
				headerSwitchDarkFg: c.headerSwitchDarkFg,
				headerSwitchDarkBorder: c.headerSwitchDarkBorder,
				headerSwitchDarkThumb: c.headerSwitchDarkThumb,
				headerSwitchDarkOnBg: c.headerSwitchDarkOnBg,
				headerPrimary: c.headerPrimary,
				headerSelected: c.headerPrimary,
				tab: c.tab,
				tabText: c.tabText,
				tabChecked: c.tabChecked,
				tabIndicator: c.tabIndicator,
				tabPrimary: c.tabPrimary,
				tabSelected: c.tabPrimary,
				logo: c.logo,
				logoBg: c.logoBg,
				logoText: c.logoText,
				logoPrimary: c.logoPrimary,
				logoSelected: c.logoPrimary,
				body: c.body,
				primary: c.primary,
				indicator: c.indicator,
				accent: c.accent,
				selected: c.primary,
				paletteBg: c.paletteBg,
				paletteText: c.paletteText,
				shades: c.shades,
				shadeVars: c.shadeVars,
				cardBg: c.cardBg,
				rolesSelectedText: c.rolesSelectedText,
				rolesSelectedFg: c.rolesSelectedFg,
				rolesContentText: c.rolesContentText,
				rolesIndicatorPanel: c.rolesIndicatorPanel,
			};
		}

		// 应用当前配色方案；暗黑模式同步给 iframe 和未显式选择的标签栏
		function applyActiveTheme() {
			var mode = resolveMode(config);
			var color = resolveColor(config);
			var tsa = buildEffectiveTsa(color);
			applyRootMode();
			applyColor(tsa);
			applyTsa(tsa);
			syncToIframe('full');
			writeThemeMany({
				'theme-mode': mode.id,
				'theme-color': color.id,
				'theme-color-value': JSON.stringify(color),
				'theme-color-color': color.primary || color.selected,
				'theme-color-second': color.tab || '',
			});
			return color;
		}

		// 旧版本曾把配色方案派生的底色/文字写入 iframe，现由 iframe 的 light/dark 样式自行决定。
		// 保留名单仅为清理历史缓存，不再下发；所有配色方案在此保持一致。
		var IFRAME_LEGACY_SURFACE_VARS = [
			'--tsa-body-bg',
			'--tsa-card-bg',
			'--tsa-text',
			'--tsa-border-muted',
		];
		var IFRAME_ACCENT_VARS = [
			'--skin-alpha',
			'--tsa-side-border',
			'--tsa-selected-text',
			'--global-selected-color',
			'--tsa-indicator',
			'--global-accent-color',
			'--global-tab-color',
			'--global-header-color',
			'--global-color-1',
			'--global-color-2',
			'--global-color-3',
			'--global-color-4',
			'--global-color-5',
		];
		var IFRAME_VARS = IFRAME_LEGACY_SURFACE_VARS.concat(IFRAME_ACCENT_VARS);

		// 侧栏/顶栏/标签栏/LOGO 预设：亮色、暗色、主色；未选择时沿用当前配色方案
		var LAYOUT_SIDE_KEY = 'theme-layout-side';
		var LAYOUT_HEADER_KEY = 'theme-layout-header';
		var LAYOUT_TABS_KEY = 'theme-layout-tabs';
		var LAYOUT_LOGO_KEY = 'theme-layout-logo';
		var TSA_LAYOUT_VALUE = 'tsa';
		var LIGHT_LAYOUT_COLOR = '#FAFAFA';
		var DARK_LAYOUT_COLOR = '#17171A';
		var LAYOUT_FALLBACK = [
			{
				target: 'side',
				value: 'light',
				label: '亮色侧栏',
				bg: LIGHT_LAYOUT_COLOR,
				text: 'tsa-side-light-text',
				menuText: 'tsa-side-light-menu-text',
				hrefText: 'tsa-side-light-href-text',
				indicator: 'tsa-side-light-indicator',
			},
			{
				target: 'side',
				value: 'dark',
				label: '暗色侧栏',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-side-dark-text',
				menuText: 'tsa-side-dark-menu-text',
				hrefText: 'tsa-side-dark-href-text',
				indicator: 'tsa-side-dark-indicator',
			},
			{
				target: 'side',
				value: 'primary',
				label: '主色侧栏',
				bg: 'tsa-side',
				text: 'tsa-side-text',
				menuText: 'tsa-side-menu-text',
				hrefText: 'tsa-side-href-text',
				indicator: 'tsa-side-indicator',
			},
			{
				target: 'header',
				value: 'light',
				label: '亮色顶栏',
				bg: LIGHT_LAYOUT_COLOR,
				text: 'tsa-header-light-text',
				hrefText: 'tsa-header-light-href-text',
				indicator: 'tsa-header-light-indicator',
				switch: 'tsa-header-switch-light',
			},
			{
				target: 'header',
				value: 'dark',
				label: '暗色顶栏',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-header-dark-text',
				hrefText: 'tsa-header-dark-href-text',
				indicator: 'tsa-header-dark-indicator',
				switch: 'tsa-header-switch-dark',
			},
			{
				target: 'header',
				value: 'primary',
				label: '主色顶栏',
				bg: 'tsa-header',
				text: 'tsa-header-text',
				hrefText: 'tsa-header-href-text',
				indicator: 'tsa-header-indicator',
				switch: 'tsa-header-switch',
			},
			{
				target: 'tabs',
				value: 'light',
				label: '亮色标签栏',
				bg: LIGHT_LAYOUT_COLOR,
				text: 'tsa-tabs-light-text',
				checked: 'tsa-tabs-light-checked',
				indicator: 'tsa-tabs-light-indicator',
			},
			{
				target: 'tabs',
				value: 'dark',
				label: '暗色标签栏',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-tabs-dark-text',
				checked: 'tsa-tabs-dark-checked',
				indicator: 'tsa-tabs-dark-indicator',
			},
			{
				target: 'tabs',
				value: 'primary',
				label: '主色标签栏',
				bg: 'tsa-tabs',
				text: 'tsa-tabs-text',
				checked: 'tsa-tabs-checked',
				indicator: 'tsa-tabs-indicator',
			},
			{
				target: 'logo',
				value: 'light',
				label: '亮色 LOGO',
				bg: LIGHT_LAYOUT_COLOR,
				text: 'tsa-logo-light-text',
			},
			{
				target: 'logo',
				value: 'dark',
				label: '暗色 LOGO',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-logo-dark-text',
			},
			{
				target: 'logo',
				value: 'primary',
				label: '主色 LOGO',
				bg: 'tsa-logo',
				text: 'tsa-logo-text',
			},
		];

		// 皮肤背景独立于主题模式与配色方案，默认不加载
		var DEFAULT_SKIN_OPACITY = 15;
		var SKIN_OPACITY_KEY = 'skin-opacity';
		var SKIN_LOGO_OPACITY_KEY = 'skin-logo-opacity';
		var SKIN_MENU_OPACITY_KEY = 'skin-menu-opacity';
		var SKIN_HEADER_OPACITY_KEY = 'skin-header-opacity';
		var SKIN_TABS_OPACITY_KEY = 'skin-tabs-opacity';
		var SKIN_HEADER_TAB_OPACITY_KEY = 'skin-header-tab-opacity';
		var SKIN_BODY_OPACITY_KEY = 'skin-body-opacity';
		var IFRAME_SKIN_OPACITY_KEY = 'skin-iframe-opacity';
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
			var number = Number(value);
			if (isNaN(number)) {
				return fallback;
			}
			return Math.min(100, Math.max(0, number));
		}

		function getSkinOpacity(skin, name, fallback) {
			if (!skin || skin.opacity === undefined || skin.opacity === null) {
				return fallback;
			}
			if (typeof skin.opacity !== 'object') {
				return normalizeOpacity(skin.opacity, fallback);
			}
			var value = skin.opacity[name];
			// 旧配置只有 header，标签透明度沿用顶栏值
			if ((value === undefined || value === null) && name === 'tabs') {
				value = skin.opacity.header;
			}
			// 旧配置未单独拆分 LOGO 时沿用左侧菜单值
			if ((value === undefined || value === null) && name === 'logo') {
				value = skin.opacity.side;
			}
			return value === undefined || value === null
				? fallback
				: normalizeOpacity(value, fallback);
		}

		function getSkins() {
			return (config && config.theme && config.theme.skins) || [];
		}

		function readOpacity(storageKey, fallback) {
			var stored = readTheme(storageKey);
			// 旧版本只有一个主框架透明度，迁移为各区初始值
			if ((stored === null || stored === '') && storageKey !== SKIN_OPACITY_KEY) {
				stored = readTheme(SKIN_OPACITY_KEY);
			}
			// 旧版本顶栏与标签共用一个键，拆分后两个滑块都沿用旧值
			if (
				(stored === null || stored === '') &&
				(storageKey === SKIN_HEADER_OPACITY_KEY || storageKey === SKIN_TABS_OPACITY_KEY)
			) {
				stored = readTheme(SKIN_HEADER_TAB_OPACITY_KEY);
			}
			// 旧版本 LOGO 跟随左侧菜单，拆分后首次读取沿用菜单值
			if ((stored === null || stored === '') && storageKey === SKIN_LOGO_OPACITY_KEY) {
				stored = readTheme(SKIN_MENU_OPACITY_KEY);
			}
			return normalizeOpacity(stored === null || stored === '' ? fallback : stored, fallback);
		}

		function applySkin(syncMode) {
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
			// 兼容旧版样式读取的合并变量，继续跟随顶栏
			style.setProperty('--skin-header-tab-alpha', String(1 - headerOpacity / 100));
			style.setProperty('--skin-body-alpha', String(1 - bodyOpacity / 100));
			// 兼容旧版直接读取 --skin-alpha 的 iframe 页面
			style.setProperty('--skin-alpha', String(1 - bodyOpacity / 100));
			style.setProperty('--iframe-skin-alpha', String(1 - iframeOpacity / 100));
			style.setProperty('--skin-mask-color', maskColor || getDefaultMaskColor());
			syncToIframe('accent', syncMode);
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

		function getStoredColor() {
			var stored = readTheme('theme-color-value');
			if (!stored) {
				return null;
			}
			try {
				return JSON.parse(stored);
			} catch (error) {
				return null;
			}
		}

		// 与菜单一致：主题数据源可声明 data/method 从独立 JSON 或后端接口加载，
		// 也兼容直接内联数组/对象的老配置。
		function isDataDescriptor(source) {
			return (
				source &&
				typeof source === 'object' &&
				!Array.isArray(source) &&
				(typeof source.data === 'string' || typeof source.url === 'string')
			);
		}

		function loadJsonData(source, fallback, isValid, isInline) {
			if (isInline(source) && !isDataDescriptor(source)) {
				return Promise.resolve(source);
			}
			var dataConfig = source && typeof source === 'object' ? source : {};
			var url = dataConfig.data || dataConfig.url;
			if (typeof url !== 'string' || !url) {
				return Promise.resolve(fallback());
			}
			var method = dataConfig.method || 'GET';
			function accept(data) {
				return isValid(data) && (!Array.isArray(data) || data.length) ? data : fallback();
			}
			var request = layui.request;
			if (request && typeof request.request === 'function') {
				return request.request({ url: url, method: method, timeout: 8000 }).then(function (
					response
				) {
					return accept(response && response.data);
				}, fallback);
			}
			return new Promise(function (resolve) {
				$.ajax({
					url: url,
					type: method,
					dataType: 'json',
					timeout: 8000,
				})
					.done(function (data) {
						resolve(accept(data));
					})
					.fail(function () {
						resolve(fallback());
					});
			});
		}

		function loadDataList(source, fallback) {
			return loadJsonData(source, fallback, Array.isArray, Array.isArray);
		}

		var colorFallbackPromise = null;

		function loadColorFallback() {
			if (!colorFallbackPromise) {
				colorFallbackPromise = loadJsonData(
					{ data: COLOR_FALLBACK_URL, method: 'GET' },
					function () {
						return { defaults: {}, colors: [] };
					},
					function (data) {
						return data && Array.isArray(data.colors);
					},
					function (data) {
						return data && typeof data === 'object';
					}
				).then(function (data) {
					var defaults = (data && data.defaults) || {};
					areaDefaults.side = defaults.side || areaDefaults.side;
					areaDefaults.header = defaults.header || areaDefaults.header;
					return data && Array.isArray(data.colors) ? data.colors : [];
				});
			}
			return colorFallbackPromise;
		}

		function loadColors(source) {
			return loadDataList(source, loadColorFallback);
		}

		function loadSkins(source) {
			return loadDataList(source, function () {
				return [];
			});
		}

		var LAYOUT_TARGETS = ['side', 'header', 'tabs', 'logo'];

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

		function fallbackLayouts(target) {
			return LAYOUT_FALLBACK.filter(function (item) {
				return !target || item.target === target;
			});
		}

		function getLayoutPresets() {
			var layouts = normalizeLayouts(config && config.theme && config.theme.layouts);
			return layouts.length ? layouts : LAYOUT_FALLBACK;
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

		// 未显式选择预设时：标签栏按明暗模式默认暗色/主色，其余区域默认主色
		function resolveLayoutValue(target, value) {
			if (value !== TSA_LAYOUT_VALUE) {
				return value;
			}
			if (target === 'tabs' && isDarkTsa()) {
				return 'dark';
			}
			return 'primary';
		}

		// 区域主色字段统一由顶层 primary 展开，这里按区域取值并兼容旧配置
		function getAreaSelected(target, current, fallback) {
			if (!current) {
				return fallback;
			}
			if (target === 'side') {
				return (
					current.sidePrimary ||
					current.sideSelected ||
					current.primary ||
					current.selected ||
					fallback
				);
			}
			if (target === 'header') {
				return (
					current.headerPrimary ||
					current.headerSelected ||
					current.primary ||
					current.selected ||
					fallback
				);
			}
			if (target === 'logo') {
				return (
					current.logoPrimary ||
					current.logoSelected ||
					current.primary ||
					current.selected ||
					fallback
				);
			}
			if (target === 'tabs') {
				return (
					current.tabPrimary ||
					current.tabSelected ||
					current.primary ||
					current.selected ||
					fallback
				);
			}
			return current.primary || current.selected || fallback;
		}

		// 主色预设取各区域自己的 bg，global 主色只作旧配置回退
		function getTsaSurfaceColor(target, current, fallback) {
			if (target === 'side') {
				return current.side || getAreaSelected('side', current, fallback);
			}
			if (target === 'header') {
				return current.header || getAreaSelected('header', current, fallback);
			}
			if (target === 'logo') {
				return current.logoBg || current.logo || getAreaSelected('logo', current, fallback);
			}
			if (target === 'tabs') {
				return current.tab || getAreaSelected('tabs', current, fallback);
			}
			return fallback;
		}

		function flattenLayouts(data) {
			var normalized = normalizeLayouts(data);
			return normalized.length ? normalized : fallbackLayouts();
		}

		function loadLayouts(source) {
			if (isLayoutData(source)) {
				return Promise.resolve(flattenLayouts(source));
			}
			if (source && source.data) {
				return loadJsonData(
					source,
					function () {
						return fallbackLayouts();
					},
					isLayoutData,
					isLayoutData
				).then(flattenLayouts);
			}
			return Promise.all([
				loadDataList(source && source.side, function () {
					return fallbackLayouts('side');
				}),
				loadDataList(source && source.header, function () {
					return fallbackLayouts('header');
				}),
				loadDataList(source && source.tabs, function () {
					return fallbackLayouts('tabs');
				}),
			]).then(function (results) {
				return normalizeLayouts(results[0].concat(results[1], results[2]));
			});
		}

		// 主题数据统一从 theme.colors / theme.layouts / theme.skins 读取，默认区域色取兜底配置的 defaults，
		// 旧配置中的顶层 colors 仍作为兼容入口。
		var THEME_SOURCE_KEYS = ['colors', 'layouts', 'skins', 'defaults'];

		function resolveThemeSource(option, key) {
			var theme = option && option.theme;
			if (theme && theme[key]) {
				return theme[key];
			}
			if (key === 'colors' && option && option.colors) {
				return option.colors;
			}
			return null;
		}

		var THEME_LOADERS = {
			colors: loadColors,
			layouts: loadLayouts,
			skins: loadSkins,
			defaults: loadColorFallback,
		};

		function loadThemeData(option) {
			return Promise.all(
				THEME_SOURCE_KEYS.map(function (key) {
					return THEME_LOADERS[key](resolveThemeSource(option, key));
				})
			).then(function (results) {
				return {
					colors: results[0],
					layouts: results[1],
					skins: results[2],
					defaults: results[3],
				};
			});
		}

		function getCurrentTsa() {
			return buildEffectiveTsa(resolveColor(config));
		}

		function collectIframeVars(names) {
			var style = getThemeStyle();
			var computed = window.getComputedStyle(document.documentElement);
			var vars = {};
			$.each(names || IFRAME_ACCENT_VARS, function (i, name) {
				// iframe 的 --skin-alpha 取父页面独立的 iframe 透明度，主框架透明度不外传
				var source = name === '--skin-alpha' ? '--iframe-skin-alpha' : name;
				var value = style.getPropertyValue(source).trim();
				if (!value) {
					value = computed.getPropertyValue(source).trim();
				}
				if (name === '--skin-alpha' && !value) {
					value = style.getPropertyValue('--skin-alpha').trim();
				}
				if (value) {
					vars[name] = value;
				}
			});
			return vars;
		}

		// 只向当前可见的 iframe 推送，拖拽滑块时避免遍历所有标签页
		function getVisibleIframes() {
			var frames = [];
			$.each(document.querySelectorAll('iframe'), function (i, frame) {
				if (frame.offsetParent !== null) {
					frames.push(frame);
				}
			});
			return frames;
		}

		// full: 同步明暗意图与强调色；accent: 仅强调色；reset: 兼容旧缓存清理
		// 配色方案的底色/文字不下发，iframe 由 light.css/dark.css 统一控制
		// syncMode=visible 时不写缓存且只推可见 iframe，供滑块拖拽这类高频更新使用
		function syncToIframe(scope, syncMode) {
			var origin = window.location.origin;
			if (!origin || origin === 'null') {
				origin = '*';
			}
			var visibleOnly = syncMode === 'visible';
			var payload;
			if (scope === 'reset') {
				removeTheme('theme-iframe-vars');
				payload = { type: 'mytsa-theme', reset: true, names: IFRAME_VARS };
			} else {
				var vars = collectIframeVars(IFRAME_ACCENT_VARS);
				payload = { type: 'mytsa-theme', vars: vars };
				if (scope === 'full') {
					payload.mode = isDarkTsa() ? 'dark' : 'light';
					writeTheme('theme-iframe-vars', JSON.stringify(payload));
				} else if (!visibleOnly) {
					var stored = readTheme('theme-iframe-vars');
					if (stored) {
						try {
							var previous = JSON.parse(stored);
							$.each(vars, function (name, value) {
								previous.vars[name] = value;
							});
							writeTheme('theme-iframe-vars', JSON.stringify(previous));
						} catch (error) {
							// 缓存损坏时保留已推送的强调色
						}
					}
				}
			}
			var frames = visibleOnly ? getVisibleIframes() : document.querySelectorAll('iframe');
			try {
				$.each(frames, function (i, frame) {
					if (frame.contentWindow) {
						frame.contentWindow.postMessage(payload, origin);
					}
				});
			} catch (error) {
				// 跨域 iframe 不可推送，子页仍可在加载时读取同源存储
			}
		}

		// 主题色同步到 theme-color，移动端状态栏颜色跟随当前方案
		function syncThemeColor(color) {
			var meta = document.querySelector('meta[name="theme-color"]');
			if (meta && color) {
				meta.setAttribute('content', color);
			}
		}

		// 后台外壳始终按浅色模式渲染，暗黑状态只由 iframe 自己承载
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

		function applyAreaSelectedVars(style, current, fallback) {
			$.each(AREA_SELECTED_VARS, function (i, item) {
				var value = getAreaSelected(item[0], current, fallback);
				if (value) {
					style.setProperty(item[1], value);
				}
			});
		}

		// 主题色阶写入 CSS 变量：主色、辅助色、深色，以及任意扩展色阶
		function applyColor(color) {
			if (!color) {
				return;
			}
			var style = getThemeStyle();
			var colorPrimary = color.primary || color.selected;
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
			var paletteBg = color.paletteBg || colorPrimary || color.selected;
			var paletteText = color.paletteText;
			if (paletteBg) {
				style.setProperty('--palette-bg', paletteBg);
			}
			if (paletteText) {
				style.setProperty('--palette-fg', paletteText);
			}
			applyAreaSelectedVars(style, color, colorPrimary);
			if (color.tab) {
				style.setProperty('--global-tab-color', color.tab);
			}
			if (color.header) {
				style.setProperty('--global-header-color', color.header);
			}
			if (color.accent) {
				style.setProperty('--global-accent-color', color.accent);
			}
			// 具名十色优先写入 --global-color-1~10，旧配置仍按 shades 顺序回退
			var shadeVars =
				color.shadeVars && color.shadeVars.length ? color.shadeVars : color.shades || [];
			$.each(shadeVars, function (i, value) {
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
			var side = tsa.side || areaDefaults.side;
			var header = tsa.header || areaDefaults.header;
			// 标签栏底色与文字色均取当前配色方案的 tabs 配置
			var darkTab = isDarkTsa();
			var tab = tsa.tab || (darkTab ? DARK_LAYOUT_COLOR : LIGHT_LAYOUT_COLOR);
			var logo = tsa.logoBg || tsa.logo || side;
			var darkContent = !isLightColor(tab);
			var darkSide = !isLightColor(side);
			var style = getThemeStyle();
			var shades = tsa.shadeVars && tsa.shadeVars.length ? tsa.shadeVars : tsa.shades || [];
			var sideText = tsa.sideText || '';
			var menuText = tsa.menuText || sideText;
			var hrefText = tsa.hrefText || sideText;
			var logoText = tsa.logoText || '';
			var headerText = tsa.headerText || '';
			var headerHrefText = tsa.headerHrefText || headerText;
			var selected =
				tsa.primary ||
				tsa.selected ||
				style.getPropertyValue('--global-selected-color').trim();
			// selected 是品牌表面色（各区域主色）；指示色由 indicator 角色单独承载
			var indicator =
				tsa.indicator || selected || style.getPropertyValue('--tsa-indicator').trim();
			applyAreaSelectedVars(style, tsa, selected);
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
			style.setProperty('--tsa-logo-source', tsa.logoBg || tsa.logo || logo);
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

		function getLayoutColor(target, value, field) {
			// 取当前配色方案，用于布局预设取色
			var current = getCurrentTsa() || {};
			var base = getStoredColor() || {};
			var computed = getComputedStyle(document.documentElement);
			var primary =
				current.primary ||
				current.selected ||
				base.primary ||
				base.selected ||
				computed.getPropertyValue('--global-selected-color').trim() ||
				areaDefaults.header;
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
			if (colorKey === 'switch') {
				return getConfiguredSwitch(current, color);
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
			var computed = getComputedStyle(document.documentElement);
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
					? current.logoBg || current.logo || side
					: getLayoutColor('logo', logoValue) || current.logoBg || current.logo || side;
			var logoPreset = getLayoutPreset('logo', logoValue);
			var tabsValue = readTheme(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var tab = getLayoutColor('tabs', tabsValue);
			var tabPreset = getLayoutPreset('tabs', tabsValue);
			var primary =
				current.primary ||
				current.selected ||
				computed.getPropertyValue('--global-selected-color').trim();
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
			applyAreaSelectedVars(style, current, primary);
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
			// 预设色块专用：始终显示配色方案配置的区域色，不随当前布局预设变化
			style.setProperty('--tsa-side-source', current.side || side);
			style.setProperty('--tsa-side-source-text', current.sideText || sideText);
			style.setProperty('--tsa-header-source', current.header || header);
			style.setProperty('--tsa-header-source-text', current.headerText || headerText);
			style.setProperty('--tsa-tab-source', current.tab || tab);
			style.setProperty('--tsa-tab-source-text', current.tabText || tabText);
			style.setProperty('--tsa-logo-source', current.logoBg || current.logo || logo);
			style.setProperty('--tsa-logo-source-text', current.logoText || logoText);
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
			syncThemeColor(side);
		}

		function buildLayoutSection(title, items) {
			return (
				'<div class="mytsaone-color layout-content">\n' +
				'<div class="color-title">' +
				title +
				'</div>\n' +
				'<div class="tsa-content palette-content layout-preset-content">\n' +
				'<ul class="layout-preset-list">' +
				items +
				'</ul>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		function buildLayoutHtml() {
			var side = readTheme(LAYOUT_SIDE_KEY) || TSA_LAYOUT_VALUE;
			var header = readTheme(LAYOUT_HEADER_KEY) || TSA_LAYOUT_VALUE;
			var tabs = readTheme(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var logo = readTheme(LAYOUT_LOGO_KEY) || TSA_LAYOUT_VALUE;
			var values = { side: side, header: header, tabs: tabs, logo: logo };
			var items = getLayoutPresets();
			var list = '';
			$.each(items, function (i, item) {
				var active =
					String(item.value) ===
					String(resolveLayoutValue(item.target, values[item.target]));
				var className = 'layout-preset-' + item.value + (active ? ' layui-this' : '');
				list +=
					'<li class="' +
					className +
					'" data-layout-target="' +
					item.target +
					'" data-layout-value="' +
					item.value +
					'">' +
					'<span class="layout-swatch">' +
					item.label +
					'</span>' +
					'</li>';
			});
			return buildLayoutSection('界面布局', list);
		}

		function syncLayoutPresets() {
			var side = readTheme(LAYOUT_SIDE_KEY) || TSA_LAYOUT_VALUE;
			var header = readTheme(LAYOUT_HEADER_KEY) || TSA_LAYOUT_VALUE;
			var tabs = readTheme(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var logo = readTheme(LAYOUT_LOGO_KEY) || TSA_LAYOUT_VALUE;
			if (side === TSA_LAYOUT_VALUE) {
				side = 'primary';
			}
			if (header === TSA_LAYOUT_VALUE) {
				header = 'primary';
			}
			if (tabs === TSA_LAYOUT_VALUE) {
				tabs = isDarkTsa() ? 'dark' : 'primary';
			}
			if (logo === TSA_LAYOUT_VALUE) {
				logo = 'primary';
			}
			$('.layout-preset-list li').each(function () {
				var target = $(this).attr('data-layout-target');
				var currentValue =
					target === 'side'
						? side
						: target === 'header'
							? header
							: target === 'logo'
								? logo
								: tabs;
				$(this).toggleClass(
					'layui-this',
					currentValue === $(this).attr('data-layout-value')
				);
			});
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
			 * @param {*} options 可选参数：styleTarget='stylesheet' 时写入独立 style 标签
			 */
			render: function (option, options) {
				config = option;
				styleTarget =
					options && options.styleTarget === 'stylesheet' ? 'stylesheet' : 'inline';
				if (styleTarget === 'stylesheet') {
					themeStyleRules = {};
					themeStyleElement = document.getElementById(STYLE_ELEMENT_ID);
					renderThemeStyle();
				}

				// 按站点隔离主题存储，避免同源多站点共用 localStorage 造成串站
				var site = (option && option.site) || {};
				themePrefix = site.scope ? 'mytsa:' + site.scope + ':' : '';

				return loadThemeData(option).then(function (data) {
					config.colors = data.colors;
					config.theme = config.theme || {};
					config.theme.skins = data.skins;
					config.theme.layouts = normalizeLayouts(data.layouts);
					// 应用配色方案；暗黑模式同时影响 iframe 与未显式选择的标签栏预设
					applyActiveTheme();
					applyLayoutPreset();
					applySkin();
					syncThemeModeSwitch(isDarkTsa());
					return config;
				});
			},

			/**
			 * 切换主题色
			 */
			changeTheme: function () {
				applyActiveTheme();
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
					syncLayoutPresets();

					function closePanel() {
						var $layero = $('#layui-layer' + index);
						$layero.animate(
							{
								left: $layero.offset().left + $layero.width(),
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
			syncLayoutPresets();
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
				removeTheme(SKIN_OPACITY_KEY);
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

		// 拖拽期间按帧合并更新：只写当前值并同步可见 iframe，松手后再全量同步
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
				applySkin('visible');
			});
		}

		function flushOpacityApply(key, value) {
			if (opacityFrame !== null) {
				cancelFrame(opacityFrame);
				opacityFrame = null;
			}
			pendingOpacity = null;
			writeTheme(key, String(value));
			applySkin('all');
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
			// 选择配色方案时侧栏、顶栏、标签栏与 LOGO 回到默认跟随，不保留单独的布局预设
			removeTheme(LAYOUT_SIDE_KEY);
			removeTheme(LAYOUT_HEADER_KEY);
			removeTheme(LAYOUT_TABS_KEY);
			removeTheme(LAYOUT_LOGO_KEY);
			resetSkinBackground();
			writeTheme('theme-color', color.id);
			writeTheme('theme-color-color', color.primary || color.selected);
			writeTheme('theme-color-second', color.tab || '');
			writeTheme('theme-color-value', JSON.stringify(color));
			// 后台外壳使用所选配色，暗黑模式同步给 iframe 与标签栏
			var tsa = buildEffectiveTsa(color);
			applyRootMode();
			applyColor(tsa);
			applyTsa(tsa);
			syncToIframe('full');
			applyLayoutPreset();
			renderMaskPicker();
			syncLayoutPresets();
		}

		body.on('click', '[data-select-color]', function () {
			var color = getItemById(getColorList(), $(this).attr('data-select-color'));
			if (color) {
				applyPresetColor(color, $(this));
			}
		});

		body.on('click', '[data-layout-target]', function () {
			var target = $(this).attr('data-layout-target');
			var value = $(this).attr('data-layout-value');
			if (
				target !== 'side' &&
				target !== 'header' &&
				target !== 'tabs' &&
				target !== 'logo'
			) {
				return;
			}
			var storageKey =
				target === 'side'
					? LAYOUT_SIDE_KEY
					: target === 'header'
						? LAYOUT_HEADER_KEY
						: target === 'logo'
							? LAYOUT_LOGO_KEY
							: LAYOUT_TABS_KEY;
			writeTheme(storageKey, value);
			$(this)
				.closest('.layout-preset-list')
				.find('li[data-layout-target="' + target + '"]')
				.removeClass('layui-this');
			$(this).addClass('layui-this');
			applyLayoutPreset();
			renderMaskPicker();
		});

		// 主题重置：清除全部主题偏好，刷新后回到配置中的默认模式、配色与皮肤
		body.on('click', '.reset-theme', function () {
			$.each(
				[
					'theme-mode',
					'theme-color',
					'theme-color-color',
					'theme-color-second',
					'theme-color-value',
					'theme-palette-areas',
					'theme-layout-side',
					'theme-layout-header',
					'theme-layout-tabs',
					'theme-layout-logo',
					'theme-iframe-vars',
					'skin-background',
					'skin-opacity',
					'skin-logo-opacity',
					'skin-menu-opacity',
					'skin-header-opacity',
					'skin-tabs-opacity',
					'skin-header-tab-opacity',
					'skin-body-opacity',
					'skin-iframe-opacity',
					'skin-mask-color',
					'theme-menu',
					'theme-header',
					'auto-head',
					'banner',
					'footer',
				],
				function (i, key) {
					removeTheme(key);
				}
			);
			window.location.reload();
		});

		exports(MOD_NAME, theme);
	}
);
