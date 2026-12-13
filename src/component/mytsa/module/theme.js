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

		function getItemById(list, id) {
			var result = null;
			$.each(list || [], function (i, item) {
				if (String(item.id) === String(id)) {
					result = item;
				}
			});
			return result;
		}

		var DEFAULT_SIDE = '#23292E';
		var DEFAULT_HEADER = '#FAFAFA';
		// 配色纯函数由 themeColor 模块提供，这里保留同名引用减少调用处改动
		var parseRgb = themeColor.parseRgb,
			isLightColor = themeColor.isLightColor,
			contrastRatio = themeColor.contrastRatio,
			getReadableTextColor = themeColor.getReadableTextColor,
			getThemeTextColor = themeColor.getThemeTextColor,
			withAlpha = themeColor.withAlpha,
			getContrastText = themeColor.getContrastText,
			normalizeDarkText = themeColor.normalizeDarkText,
			isDarkHeaderText = themeColor.isDarkHeaderText;
		var DARK_SURFACE_FALLBACK = {
			side: '#23292e',
			header: '#141414',
			tab: '#1e1e1e',
			logo: '#23292e',
			body: '#1c1b22',
			selected: '#ffffff',
			headerText: '#EBEBEB',
			shades: ['#ffffff', '#d9d9d9', '#a6a6a6', '#737373', '#404040'],
		};
		var COLOR_FALLBACK = [
			{
				id: '0',
				label: '高级黑',
				side: '#FFFFFF',
				selected: '#24262F',
				logo: '#FFFFFF',
				header: '#FFFFFF',
				headerText: '#141414',
				tab: '#FFFFFF',
				body: '#F7F7F9',
				shades: ['#E8E9ED', '#8A8D99', '#24262F', '#171922', '#1A1A1A'],
			},
		];

		function getColorList() {
			return config && Array.isArray(config.colors) ? config.colors : [];
		}

		// 归一化一套配色方案（colors 每项即完整六位置配色）
		function normalizeColor(color) {
			var side = color.side || color.base || DEFAULT_SIDE;
			var header = color.header || color.selected || DEFAULT_HEADER;
			return {
				id: color.id,
				label: color.label,
				name: color.name,
				title: color.title,
				side: side,
				header: header,
				headerText: color.headerText || '',
				tab: color.tab || header,
				logo: color.logo || color.selected || side,
				body: color.body,
				selected: color.selected,
				shades: color.shades || [],
				color: color.color || color.selected,
				maskColor: color.maskColor,
				headerBg: color.headerBg,
				sidebarBg: color.sidebarBg,
				cardBg: color.cardBg,
				darkConfig: color.darkConfig,
				defaultLayout: color.defaultLayout,
			};
		}

		function getColorById(id) {
			var colors = getColorList();
			var color = getItemById(colors, id);
			if (color && config.theme.allowCustom !== false) {
				return color;
			}
			var fallback = getItemById(colors, config.theme.defaultColor);
			return fallback || colors[0] || COLOR_FALLBACK[0];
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
			if (option.theme.allowCustom === false) {
				return fallback;
			}
			return getItemById(modes, store.get('theme-mode')) || fallback;
		}

		function resolveColor(option) {
			var fallback = getColorById(option.theme.defaultColor) || COLOR_FALLBACK[0];
			if (option.theme.allowCustom === false) {
				return fallback;
			}
			var byId = getItemById(getColorList(), store.get('theme-color'));
			return byId || getStoredColor() || fallback;
		}

		function getCurrentMode() {
			var id =
				store.get('theme-mode') || (config && config.theme && config.theme.defaultMode);
			return getItemById(getModeList(), id) || getModeList()[0];
		}

		function getDarkPalette() {
			var dark = config && config.theme && config.theme.dark;
			return dark || DARK_SURFACE_FALLBACK;
		}

		// 由“主题模式 + 配色方案”合成内部方案：
		// light 使用所选配色方案；dark 优先使用方案内的 darkConfig，全局 theme.dark 兜底
		function buildEffectiveScheme(color, mode) {
			var c = normalizeColor(color);
			var dark = !!(mode && mode.mode === 'dark');
			if (dark) {
				var d = getDarkPalette();
				var dc = c.darkConfig || {};
				var darkSide = dc.sidebarBg || d.side || DARK_SURFACE_FALLBACK.side;
				return {
					id: mode ? mode.id : 'dark',
					label: mode ? mode.label : '深色模式',
					mode: 'dark',
					side: darkSide,
					header: dc.headerBg || d.header || DARK_SURFACE_FALLBACK.header,
					tab: dc.cardBg || d.tab || DARK_SURFACE_FALLBACK.tab,
					logo: darkSide,
					body: dc.cardBg || d.body || DARK_SURFACE_FALLBACK.body,
					selected:
						dc.color || c.selected || d.selected || DARK_SURFACE_FALLBACK.selected,
					headerText: c.headerText || d.headerText || DARK_SURFACE_FALLBACK.headerText,
					shades: c.shades && c.shades.length ? c.shades : d.shades,
				};
			}
			return {
				id: mode ? mode.id : 'light',
				label: mode ? mode.label : c.label,
				mode: 'light',
				side: c.side,
				header: c.header,
				headerText: c.headerText,
				tab: c.tab,
				logo: c.logo,
				body: c.body,
				selected: c.selected,
				shades: c.shades,
			};
		}

		// 应用当前“主题模式 + 配色方案”：dark 背景固定暗色，文字与强调色由配色方案驱动
		function applyActiveTheme() {
			var mode = resolveMode(config);
			var color = resolveColor(config);
			var scheme = buildEffectiveScheme(color, mode);
			applyRootMode(scheme.mode === 'dark');
			applyColor(scheme);
			applyScheme(scheme);
			syncToIframe('full');
			store.setMany({
				'theme-mode': mode.id,
				'theme-color': color.id,
				'theme-color-value': JSON.stringify(color),
				'theme-color-color': color.selected,
				'theme-color-second': color.tab || '',
			});
			return color;
		}

		// 旧版本曾把配色方案派生的底色/文字写入 iframe，现由 iframe 的 light/dark 样式自行决定。
		// 保留名单仅为清理历史缓存，不再下发；所有配色方案在此保持一致。
		var IFRAME_LEGACY_SURFACE_VARS = [
			'--scheme-body-bg',
			'--scheme-card-bg',
			'--scheme-text',
			'--scheme-border-muted',
		];
		var IFRAME_ACCENT_VARS = [
			'--skin-alpha',
			'--scheme-side-border',
			'--scheme-selected-text',
			'--global-selected-color',
			'--global-tab-color',
			'--global-header-color',
			'--global-color-1',
			'--global-color-2',
			'--global-color-3',
			'--global-color-4',
			'--global-color-5',
		];
		var IFRAME_VARS = IFRAME_LEGACY_SURFACE_VARS.concat(IFRAME_ACCENT_VARS);

		// 侧栏/顶栏布局预设：亮色、暗色、主色；无记录时跟随配色方案主色
		var LAYOUT_SIDE_KEY = 'theme-layout-side';
		var LAYOUT_HEADER_KEY = 'theme-layout-header';
		var SCHEME_LAYOUT_VALUE = 'scheme';
		var LIGHT_LAYOUT_COLOR = '#FFFFFF';
		var DARK_LAYOUT_COLOR = '#1F1F1F';

		// 皮肤背景独立于主题模式与配色方案，默认不加载
		var DEFAULT_SKIN_OPACITY = 15;
		var SKIN_OPACITY_KEY = 'skin-opacity';
		var SKIN_MENU_OPACITY_KEY = 'skin-menu-opacity';
		var SKIN_HEADER_TAB_OPACITY_KEY = 'skin-header-tab-opacity';
		var SKIN_BODY_OPACITY_KEY = 'skin-body-opacity';
		var IFRAME_SKIN_OPACITY_KEY = 'skin-iframe-opacity';
		var SKIN_AREA_OPACITIES = [
			{ key: SKIN_MENU_OPACITY_KEY, label: '左侧菜单' },
			{ key: SKIN_HEADER_TAB_OPACITY_KEY, label: '顶栏标签' },
			{ key: SKIN_BODY_OPACITY_KEY, label: '框架主题' },
		];

		function getSkins() {
			return (config && config.theme && config.theme.skins) || [];
		}

		function readOpacity(storageKey, fallback) {
			var stored = store.get(storageKey);
			// 旧版本只有一个主框架透明度，迁移为三区初始值
			if ((stored === null || stored === '') && storageKey !== SKIN_OPACITY_KEY) {
				stored = store.get(SKIN_OPACITY_KEY);
			}
			var value = stored === null || stored === '' ? fallback : Number(stored);
			if (isNaN(value)) {
				value = fallback;
			}
			return Math.min(100, Math.max(0, value));
		}

		function applySkin(syncMode) {
			var skinId = store.get('skin-background');
			var skin = skinId ? getItemById(getSkins(), skinId) : null;
			var fallbackOpacity = skin
				? skin.opacity === undefined || skin.opacity === null
					? DEFAULT_SKIN_OPACITY
					: Number(skin.opacity)
				: 0;
			var menuOpacity = readOpacity(SKIN_MENU_OPACITY_KEY, fallbackOpacity);
			var headerTabOpacity = readOpacity(SKIN_HEADER_TAB_OPACITY_KEY, fallbackOpacity);
			var bodyOpacity = readOpacity(SKIN_BODY_OPACITY_KEY, fallbackOpacity);
			var iframeOpacity = readOpacity(IFRAME_SKIN_OPACITY_KEY, fallbackOpacity);
			var style = document.documentElement.style;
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
			style.setProperty('--skin-menu-alpha', String(1 - menuOpacity / 100));
			style.setProperty('--skin-header-tab-alpha', String(1 - headerTabOpacity / 100));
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
			var style = document.documentElement.style;
			var darkHeader = isDarkHeaderText(headerText);
			style.setProperty('--scheme-text-strong', contentText);
			style.setProperty('--scheme-text', contentText);
			style.setProperty('--scheme-text-muted', withAlpha(headerText, 0.65));
			style.setProperty('--scheme-text-disabled', withAlpha(contentText, 0.3));
			style.setProperty('--scheme-dropdown-text', withAlpha(sideText, 0.8));
			style.setProperty(
				'--scheme-subtle-fill',
				darkHeader ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.1)'
			);
			style.setProperty(
				'--scheme-hover-fill',
				darkHeader ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.16)'
			);
		}

		// 顶栏文字优先使用对比度达标的配置色，否则按当前色阶派生
		function getHeaderTextColor(scheme, header, color) {
			var shades = (color && color.shades) || (scheme && scheme.shades) || [];
			var value = (color && color.headerText) || (scheme && scheme.headerText);
			var normalized = normalizeDarkText(value, header, shades);
			if (normalized && parseRgb(normalized) && contrastRatio(normalized, header) >= 4.5) {
				return normalized;
			}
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

		// 与菜单一致：colors 可声明 data/method 从独立 JSON 或后端接口加载
		function loadColors(option) {
			var source = option && option.colors;
			if (Array.isArray(source)) {
				return Promise.resolve(source);
			}
			var colorsConfig = source && typeof source === 'object' ? source : {};
			var url = colorsConfig.data || colorsConfig.url;
			var fallback = function () {
				return COLOR_FALLBACK.slice();
			};
			if (typeof url !== 'string' || !url) {
				return Promise.resolve(fallback());
			}
			var method = colorsConfig.method || 'GET';
			var request = layui.request;
			if (request && typeof request.request === 'function') {
				return request.request({ url: url, method: method, timeout: 8000 }).then(function (
					response
				) {
					var data = response && response.data;
					return Array.isArray(data) && data.length ? data : fallback();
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
						resolve(Array.isArray(data) && data.length ? data : fallback());
					})
					.fail(fallback);
			});
		}

		function getCurrentScheme() {
			return buildEffectiveScheme(resolveColor(config), getCurrentMode());
		}

		function collectIframeVars(names) {
			var style = document.documentElement.style;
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
					payload.mode = isDarkScheme() ? 'dark' : 'light';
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

		// 后台外壳的 dark 类：让 Layui 组件与原生控件进入同一套黑色语义
		function applyRootMode(dark) {
			var root = document.documentElement;
			root.classList.toggle('dark', !!dark);
			root.style.colorScheme = dark ? 'dark' : 'light';
			var schemeMeta = document.querySelector('meta[name="color-scheme"]');
			if (schemeMeta) {
				schemeMeta.setAttribute('content', dark ? 'dark' : 'light');
			}
		}

		// 主题色阶写入 CSS 变量：主色、辅助色、深色，以及任意扩展色阶
		function applyColor(color) {
			if (!color) {
				return;
			}
			var style = document.documentElement.style;
			if (color.selected) {
				style.setProperty('--global-selected-color', color.selected);
				style.setProperty(
					'--scheme-selected-text',
					getContrastText(color.selected, color.shades)
				);
			}
			if (color.tab) {
				style.setProperty('--global-tab-color', color.tab);
			}
			if (color.header) {
				style.setProperty('--global-header-color', color.header);
			}
			$.each(color.shades || [], function (i, value) {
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

		function applyScheme(scheme) {
			var side = scheme.side || DEFAULT_SIDE;
			var header = scheme.header || DEFAULT_HEADER;
			var tab = scheme.tab || header;
			var logo = scheme.logo || side;
			var darkContent = !isLightColor(tab);
			var darkSide = !isLightColor(side);
			var style = document.documentElement.style;
			var shades = scheme.shades || [];
			var sideText = getSurfaceTextColor(side, shades);
			var headerText = getHeaderTextColor(scheme, header, scheme);
			var tabText = getContrastText(tab, shades);
			var selected =
				scheme.selected || style.getPropertyValue('--global-selected-color').trim();
			style.setProperty('--scheme-side', side);
			style.setProperty('--scheme-header', header);
			style.setProperty('--scheme-tab', tab);
			style.setProperty('--scheme-logo', logo);
			style.setProperty('--scheme-side-text', sideText);
			style.setProperty('--scheme-header-text', headerText);
			style.setProperty('--scheme-tab-text', tabText);
			var selectedText = getContrastText(selected, shades);
			var selectedBg = shades[0] || tab;
			style.setProperty('--scheme-selected-text', selectedText);
			style.setProperty(
				'--scheme-selected-bg',
				scheme.mode === 'dark' ? selected : selectedBg
			);
			style.setProperty(
				'--scheme-selected-fg',
				scheme.mode === 'dark' ? selectedText : selected
			);
			setTextVars(tabText, headerText, sideText);
			style.setProperty(
				'--scheme-tab-border',
				isLightColor(tab) ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'
			);
			style.setProperty('--scheme-body-bg', scheme.body || (darkContent ? side : '#F7F7F7'));
			style.setProperty('--scheme-card-bg', darkContent ? tab : '#FAFAFA');
			style.setProperty(
				'--scheme-border-muted',
				darkContent ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'
			);
			style.setProperty(
				'--scheme-side-border',
				darkSide ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'
			);
			syncThemeColor(side);
			store.set('theme-mode', scheme.id);
		}

		function applyCustomTheme() {
			// dark 模式固定黑色，自定义配色只作用于 light 模式
			if (isDarkScheme()) {
				return;
			}
			var style = document.documentElement.style;
			var currentColor = getStoredColor() || getCurrentScheme() || {};
			var shades = currentColor.shades || [];
			var side = store.get('theme-custom-side');
			var selected = store.get('theme-custom-selected');
			var logo = store.get('theme-custom-logo');
			var header = store.get('theme-custom-header');
			var headerText = store.get('theme-custom-headerText');
			var tab = store.get('theme-custom-tab');
			if (side) {
				style.setProperty('--scheme-side', side);
				style.setProperty('--scheme-side-text', getSurfaceTextColor(side, shades));
				style.setProperty(
					'--scheme-side-border',
					isLightColor(side) ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)'
				);
			}
			if (selected) {
				style.setProperty('--global-selected-color', selected);
				style.setProperty('--scheme-selected-text', getContrastText(selected, shades));
			}
			if (logo) {
				style.setProperty('--scheme-logo', logo);
			}
			if (header) {
				style.setProperty('--scheme-header', header);
				style.setProperty(
					'--scheme-header-text',
					getHeaderTextColor(getCurrentScheme(), header, getStoredColor())
				);
			}
			if (headerText) {
				style.setProperty(
					'--scheme-header-text',
					normalizeDarkText(
						headerText,
						header || style.getPropertyValue('--scheme-header').trim(),
						shades
					)
				);
			}
			var currentSide =
				side || style.getPropertyValue('--scheme-side').trim() || DEFAULT_SIDE;
			var currentTab = tab || style.getPropertyValue('--scheme-tab').trim() || DEFAULT_HEADER;
			var sideText = getSurfaceTextColor(currentSide, shades);
			var tabText = getContrastText(currentTab, shades);
			var currentSelected =
				selected || style.getPropertyValue('--global-selected-color').trim();
			style.setProperty('--scheme-selected-bg', shades[0] || currentTab);
			style.setProperty('--scheme-selected-fg', currentSelected);
			var currentHeaderText = style.getPropertyValue('--scheme-header-text').trim();
			style.setProperty('--scheme-tab-text', tabText);
			setTextVars(tabText, currentHeaderText, sideText);
			if (tab) {
				var darkContent = !isLightColor(tab);
				style.setProperty('--scheme-tab', tab);
				style.setProperty(
					'--scheme-tab-border',
					isLightColor(tab) ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'
				);
				style.setProperty(
					'--scheme-body-bg',
					darkContent
						? style.getPropertyValue('--scheme-side').trim() || DEFAULT_SIDE
						: '#F7F7F7'
				);
				style.setProperty('--scheme-card-bg', darkContent ? tab : '#FAFAFA');
				style.setProperty(
					'--scheme-border-muted',
					darkContent ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'
				);
			}
			syncThemeColor(side || logo);
			syncToIframe('accent');
		}

		// 是否暗黑模式：仅由“主题模式”决定，用于根类与 iframe 明暗推送
		function isDarkScheme() {
			var mode = getCurrentMode();
			return !!(mode && mode.mode === 'dark');
		}

		function getCustomColor(name) {
			var stored = store.get('theme-custom-' + name);
			if (stored) {
				return stored;
			}
			var style = document.documentElement.style;
			var key = {
				side: '--scheme-side',
				selected: '--global-selected-color',
				logo: '--scheme-logo',
				header: '--scheme-header',
				headerText: '--scheme-header-text',
				tab: '--scheme-tab',
			}[name];
			var value = key ? style.getPropertyValue(key).trim() : '';
			var shades = (getStoredColor() || getCurrentScheme() || {}).shades || [];
			if (name === 'headerText' && /^rgba\(/.test(value)) {
				return getHeaderTextColor(
					getCurrentScheme(),
					style.getPropertyValue('--scheme-header').trim() || DEFAULT_HEADER,
					getStoredColor()
				);
			}
			return (
				value ||
				getThemeTextColor(
					style.getPropertyValue('--scheme-side').trim() || DEFAULT_SIDE,
					shades
				) ||
				'#FFFFFF'
			);
		}

		function getMaskColor() {
			return store.get('skin-mask-color') || getDefaultMaskColor();
		}

		function renderCustomPickers() {
			$.each($('.scheme-custom .set-custom-theme, .skin-mask-color'), function () {
				var elem = $(this);
				var name = elem.attr('data-name');
				var isMask = elem.hasClass('skin-mask-color');
				elem.empty().removeClass('layui-inline').removeAttr('lay-colorpicker-id');
				colorpicker.render({
					elem: elem[0],
					color: isMask ? getMaskColor() : getCustomColor(name),
					alpha: isMask,
					format: isMask ? 'rgb' : 'hex',
					predefine: true,
					change: function (value) {
						if (isMask) {
							document.documentElement.style.setProperty('--skin-mask-color', value);
						}
					},
					done: function (value) {
						if (isMask) {
							store.set('skin-mask-color', value);
							applySkin();
							return;
						}
						store.set('theme-custom-' + name, value);
						applyCustomTheme();
					},
				});
			});
		}

		function buildCustomHtml() {
			return (
				'<div class="mytsaone-color">\n' +
				'<div class="color-title">自定义配色</div>\n' +
				'<div class="scheme-custom">\n' +
				'<ul>\n' +
				'<li><span>侧栏背景色</span><div class="set-custom-theme" data-name="side"></div></li>\n' +
				'<li><span>主色（选中色）</span><div class="set-custom-theme" data-name="selected"></div></li>\n' +
				'<li><span>LOGO 背景色</span><div class="set-custom-theme" data-name="logo"></div></li>\n' +
				'<li><span>头部栏背景色</span><div class="set-custom-theme" data-name="header"></div></li>\n' +
				'<li><span>顶栏文字色</span><div class="set-custom-theme" data-name="headerText"></div></li>\n' +
				'<li><span>标签栏背景色</span><div class="set-custom-theme" data-name="tab"></div></li>\n' +
				'</ul>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		function buildResetHtml() {
			return (
				'<div class="mytsaone-color theme-reset">\n' +
				'<div class="color-title">主题重置</div>\n' +
				'<div class="theme-reset-row">\n' +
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
				var label = color.label || color.selected;
				items +=
					'<li' +
					(String(color.id) === String(current) ? ' class="layui-this"' : '') +
					' data-select-color="' +
					color.id +
					'" title="' +
					label +
					'">' +
					'<span class="palette-swatch" style="background: ' +
					color.selected +
					';color: ' +
					getContrastText(color.selected, color.shades) +
					';">' +
					label +
					'</span>' +
					'</li>';
			});
			var activeColor = getComputedStyle(document.documentElement)
				.getPropertyValue('--global-selected-color')
				.trim();
			if (!/^#[0-9a-f]{6}$/i.test(activeColor)) {
				activeColor = '#24262F';
			}
			items +=
				'<li class="palette-custom' +
				(String(current) === 'custom' ? ' layui-this' : '') +
				'" title="自定义取色器">' +
				'<span class="palette-swatch palette-custom-swatch">' +
				'<input type="color" class="palette-color-input" value="' +
				activeColor +
				'" aria-label="自定义取色器" title="自定义取色器" />' +
				'<span class="palette-custom-label">自定义</span>' +
				'</span>' +
				'</li>';
			return (
				'<div class="mytsaone-color">\n' +
				'<div class="color-title">配色方案</div>\n' +
				'<div class="scheme-content palette-content">\n' +
				'<ul>\n' +
				items +
				'</ul>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		function getLayoutColor(target, value) {
			// 取当前模式的有效方案，避免 dark 模式下用浅色方案覆盖暗色背景
			var current = getCurrentScheme() || {};
			var base = getStoredColor() || {};
			var computed = getComputedStyle(document.documentElement);
			if (value === 'primary' || value === SCHEME_LAYOUT_VALUE) {
				// 三区底色取稳定的配色方案主色，dark 的 darkConfig.color 只影响强调色
				return (
					store.get('theme-custom-selected') ||
					base.selected ||
					computed.getPropertyValue('--global-selected-color').trim() ||
					current.selected ||
					DEFAULT_HEADER
				);
			}
			if (value === 'dark') {
				return DARK_LAYOUT_COLOR;
			}
			return (target === 'side' ? current.side : current.header) || LIGHT_LAYOUT_COLOR;
		}

		function applyLayoutPreset() {
			var style = document.documentElement.style;
			var computed = getComputedStyle(document.documentElement);
			var current = getCurrentScheme() || {};
			var shades = current.shades || [];
			// dark 模式自定义配色不生效，布局预设同样不能覆盖暗色背景
			var customSide = isDarkScheme() ? '' : store.get('theme-custom-side');
			var customHeader = isDarkScheme() ? '' : store.get('theme-custom-header');
			var sideValue = store.get(LAYOUT_SIDE_KEY) || SCHEME_LAYOUT_VALUE;
			var forceLightSide = !customSide && sideValue !== 'light';
			var side = customSide || getLayoutColor('side', sideValue);
			var headerValue = store.get(LAYOUT_HEADER_KEY) || SCHEME_LAYOUT_VALUE;
			var forceLightHeader = !customHeader && headerValue !== 'light';
			var header = customHeader || getLayoutColor('header', headerValue);
			// 标签栏 light 固定白底、dark 使用配置暗色；自定义标签色仍单独生效
			var customTab = isDarkScheme() ? '' : store.get('theme-custom-tab');
			var tab = customTab || (isDarkScheme() ? getDarkPalette().tab : LIGHT_LAYOUT_COLOR);
			var forceLightTab = !customTab && isDarkScheme() && headerValue !== 'light';
			var sideText = getSurfaceTextColor(side, shades, forceLightSide);
			var headerText = getSurfaceTextColor(header, shades, forceLightHeader);
			var tabText = getSurfaceTextColor(tab, shades, forceLightTab);
			// 正文文字色按当前方案的内容底色取对比色，不随标签栏/顶栏预设变浅
			var contentSurface = customTab || current.tab || DEFAULT_HEADER;
			var contentText = getContrastText(contentSurface, shades);
			style.setProperty('--scheme-side', side);
			style.setProperty('--scheme-logo', side);
			style.setProperty('--scheme-side-text', sideText);
			style.setProperty(
				'--scheme-side-border',
				isLightColor(side) ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)'
			);
			style.setProperty('--scheme-header', header);
			style.setProperty('--scheme-header-text', headerText);
			style.setProperty('--scheme-tab', tab);
			style.setProperty('--scheme-tab-text', tabText);
			style.setProperty(
				'--scheme-tab-border',
				isLightColor(tab) ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)'
			);
			setTextVars(contentText, headerText, sideText);
			// 菜单/顶栏交互态按底色明暗分流：亮底用主题色浅底高亮，深底用白色叠加
			var selected = computed.getPropertyValue('--global-selected-color').trim();
			style.setProperty(
				'--menu-hover-bg',
				isLightColor(side) ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.1)'
			);
			style.setProperty(
				'--menu-active-bg',
				isLightColor(side)
					? 'color-mix(in srgb, ' + selected + ' 12%, transparent)'
					: 'rgba(255, 255, 255, 0.18)'
			);
			style.setProperty(
				'--menu-active-fg',
				isLightColor(side) && !forceLightSide ? selected : sideText
			);
			style.setProperty(
				'--header-hover-bg',
				isLightColor(header) ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.1)'
			);
			syncThemeColor(side);
		}

		function buildLayoutHtml() {
			var side = store.get('theme-custom-side')
				? ''
				: store.get(LAYOUT_SIDE_KEY) || SCHEME_LAYOUT_VALUE;
			var header = store.get('theme-custom-header')
				? ''
				: store.get(LAYOUT_HEADER_KEY) || SCHEME_LAYOUT_VALUE;
			var items = [
				{ target: 'side', value: 'light', label: '亮色侧栏', active: side === 'light' },
				{ target: 'side', value: 'dark', label: '暗色侧栏', active: side === 'dark' },
				{
					target: 'side',
					value: 'primary',
					label: '主色侧栏',
					active: side === 'primary' || side === SCHEME_LAYOUT_VALUE,
				},
				{ target: 'header', value: 'light', label: '亮色顶栏', active: header === 'light' },
				{ target: 'header', value: 'dark', label: '暗色顶栏', active: header === 'dark' },
				{
					target: 'header',
					value: 'primary',
					label: '主色顶栏',
					active: header === 'primary' || header === SCHEME_LAYOUT_VALUE,
				},
			];
			var list = '';
			$.each(items, function (i, item) {
				list +=
					'<li' +
					(item.active ? ' class="layui-this"' : '') +
					' data-layout-target="' +
					item.target +
					'" data-layout-value="' +
					item.value +
					'">' +
					item.label +
					'</li>';
			});
			return (
				'<div class="mytsaone-color layout-content">\n' +
				'<div class="color-title">侧栏与顶栏</div>\n' +
				'<div class="scheme-content palette-content">\n' +
				'<ul class="layout-preset-list">' +
				list +
				'</ul>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		function syncLayoutPresets() {
			var side = store.get('theme-custom-side')
				? ''
				: store.get(LAYOUT_SIDE_KEY) || SCHEME_LAYOUT_VALUE;
			var header = store.get('theme-custom-header')
				? ''
				: store.get(LAYOUT_HEADER_KEY) || SCHEME_LAYOUT_VALUE;
			if (side === SCHEME_LAYOUT_VALUE) {
				side = 'primary';
			}
			if (header === SCHEME_LAYOUT_VALUE) {
				header = 'primary';
			}
			$('.layout-preset-list li').each(function () {
				var target = $(this).attr('data-layout-target');
				$(this).toggleClass(
					'layui-this',
					(target === 'side' ? side : header) === $(this).attr('data-layout-value')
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

		function buildSkinHtml() {
			var skins = getSkins();
			var current = store.get('skin-background') || '';

			var areaRows = SKIN_AREA_OPACITIES.map(function (area) {
				return buildOpacityRow(
					area.label,
					area.key,
					readOpacity(area.key, DEFAULT_SKIN_OPACITY),
					!current
				);
			}).join('');
			var iframeOpacity = readOpacity(IFRAME_SKIN_OPACITY_KEY, DEFAULT_SKIN_OPACITY);
			var items =
				'<li' + (current ? '' : ' class="layui-this"') + ' data-select-skin="">无背景</li>';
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
			return (
				'<div class="mytsaone-color">\n' +
				'<div class="color-title">背景皮肤</div>\n' +
				'<div class="skin-content">\n' +
				'<ul class="skin-list">' +
				items +
				'</ul>\n' +
				areaRows +
				buildOpacityRow('内容组件', IFRAME_SKIN_OPACITY_KEY, iframeOpacity, !current) +
				'<div class="skin-mask-row">\n' +
				'<span class="skin-mask-label">背景蒙层</span>\n' +
				'<div class="set-custom-theme skin-mask-color" data-name="mask"></div>\n' +
				'</div>\n' +
				'</div>\n' +
				'</div>'
			);
		}

		function syncThemeModeSwitch(checked) {
			$.each($('#ID-header-theme-mode-nav'), function (i, elem) {
				elem.checked = !!checked;
			});
			form.render('checkbox');
		}

		var theme = {
			/**
			 * 主题初始化：配色方案 + 主题色 + 自定义配色 + 自动顶栏
			 *
			 * @param {*} option mytsa.config 配置
			 */
			render: function (option) {
				config = option;

				// 按站点隔离主题存储，避免同源多站点共用 localStorage 造成串站
				var site = (option && option.site) || {};
				store = storage.local(site.scope ? 'mytsa:' + site.scope + ':' : '');

				if (option.theme.allowCustom === false) {
					$('.setting').remove();
				}

				return loadColors(option).then(function (colors) {
					config.colors = colors;
					// 应用“主题模式 + 配色方案”：dark 背景固定暗色，文字与强调色由当前配色方案驱动
					applyActiveTheme();
					applyCustomTheme();
					applyLayoutPreset();
					applySkin();
					syncThemeModeSwitch(isDarkScheme());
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
			var layoutHtml = buildLayoutHtml();
			var paletteHtml = buildPaletteHtml();
			var skinHtml = buildSkinHtml();
			var customHtml = buildCustomHtml();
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
				content: paletteHtml + layoutHtml + skinHtml + customHtml + resetHtml,
				success: function (layero, index) {
					layero.find('.layui-layer-content').css({
						height: '100%',
						overflowY: 'auto',
					});

					form.render();

					renderCustomPickers();
					syncLayoutPresets();

					$('#layui-layer-shade' + index).click(function () {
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
					});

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
			applyCustomTheme();
			applyLayoutPreset();
			renderCustomPickers();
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
			// 点击皮肤时套用配置中的默认方案（三区 / iframe 透明度 + 背景蒙层）
			if (skin) {
				var skinOpacity =
					skin.opacity === undefined || skin.opacity === null
						? DEFAULT_SKIN_OPACITY
						: Number(skin.opacity);
				$.each(SKIN_AREA_OPACITIES, function (i, area) {
					store.set(area.key, String(skinOpacity));
				});
				store.remove(SKIN_OPACITY_KEY);
				store.set(IFRAME_SKIN_OPACITY_KEY, String(skinOpacity));
				if (skin.mask) {
					store.set('skin-mask-color', skin.mask);
				}
			}
			applySkin();
			var $box = $(this).closest('.skin-content');
			$box.find('.skin-opacity').toggleClass('is-disabled', !id);
			$box.find('.skin-opacity-range').prop('disabled', !id);
			if (skin) {
				$.each(SKIN_AREA_OPACITIES, function (i, area) {
					var opacity = readOpacity(area.key, DEFAULT_SKIN_OPACITY);
					$box.find('[data-opacity-key="' + area.key + '"]')
						.val(opacity)
						.closest('.skin-opacity')
						.find('.skin-opacity-value')
						.text(opacity + '%');
				});
				var iframeOpacity = readOpacity(IFRAME_SKIN_OPACITY_KEY, DEFAULT_SKIN_OPACITY);
				$box.find('[data-opacity-key="' + IFRAME_SKIN_OPACITY_KEY + '"]')
					.val(iframeOpacity)
					.closest('.skin-opacity')
					.find('.skin-opacity-value')
					.text(iframeOpacity + '%');
				renderCustomPickers();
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

		function applyPresetColor(color, active) {
			$('[data-select-color], .palette-custom').removeClass('layui-this');
			if (active) {
				active.addClass('layui-this');
			}
			$.each(['side', 'selected', 'logo', 'header', 'headerText', 'tab'], function (i, name) {
				store.remove('theme-custom-' + name);
			});
			// 选择配色方案时侧栏与顶栏回到方案配色，不保留单独的布局预设
			store.remove(LAYOUT_SIDE_KEY);
			store.remove(LAYOUT_HEADER_KEY);
			store.set('theme-color', color.id);
			store.set('theme-color-color', color.selected);
			store.set('theme-color-second', color.tab || '');
			store.set('theme-color-value', JSON.stringify(color));
			// dark 背景固定暗色，文字与强调色仍由所选配色方案决定；light 完全使用所选配色
			var scheme = buildEffectiveScheme(color, getCurrentMode());
			applyRootMode(scheme.mode === 'dark');
			applyColor(scheme);
			applyScheme(scheme);
			syncToIframe('full');
			applyCustomTheme();
			applyLayoutPreset();
			renderCustomPickers();
			syncLayoutPresets();
			$('.palette-color-input').val(
				getComputedStyle(document.documentElement)
					.getPropertyValue('--global-selected-color')
					.trim()
			);
		}

		body.on('click', '[data-select-color]', function () {
			var color = getItemById(getColorList(), $(this).attr('data-select-color'));
			if (color) {
				applyPresetColor(color, $(this));
			}
		});

		body.on('input change', '.palette-color-input', function () {
			var value = this.value;
			if (!/^#[0-9a-f]{6}$/i.test(value)) {
				return;
			}
			var current = resolveColor(config);
			var shades =
				current.shades && current.shades.length
					? current.shades.slice()
					: ['#E8E9ED', '#8A8D99', value, '#171922', '#1A1A1A'];
			shades[2] = value;
			var custom = normalizeColor({
				id: 'custom',
				label: '自定义',
				name: 'custom',
				title: '自定义取色器',
				side: current.side || '#FFFFFF',
				selected: value,
				logo: current.logo || '#FFFFFF',
				header: current.header || '#FFFFFF',
				headerText: current.headerText || '#141414',
				tab: current.tab || '#FFFFFF',
				body: current.body || '#F7F7F9',
				shades: shades,
				color: value,
				maskColor: withAlpha(value, 0.4),
				headerBg: current.headerBg || 'rgba(255, 255, 255, 0.4)',
				sidebarBg: current.sidebarBg || 'rgba(255, 255, 255, 0.4)',
				cardBg: current.cardBg || 'rgba(255, 255, 255, 0.8)',
				darkConfig: $.extend({}, current.darkConfig || {}, { color: value }),
				defaultLayout: 'plainHeader',
			});
			$('[data-select-color]').removeClass('layui-this');
			$(this).closest('li').addClass('layui-this');
			store.set('theme-color', custom.id);
			store.set('theme-color-color', value);
			store.set('theme-color-value', JSON.stringify(custom));
			store.set('theme-custom-selected', value);
			applyActiveTheme();
			applyCustomTheme();
			applyLayoutPreset();
			renderCustomPickers();
		});

		body.on('click', '[data-layout-target]', function () {
			var target = $(this).attr('data-layout-target');
			var value = $(this).attr('data-layout-value');
			if (target !== 'side' && target !== 'header') {
				return;
			}
			store.set(target === 'side' ? LAYOUT_SIDE_KEY : LAYOUT_HEADER_KEY, value);
			store.remove('theme-custom-' + target);
			if (target === 'header') {
				store.remove('theme-custom-headerText');
			}
			$(this)
				.closest('.layout-preset-list')
				.find('li[data-layout-target="' + target + '"]')
				.removeClass('layui-this');
			$(this).addClass('layui-this');
			applyLayoutPreset();
			renderCustomPickers();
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
					'theme-iframe-vars',
					'theme-custom-side',
					'theme-custom-selected',
					'theme-custom-logo',
					'theme-custom-header',
					'theme-custom-headerText',
					'theme-custom-tab',
					'skin-background',
					'skin-opacity',
					'skin-menu-opacity',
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
