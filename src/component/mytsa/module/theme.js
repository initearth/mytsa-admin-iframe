layui.define(
	['jquery', 'form', 'layer', 'colorpicker', 'storage', 'themeColor'],
	function (exports) {
		'use strict';

		var MOD_NAME = 'theme';

		var $ = layui.jquery,
			form = layui.form,
			layer = layui.layer,
			colorpicker = layui.colorpicker,
			storage = layui.storage,
			themeColor = layui.themeColor;

		var config = null;

		// 主题存储按站点隔离：scope 为空时沿用全局 key，避免破坏旧行为
		var store = storage.local();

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

		// 配色纯函数由 themeColor 模块提供，这里保留同名引用减少调用处改动
		var isLightColor = themeColor.isLightColor,
			getReadableTextColor = themeColor.getReadableTextColor,
			getThemeTextColor = themeColor.getThemeTextColor,
			withAlpha = themeColor.withAlpha,
			getContrastText = themeColor.getContrastText,
			isDarkHeaderText = themeColor.isDarkHeaderText,
			resolveTextTone = themeColor.resolveTextTone,
			resolveTonePair = themeColor.resolveTonePair,
			resolveIndicatorTone = themeColor.resolveIndicatorTone,
			resolveSwitchTone = themeColor.resolveSwitchTone;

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
			var legacyLogo = typeof color.logo === 'string' ? color.logo : side.logo;
			// 主色取顶层 primary，兼容旧版 global.primary / global.selected；四区只提供 bg/text。
			var primary = color.primary || global.primary || global.selected;
			return Object.assign({}, color, {
				side: side.bg,
				sideText: side.text || color.sideText || '',
				menuText: side.menuText || color.menuText || side.text || '',
				hrefText: side.hrefText || color.hrefText || side.text || '',
				// 亮/暗侧栏文字色独立于当前方案，供亮色/暗色侧栏预设取色
				sideLightText: sideLight.text || '',
				sideLightMenuText: sideLight.menuText || sideLight.text || '',
				sideLightHrefText: sideLight.hrefText || sideLight.text || '',
				sideDarkText: sideDark.text || '',
				sideDarkMenuText: sideDark.menuText || sideDark.text || '',
				sideDarkHrefText: sideDark.hrefText || sideDark.text || '',
				// 亮/暗顶栏文字色独立于当前方案，供亮色/暗色顶栏预设取色
				headerLightText: headerLight.text || '',
				headerLightHrefText: headerLight.hrefText || headerLight.text || '',
				headerDarkText: headerDark.text || '',
				headerDarkHrefText: headerDark.hrefText || headerDark.text || '',
				// 亮/暗 LOGO 文字色独立于当前方案，供亮色/暗色 LOGO 预设取色
				logoLightText: logoLight.text || '',
				logoDarkText: logoDark.text || '',
				// 亮/暗标签栏文字色独立于当前方案，供亮色/暗色标签栏预设取色
				tabLightText: tabsLight.text || '',
				tabLightChecked: tabsLight.checked || tabsLight.text || '',
				tabDarkText: tabsDark.text || '',
				tabDarkChecked: tabsDark.checked || tabsDark.text || '',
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
				// 指示色角色：与品牌表面色分离，白色方案用它自己的对比色兜底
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
				headerSwitchFg: headerSwitch.fg || '',
				headerSwitchBorder: headerSwitch.border || '',
				headerSwitchThumb: headerSwitch.thumb || '',
				headerSwitchOnBg: headerSwitch.onBg || '',
				tab: tabs.bg,
				tabText: tabs.text || color.tabText || '',
				// 选中标签文字色独立配置，缺省沿用 tabs.text
				tabChecked: tabs.checked || tabs.text || color.tabChecked || '',
				body: body.bg,
				shades: global.shades,
				color: global.color || primary,
				maskColor: global.maskColor,
				cardBg: body.cardBg,
				defaultLayout: global.defaultLayout,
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
				sideLightText: color.sideLightText || '',
				sideLightMenuText: color.sideLightMenuText || '',
				sideLightHrefText: color.sideLightHrefText || '',
				sideDarkText: color.sideDarkText || '',
				sideDarkMenuText: color.sideDarkMenuText || '',
				sideDarkHrefText: color.sideDarkHrefText || '',
				headerLightText: color.headerLightText || '',
				headerLightHrefText: color.headerLightHrefText || color.headerLightText || '',
				headerDarkText: color.headerDarkText || '',
				headerDarkHrefText: color.headerDarkHrefText || color.headerDarkText || '',
				logoLightText: color.logoLightText || '',
				logoDarkText: color.logoDarkText || '',
				tabLightText: color.tabLightText || '',
				tabLightChecked: color.tabLightChecked || color.tabLightText || '',
				tabDarkText: color.tabDarkText || '',
				tabDarkChecked: color.tabDarkChecked || color.tabDarkText || '',
				sidePrimary:
					color.sidePrimary || color.sideSelected || color.primary || color.selected,
				header: header,
				headerText: color.headerText || '',
				headerHrefText: color.headerHrefText || color.headerText || '',
				headerSwitchFg: color.headerSwitchFg || '',
				headerSwitchBorder: color.headerSwitchBorder || '',
				headerSwitchThumb: color.headerSwitchThumb || '',
				headerSwitchOnBg: color.headerSwitchOnBg || '',
				headerPrimary:
					color.headerPrimary || color.headerSelected || color.primary || color.selected,
				tab: color.tab || header,
				tabText: color.tabText || '',
				tabChecked: color.tabChecked || color.tabText || '',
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
			return getItemById(modes, store.get('theme-mode')) || fallback;
		}

		function resolveColor(option) {
			var fallback = getColorById(option.theme.defaultColor);
			var byId = getItemById(getColorList(), store.get('theme-color'));
			return byId || getStoredColor() || fallback;
		}

		function getCurrentMode() {
			var id =
				store.get('theme-mode') || (config && config.theme && config.theme.defaultMode);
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
				sideLightText: c.sideLightText,
				sideLightMenuText: c.sideLightMenuText,
				sideLightHrefText: c.sideLightHrefText,
				sideDarkText: c.sideDarkText,
				sideDarkMenuText: c.sideDarkMenuText,
				sideDarkHrefText: c.sideDarkHrefText,
				headerLightText: c.headerLightText,
				headerLightHrefText: c.headerLightHrefText,
				headerDarkText: c.headerDarkText,
				headerDarkHrefText: c.headerDarkHrefText,
				logoLightText: c.logoLightText,
				logoDarkText: c.logoDarkText,
				tabLightText: c.tabLightText,
				tabLightChecked: c.tabLightChecked,
				tabDarkText: c.tabDarkText,
				tabDarkChecked: c.tabDarkChecked,
				sidePrimary: c.sidePrimary,
				sideSelected: c.sidePrimary,
				header: c.header,
				headerText: c.headerText,
				headerHrefText: c.headerHrefText,
				headerSwitchFg: c.headerSwitchFg,
				headerSwitchBorder: c.headerSwitchBorder,
				headerSwitchThumb: c.headerSwitchThumb,
				headerSwitchOnBg: c.headerSwitchOnBg,
				headerPrimary: c.headerPrimary,
				headerSelected: c.headerPrimary,
				tab: c.tab,
				tabText: c.tabText,
				tabChecked: c.tabChecked,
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
			store.setMany({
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
			},
			{
				target: 'side',
				value: 'dark',
				label: '暗色侧栏',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-side-dark-text',
				menuText: 'tsa-side-dark-menu-text',
				hrefText: 'tsa-side-dark-href-text',
			},
			{
				target: 'side',
				value: 'primary',
				label: '主色侧栏',
				bg: 'tsa-side',
				text: 'tsa-side-text',
				menuText: 'tsa-side-menu-text',
				hrefText: 'tsa-side-href-text',
			},
			{
				target: 'header',
				value: 'light',
				label: '亮色顶栏',
				bg: LIGHT_LAYOUT_COLOR,
				text: 'tsa-header-light-text',
				hrefText: 'tsa-header-light-href-text',
			},
			{
				target: 'header',
				value: 'dark',
				label: '暗色顶栏',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-header-dark-text',
				hrefText: 'tsa-header-dark-href-text',
			},
			{
				target: 'header',
				value: 'primary',
				label: '主色顶栏',
				bg: 'tsa-header',
				text: 'tsa-header-text',
				hrefText: 'tsa-header-href-text',
			},
			{
				target: 'tabs',
				value: 'light',
				label: '亮色标签栏',
				bg: LIGHT_LAYOUT_COLOR,
				text: 'tsa-tabs-light-text',
				checked: 'tsa-tabs-light-checked',
			},
			{
				target: 'tabs',
				value: 'dark',
				label: '暗色标签栏',
				bg: DARK_LAYOUT_COLOR,
				text: 'tsa-tabs-dark-text',
				checked: 'tsa-tabs-dark-checked',
			},
			{
				target: 'tabs',
				value: 'primary',
				label: '主色标签栏',
				bg: 'tsa-tabs',
				text: 'tsa-tabs-text',
				checked: 'tsa-tabs-checked',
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
			var stored = store.get(storageKey);
			// 旧版本只有一个主框架透明度，迁移为各区初始值
			if ((stored === null || stored === '') && storageKey !== SKIN_OPACITY_KEY) {
				stored = store.get(SKIN_OPACITY_KEY);
			}
			// 旧版本顶栏与标签共用一个键，拆分后两个滑块都沿用旧值
			if (
				(stored === null || stored === '') &&
				(storageKey === SKIN_HEADER_OPACITY_KEY || storageKey === SKIN_TABS_OPACITY_KEY)
			) {
				stored = store.get(SKIN_HEADER_TAB_OPACITY_KEY);
			}
			// 旧版本 LOGO 跟随左侧菜单，拆分后首次读取沿用菜单值
			if ((stored === null || stored === '') && storageKey === SKIN_LOGO_OPACITY_KEY) {
				stored = store.get(SKIN_MENU_OPACITY_KEY);
			}
			return normalizeOpacity(stored === null || stored === '' ? fallback : stored, fallback);
		}

		function applySkin(syncMode) {
			var skinId = store.get('skin-background');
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
			var maskColor = store.get('skin-mask-color');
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

		// 顶栏文字色以 colors.json 配置为准，仅缺少配置时按色阶派生
		function getHeaderTextColor(tsa, header, color) {
			var value = (color && color.headerText) || (tsa && tsa.headerText);
			if (value) {
				return value;
			}
			var shades = (color && color.shades) || (tsa && tsa.shades) || [];
			return getThemeTextColor(header, shades) || getReadableTextColor(header);
		}

		function getStoredColor() {
			var stored = store.get('theme-color-value');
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
				store.remove('theme-iframe-vars');
				payload = { type: 'mytsa-theme', reset: true, names: IFRAME_VARS };
			} else {
				var vars = collectIframeVars(IFRAME_ACCENT_VARS);
				payload = { type: 'mytsa-theme', vars: vars };
				if (scope === 'full') {
					payload.mode = isDarkTsa() ? 'dark' : 'light';
					store.set('theme-iframe-vars', JSON.stringify(payload));
				} else if (!visibleOnly) {
					var stored = store.get('theme-iframe-vars');
					if (stored) {
						try {
							var previous = JSON.parse(stored);
							$.each(vars, function (name, value) {
								previous.vars[name] = value;
							});
							store.set('theme-iframe-vars', JSON.stringify(previous));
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
				// 品牌表面上的文字色按表面对比度解析，保证登录页主按钮等高对比场景可读
				style.setProperty(
					'--tsa-selected-text',
					resolveTextTone(
						indicator,
						getContrastText(indicator, color.shades),
						getShadeValues(color),
						4.5
					)
				);
			}
			var paletteBg = color.paletteBg || colorPrimary || color.selected;
			var paletteText = color.paletteText || getContrastText(paletteBg, color.shades);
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

		// 侧栏/顶栏跟随方案主色或深色布局时始终用浅色文字，
		// 避免中亮主色（科技蓝、琥珀橙）按 WCAG 切成黑字；显式亮色布局仍保持白底深字
		function getSurfaceTextColor(surface, shades, forceLight) {
			return forceLight || !isLightColor(surface)
				? getContrastText(surface, shades, true)
				: getContrastText(surface, shades);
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
			var shades = tsa.shades || [];
			var sideText = tsa.sideText || getSurfaceTextColor(side, shades);
			var menuText = tsa.menuText || sideText;
			var hrefText = tsa.hrefText || sideText;
			var logoText = tsa.logoText || getSurfaceTextColor(logo, shades);
			var headerText = getHeaderTextColor(tsa, header, tsa);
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
			// 标签栏文字优先取配色方案 tabs.text，仅缺少时按标签底色派生
			var tabText =
				tsa.tabText ||
				(darkTab
					? shades[0] || getContrastText(tab, shades, true)
					: shades[3] || getContrastText(tab, shades));
			// 选中标签文字优先取 tabs.checked，缺省沿用普通标签文字
			var tabActiveText = tsa.tabChecked || tabText;
			// 文字与指示色按"承载它们的表面"解析：声明值不达标时先提高不透明度，
			// 再沿品牌色阶换色，保证主色表面上同样可读
			var ramp = tsa.shadeVars || [];
			sideText = resolveTextTone(side, sideText, ramp);
			menuText = resolveTextTone(side, menuText, ramp);
			hrefText = resolveTextTone(side, hrefText, ramp);
			logoText = resolveTextTone(logo, logoText, ramp);
			headerText = resolveTextTone(header, headerText, ramp);
			headerHrefText = resolveTextTone(header, headerHrefText, ramp);
			var tabTones = resolveTonePair(tab, tabText, tabActiveText, ramp);
			tabText = tabTones.text;
			tabActiveText = tabTones.checked;
			var sideIndicator = resolveIndicatorTone(side, indicator, ramp, sideText);
			var headerIndicator = resolveIndicatorTone(header, indicator, ramp, headerText);
			var tabIndicator = resolveIndicatorTone(tab, indicator, ramp, tabActiveText);
			style.setProperty('--tsa-side', side);
			style.setProperty('--tsa-header', header);
			style.setProperty('--tsa-tab', tab);
			style.setProperty('--tsa-logo', logo);
			style.setProperty('--tsa-logo-text', logoText);
			// 预设色块专用：始终显示配色方案配置的区域色，不随当前布局预设变化
			style.setProperty('--tsa-side-source', tsa.side || side);
			style.setProperty('--tsa-side-source-text', tsa.sideText || sideText);
			style.setProperty('--tsa-header-source', tsa.header || header);
			style.setProperty('--tsa-header-source-text', tsa.headerText || headerText);
			style.setProperty('--tsa-tab-source', tsa.tab || tab);
			style.setProperty('--tsa-tab-source-text', tsa.tabText || tabText);
			style.setProperty('--tsa-logo-source', tsa.logoBg || tsa.logo || logo);
			style.setProperty('--tsa-logo-source-text', tsa.logoText || logoText);
			style.setProperty('--tsa-side-text', sideText);
			style.setProperty('--tsa-side-menu-text', menuText);
			style.setProperty('--tsa-side-href-text', hrefText);
			style.setProperty('--tsa-header-text', headerText);
			style.setProperty('--tsa-header-href-text', headerHrefText);
			// 顶栏开关配色按承载它的顶栏表面解析：声明值在当前表面不达标时
			// 改用顶栏已解析出的文字色，并同步推导滑块、描边与开态轨道底色
			var switchTone = resolveSwitchTone(
				header,
				{
					fg: tsa.headerSwitchFg,
					border: tsa.headerSwitchBorder,
					thumb: tsa.headerSwitchThumb,
					onBg: tsa.headerSwitchOnBg,
				},
				headerText
			);
			style.setProperty('--tsa-header-switch-fg', switchTone.fg);
			style.setProperty('--tsa-header-switch-border', switchTone.border);
			style.setProperty('--tsa-header-switch-thumb', switchTone.thumb);
			style.setProperty('--tsa-header-switch-on-bg', switchTone.onBg);
			style.setProperty('--tsa-tab-text', tabText);
			style.setProperty('--tsa-tab-checked', tabActiveText);
			// 指示色按承载它的表面解析：浅色表面沿品牌色阶取深色档，
			// 深色表面取该表面的文字色，保证始终可见
			style.setProperty('--tsa-indicator-side', sideIndicator);
			style.setProperty('--tsa-indicator-header', headerIndicator);
			style.setProperty('--tsa-indicator-tabs', tabIndicator);
			var selectedText = getContrastText(indicator, shades);
			var selectedBg = shades[0] || tab;
			style.setProperty('--tsa-selected-text', selectedText);
			style.setProperty('--tsa-selected-bg', selectedBg);
			style.setProperty(
				'--tsa-selected-fg',
				resolveIndicatorTone(selectedBg, indicator, ramp, selectedText)
			);
			setTextVars(tabText, headerText, sideText);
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
			return store.get('skin-mask-color') || getDefaultMaskColor();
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
					store.set('skin-mask-color', value);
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
				store.get('theme-color') ||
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
			// 布局预设与内置预设统一使用 tsa-* token
			if (color === 'tsa-tabs') {
				return current.tab || LIGHT_LAYOUT_COLOR;
			}
			if (color === 'tsa-tabs-text') {
				return current.tabText || getReadableTextColor(current.tab || LIGHT_LAYOUT_COLOR);
			}
			if (color === 'tsa-tabs-checked') {
				return current.tabChecked || current.tabText || LIGHT_LAYOUT_COLOR;
			}
			if (color === 'tsa-tabs-light-text') {
				return current.tabLightText || getReadableTextColor(LIGHT_LAYOUT_COLOR);
			}
			if (color === 'tsa-tabs-light-checked') {
				return (
					current.tabLightChecked ||
					current.tabLightText ||
					getReadableTextColor(LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-tabs-dark-text') {
				return current.tabDarkText || getReadableTextColor(DARK_LAYOUT_COLOR);
			}
			if (color === 'tsa-tabs-dark-checked') {
				return (
					current.tabDarkChecked ||
					current.tabDarkText ||
					getReadableTextColor(DARK_LAYOUT_COLOR)
				);
			}
			if (color === 'primary' || color === 'tsa') {
				return getTsaSurfaceColor(target, current, primary);
			}
			if (color === 'tsa-side') {
				return current.side || LIGHT_LAYOUT_COLOR;
			}
			if (color === 'tsa-side-text') {
				return current.sideText || getReadableTextColor(current.side || LIGHT_LAYOUT_COLOR);
			}
			if (color === 'tsa-menu-text' || color === 'tsa-side-menu-text') {
				return current.menuText || current.sideText || LIGHT_LAYOUT_COLOR;
			}
			if (color === 'tsa-href-text' || color === 'tsa-side-href-text') {
				return current.hrefText || current.sideText || LIGHT_LAYOUT_COLOR;
			}
			// 亮色/暗色侧栏文字色：优先取 colors.json 的 side.light/dark，缺省按预设底色计算对比色
			if (color === 'tsa-side-light-text') {
				return current.sideLightText || getReadableTextColor(LIGHT_LAYOUT_COLOR);
			}
			if (color === 'tsa-side-light-menu-text') {
				return (
					current.sideLightMenuText ||
					current.sideLightText ||
					getReadableTextColor(LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-side-light-href-text') {
				return (
					current.sideLightHrefText ||
					current.sideLightText ||
					getReadableTextColor(LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-side-dark-text') {
				return current.sideDarkText || getReadableTextColor(DARK_LAYOUT_COLOR);
			}
			if (color === 'tsa-side-dark-menu-text') {
				return (
					current.sideDarkMenuText ||
					current.sideDarkText ||
					getReadableTextColor(DARK_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-side-dark-href-text') {
				return (
					current.sideDarkHrefText ||
					current.sideDarkText ||
					getReadableTextColor(DARK_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-header') {
				return current.header || LIGHT_LAYOUT_COLOR;
			}
			if (color === 'tsa-header-text') {
				return (
					current.headerText || getReadableTextColor(current.header || LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-header-href-text') {
				return (
					current.headerHrefText ||
					current.headerText ||
					getReadableTextColor(current.header || LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-header-light-text') {
				return current.headerLightText || getReadableTextColor(LIGHT_LAYOUT_COLOR);
			}
			if (color === 'tsa-header-light-href-text') {
				return (
					current.headerLightHrefText ||
					current.headerLightText ||
					getReadableTextColor(LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-header-dark-text') {
				return current.headerDarkText || getReadableTextColor(DARK_LAYOUT_COLOR);
			}
			if (color === 'tsa-header-dark-href-text') {
				return (
					current.headerDarkHrefText ||
					current.headerDarkText ||
					getReadableTextColor(DARK_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-logo') {
				return current.logoBg || current.logo || LIGHT_LAYOUT_COLOR;
			}
			if (color === 'tsa-logo-text') {
				return (
					current.logoText ||
					getReadableTextColor(current.logoBg || current.logo || LIGHT_LAYOUT_COLOR)
				);
			}
			if (color === 'tsa-logo-light-text') {
				return current.logoLightText || getReadableTextColor(LIGHT_LAYOUT_COLOR);
			}
			if (color === 'tsa-logo-dark-text') {
				return current.logoDarkText || getReadableTextColor(DARK_LAYOUT_COLOR);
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
			var shades = current.shades || [];
			var sideValue = store.get(LAYOUT_SIDE_KEY) || TSA_LAYOUT_VALUE;
			var forceLightSide = sideValue !== 'light';
			var side = getLayoutColor('side', sideValue);
			var sidePreset = getLayoutPreset('side', sideValue);
			var headerValue = store.get(LAYOUT_HEADER_KEY) || TSA_LAYOUT_VALUE;
			var header = getLayoutColor('header', headerValue);
			var headerPreset = getLayoutPreset('header', headerValue);
			// LOGO 背景有独立预设；未选择时沿用当前配色方案
			var logoValue = store.get(LAYOUT_LOGO_KEY) || TSA_LAYOUT_VALUE;
			var logo =
				logoValue === TSA_LAYOUT_VALUE
					? current.logoBg || current.logo || side
					: getLayoutColor('logo', logoValue) || current.logoBg || current.logo || side;
			var logoPreset = getLayoutPreset('logo', logoValue);
			var darkTab = isDarkTsa();
			var tabsValue = store.get(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var tab = getLayoutColor('tabs', tabsValue);
			var tabPreset = getLayoutPreset('tabs', tabsValue);
			var primary =
				current.primary ||
				current.selected ||
				computed.getPropertyValue('--global-selected-color').trim();
			// 指示色角色：选中/激活等指示性前景不再复用品牌表面色
			var indicator =
				current.indicator || primary || computed.getPropertyValue('--tsa-indicator').trim();
			var sideTextFromPreset =
				sidePreset && sidePreset.text ? getLayoutColor('side', sideValue, 'text') : '';
			var sideText =
				sideTextFromPreset ||
				current.sideText ||
				getSurfaceTextColor(side, shades, forceLightSide);
			var menuTextFromPreset =
				sidePreset && sidePreset.menuText
					? getLayoutColor('side', sideValue, 'menuText')
					: '';
			var menuText = menuTextFromPreset || current.menuText || sideText;
			var hrefTextFromPreset =
				sidePreset && sidePreset.hrefText
					? getLayoutColor('side', sideValue, 'hrefText')
					: '';
			var hrefText = hrefTextFromPreset || current.hrefText || sideText;
			var logoTextFromPreset =
				logoPreset && logoPreset.text ? getLayoutColor('logo', logoValue, 'text') : '';
			var logoText =
				logoTextFromPreset || current.logoText || getSurfaceTextColor(logo, shades);
			var headerTextFromPreset =
				headerPreset && headerPreset.text
					? getLayoutColor('header', headerValue, 'text')
					: '';
			var headerText = headerTextFromPreset || getHeaderTextColor(current, header, current);
			var headerHrefTextFromPreset =
				headerPreset && headerPreset.hrefText
					? getLayoutColor('header', headerValue, 'hrefText')
					: '';
			var headerHrefText = headerHrefTextFromPreset || current.headerHrefText || headerText;
			applyAreaSelectedVars(style, current, primary);
			// 标签栏文字优先取配色方案 tabs.text，仅缺少时按标签底色派生
			var tabTextFromPreset =
				tabPreset && tabPreset.text ? getLayoutColor('tabs', tabsValue, 'text') : '';
			var tabText =
				tabTextFromPreset ||
				current.tabText ||
				(darkTab
					? shades[0] || getContrastText(tab, shades, true)
					: shades[3] || getContrastText(tab, shades));
			// 选中标签文字优先取布局预设 checked，再取配色方案 tabs.checked，缺省沿用普通标签文字
			var tabCheckedFromPreset =
				tabPreset && tabPreset.checked ? getLayoutColor('tabs', tabsValue, 'checked') : '';
			var tabActiveText = tabCheckedFromPreset || current.tabChecked || tabText;
			// 暗色布局预设的文字取该区域 dark 组的文字色（表面文字色角色），
			// 不再被品牌表面色覆盖，否则深色底上会出现深色字。
			// 正文文字色按当前方案的内容底色取对比色，不随标签栏/顶栏预设变浅
			var contentText = getContrastText(current.tab || areaDefaults.header, shades);
			// 文字与指示色按"承载它们的表面"解析：声明值不达标时先提高不透明度，
			// 再沿品牌色阶换色，保证主色/亮色/暗色三种表面上都可见
			var ramp = current.shadeVars || [];
			sideText = resolveTextTone(side, sideText, ramp);
			menuText = resolveTextTone(side, menuText, ramp);
			hrefText = resolveTextTone(side, hrefText, ramp);
			logoText = resolveTextTone(logo, logoText, ramp);
			headerText = resolveTextTone(header, headerText, ramp);
			headerHrefText = resolveTextTone(header, headerHrefText, ramp);
			var tabTones = resolveTonePair(tab, tabText, tabActiveText, ramp);
			tabText = tabTones.text;
			tabActiveText = tabTones.checked;
			var sideIndicator = resolveIndicatorTone(side, indicator, ramp, sideText);
			var headerIndicator = resolveIndicatorTone(header, indicator, ramp, headerText);
			var tabIndicator = resolveIndicatorTone(tab, indicator, ramp, tabActiveText);
			style.setProperty('--tsa-side', side);
			style.setProperty('--tsa-logo', logo);
			style.setProperty('--tsa-logo-text', logoText);
			style.setProperty('--tsa-side-text', sideText);
			style.setProperty('--tsa-side-menu-text', menuText);
			style.setProperty('--tsa-side-href-text', hrefText);
			style.setProperty(
				'--tsa-side-border',
				isLightColor(side) ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)'
			);
			style.setProperty('--tsa-header', header);
			style.setProperty('--tsa-header-text', headerText);
			style.setProperty('--tsa-header-href-text', headerHrefText);
			// 顶栏开关配色按承载它的顶栏表面解析：声明值在当前表面不达标时
			// 改用顶栏已解析出的文字色，并同步推导滑块、描边与开态轨道底色
			var switchTone = resolveSwitchTone(
				header,
				{
					fg: current.headerSwitchFg,
					border: current.headerSwitchBorder,
					thumb: current.headerSwitchThumb,
					onBg: current.headerSwitchOnBg,
				},
				headerText
			);
			style.setProperty('--tsa-header-switch-fg', switchTone.fg);
			style.setProperty('--tsa-header-switch-border', switchTone.border);
			style.setProperty('--tsa-header-switch-thumb', switchTone.thumb);
			style.setProperty('--tsa-header-switch-on-bg', switchTone.onBg);
			// 暗色顶栏的前景色（含明暗开关）统一取该表面的文字色角色，
			// 不用品牌表面色，避免深色主色方案在深色顶栏上不可见
			if (headerValue === 'dark') {
				var darkHeaderText = headerText || getReadableTextColor(DARK_LAYOUT_COLOR);
				var darkSwitch = resolveSwitchTone(
					DARK_LAYOUT_COLOR,
					{ fg: '', border: '', thumb: '', onBg: '' },
					darkHeaderText
				);
				style.setProperty('--tsa-header-switch-fg', darkSwitch.fg);
				style.setProperty('--tsa-header-switch-border', darkSwitch.border);
				style.setProperty('--tsa-header-switch-thumb', darkSwitch.thumb);
				style.setProperty('--tsa-header-switch-on-bg', darkSwitch.onBg);
			}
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
			style.setProperty('--tsa-tab-text', tabText);
			style.setProperty('--tsa-tab-checked', tabActiveText);
			// 指示色按承载它的表面解析：浅色表面沿品牌色阶取深色档，
			// 深色表面取该表面的文字色，保证始终可见
			style.setProperty('--tsa-indicator-side', sideIndicator);
			style.setProperty('--tsa-indicator-header', headerIndicator);
			style.setProperty('--tsa-indicator-tabs', tabIndicator);
			style.setProperty(
				'--tsa-tab-border',
				isLightColor(tab) ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'
			);
			setTextVars(contentText, headerText, sideText);
			// 菜单/顶栏交互态按底色明暗分流：亮底用指示色浅底高亮，深底用白色叠加
			// 指示色取该表面已解析出的值，保证选中态在主色侧栏上同样可见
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
			var side = store.get(LAYOUT_SIDE_KEY) || TSA_LAYOUT_VALUE;
			var header = store.get(LAYOUT_HEADER_KEY) || TSA_LAYOUT_VALUE;
			var tabs = store.get(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var logo = store.get(LAYOUT_LOGO_KEY) || TSA_LAYOUT_VALUE;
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
			var side = store.get(LAYOUT_SIDE_KEY) || TSA_LAYOUT_VALUE;
			var header = store.get(LAYOUT_HEADER_KEY) || TSA_LAYOUT_VALUE;
			var tabs = store.get(LAYOUT_TABS_KEY) || TSA_LAYOUT_VALUE;
			var logo = store.get(LAYOUT_LOGO_KEY) || TSA_LAYOUT_VALUE;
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
			var current = store.get('skin-background') || '';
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
				store = storage.local(site.scope ? 'mytsa:' + site.scope + ':' : '');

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
			store.set('theme-mode', mode.id);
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
				store.set('skin-background', id);
			} else {
				store.remove('skin-background');
			}
			// 点击皮肤时套用配置中的默认方案（各区透明度 + 背景蒙层）
			if (skin) {
				$.each(SKIN_ALL_OPACITY_AREAS, function (i, area) {
					store.set(
						area.key,
						String(getSkinOpacity(skin, area.name, DEFAULT_SKIN_OPACITY))
					);
				});
				store.remove(SKIN_OPACITY_KEY);
				if (skin.mask) {
					store.set('skin-mask-color', skin.mask);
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
				store.set(pendingOpacity.key, String(pendingOpacity.value));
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
			store.set(key, String(value));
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
			store.remove('skin-background');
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
			store.remove(LAYOUT_SIDE_KEY);
			store.remove(LAYOUT_HEADER_KEY);
			store.remove(LAYOUT_TABS_KEY);
			store.remove(LAYOUT_LOGO_KEY);
			resetSkinBackground();
			store.set('theme-color', color.id);
			store.set('theme-color-color', color.primary || color.selected);
			store.set('theme-color-second', color.tab || '');
			store.set('theme-color-value', JSON.stringify(color));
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
			store.set(storageKey, value);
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
					store.remove(key);
				}
			);
			window.location.reload();
		});

		exports(MOD_NAME, theme);
	}
);
