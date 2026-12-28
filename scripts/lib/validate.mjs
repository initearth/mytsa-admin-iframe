import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { walk, exists, shownPath } from './fs-utils.mjs';
import { contrastOn, isColorValue } from './color.mjs';

export { walk, exists, shownPath };

// 外部链接、锚点、脚本协议等无需校验
export const SKIP_PATTERN = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

// CSS url() 中的变量与模板占位符无需校验
export const SKIP_URL_PATTERN = /^(?:var\(|\$\{)/i;

export const TSA_FIELDS = ['id', 'label'];

export const TSA_COLOR_FIELDS = ['side', 'selected', 'logo', 'header', 'headerText', 'tab'];
export const TSA_GROUP_COLOR_FIELDS = [
	'paletteBg',
	'paletteText',
	'sideText',
	'menuText',
	'hrefText',
	'sideIndicator',
	'sideLightText',
	'sideLightMenuText',
	'sideLightHrefText',
	'sideLightIndicator',
	'sideDarkText',
	'sideDarkMenuText',
	'sideDarkHrefText',
	'sideDarkIndicator',
	'headerLightText',
	'headerLightHrefText',
	'headerLightIndicator',
	'headerDarkText',
	'headerDarkHrefText',
	'headerDarkIndicator',
	'headerIndicator',
	'headerSwitchFg',
	'headerSwitchBorder',
	'headerSwitchThumb',
	'headerSwitchOnBg',
	'headerSwitchLightFg',
	'headerSwitchLightBorder',
	'headerSwitchLightThumb',
	'headerSwitchLightOnBg',
	'headerSwitchDarkFg',
	'headerSwitchDarkBorder',
	'headerSwitchDarkThumb',
	'headerSwitchDarkOnBg',
	'logoLightText',
	'logoDarkText',
	'tabLightText',
	'tabLightChecked',
	'tabLightIndicator',
	'tabDarkText',
	'tabDarkChecked',
	'tabDarkIndicator',
	'tabIndicator',
	'headerHrefText',
	'tabText',
	'tabChecked',
	'rolesSelectedText',
	'rolesSelectedFg',
	'rolesContentText',
	'rolesIndicatorPanel',
];
export const TSA_META_FIELDS = ['cardBg'];
// 具名十色：对应 light.css 的 --global-color-1 ~ --global-color-10
export const TSA_SHADE_FIELDS = [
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
export const SKIN_FIELDS = ['id', 'label', 'src'];
export const SKIN_OPACITY_KEYS = ['logo', 'side', 'header', 'tabs', 'body', 'iframe'];
export const SKIN_OPACITY_REQUIRED_KEYS = ['side', 'header', 'body', 'iframe'];

// 将分组 colors.json 展开为校验使用的扁平结构，同时兼容旧版扁平配置。
export function expandColor(color) {
	if (!color) return color;
	if (typeof color.side === 'string') return color;

	const global = color.global || {};
	const header = color.header || {};
	const headerSwitch = header.switch || {};
	const headerLight = header.light || {};
	const headerDark = header.dark || {};
	const tabs = color.tabs || {};
	const tabsLight = tabs.light || {};
	const tabsDark = tabs.dark || {};
	const side = color.side || {};
	const sideLight = side.light || {};
	const sideDark = side.dark || {};
	const body = color.body || {};
	const logo = color.logo && typeof color.logo === 'object' ? color.logo : {};
	const logoLight = logo.light || {};
	const logoDark = logo.dark || {};
	const roles = color.roles || {};
	const headerSwitchLight = headerSwitch.light || {};
	const headerSwitchDark = headerSwitch.dark || {};
	const legacyLogo = typeof color.logo === 'string' ? color.logo : side.logo;
	// 主色取顶层 primary，兼容旧版 global.primary / global.selected；四区只提供 bg/text，tabs 另提供 checked。
	const primary = color.primary || global.primary || global.selected;

	return {
		...color,
		side: side.bg,
		sideText: side.text || color.sideText || '',
		menuText: side.menuText || color.menuText || side.text || '',
		hrefText: side.hrefText || color.hrefText || side.text || '',
		sideIndicator: side.indicator || '',
		sideLightText: sideLight.text || '',
		sideLightMenuText: sideLight.menuText || sideLight.text || '',
		sideLightHrefText: sideLight.hrefText || sideLight.text || '',
		sideLightIndicator: sideLight.indicator || '',
		sideDarkText: sideDark.text || '',
		sideDarkMenuText: sideDark.menuText || sideDark.text || '',
		sideDarkHrefText: sideDark.hrefText || sideDark.text || '',
		sideDarkIndicator: sideDark.indicator || '',
		headerLightText: headerLight.text || '',
		headerLightHrefText: headerLight.hrefText || headerLight.text || '',
		headerLightIndicator: headerLight.indicator || '',
		headerDarkText: headerDark.text || '',
		headerDarkHrefText: headerDark.hrefText || headerDark.text || '',
		headerDarkIndicator: headerDark.indicator || '',
		headerIndicator: header.indicator || '',
		logoLightText: logoLight.text || '',
		logoDarkText: logoDark.text || '',
		tabLightText: tabsLight.text || '',
		tabLightChecked: tabsLight.checked || tabsLight.text || '',
		tabLightIndicator: tabsLight.indicator || '',
		tabDarkText: tabsDark.text || '',
		tabDarkChecked: tabsDark.checked || tabsDark.text || '',
		tabDarkIndicator: tabsDark.indicator || '',
		tabIndicator: tabs.indicator || '',
		sidePrimary: primary,
		sideSelected: primary,
		headerPrimary: primary,
		headerSelected: primary,
		logoPrimary: primary,
		logoSelected: primary,
		tabPrimary: primary,
		tabSelected: primary,
		primary,
		selected: primary,
		// 指示色角色：与品牌表面色分离，缺省沿用主色
		indicator: color.indicator || primary,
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
		tabChecked: tabs.checked || tabs.text || color.tabChecked || '',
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
	};
}

const REFERENCE_PATTERN = {
	html: /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi,
	css: /url\(\s*(['"]?)([^'")]*)\1\s*\)/gi,
};

export async function findMissingReferences({ rootDir, files, kind }) {
	const pattern = REFERENCE_PATTERN[kind];
	if (!pattern) {
		throw new Error(`不支持的引用类型：${kind}`);
	}

	const errors = [];
	const valueIndex = kind === 'css' ? 2 : 1;

	for (const file of files) {
		const content = await readFile(file, 'utf8');
		for (const match of content.matchAll(new RegExp(pattern.source, pattern.flags))) {
			const raw = String(match[valueIndex]).trim();
			if (!raw || SKIP_PATTERN.test(raw) || SKIP_URL_PATTERN.test(raw)) continue;

			const clean = raw.split('#')[0].split('?')[0].trim();
			if (!clean) continue;

			const target = clean.startsWith('/')
				? resolve(rootDir, clean.slice(1))
				: resolve(dirname(file), clean);

			if (!(await exists(target))) {
				errors.push(`${shownPath(rootDir, file)} 引用的资源不存在：${raw}`);
			}
		}
	}

	return errors;
}

export function collectLeafMenus(items, leaves = []) {
	for (const item of items) {
		if (item.type === 1) {
			leaves.push(item);
		}
		if (item.children) {
			collectLeafMenus(item.children, leaves);
		}
	}
	return leaves;
}

export function validateColorList(colors, colorsPath, errors, defaultColor) {
	if (!Array.isArray(colors) || !colors.length) {
		errors.push(`${colorsPath} 必须是非空数组`);
		return;
	}

	const colorIds = new Set();
	for (const [index, rawColor] of colors.entries()) {
		const color = expandColor(rawColor);
		if (!color.id || !(color.primary || color.selected)) {
			errors.push(`${colorsPath} 的 colors[${index}] 缺少 id 或 primary`);
		}
		const requiredFields =
			typeof rawColor.side === 'string'
				? TSA_COLOR_FIELDS
				: TSA_COLOR_FIELDS.concat(TSA_GROUP_COLOR_FIELDS);
		for (const field of requiredFields) {
			if (typeof color[field] !== 'string' || !color[field]) {
				errors.push(`${colorsPath} 的 colors[${index}] 缺少 ${field}`);
			}
		}
		if (color.logoBg !== undefined && (typeof color.logoBg !== 'string' || !color.logoBg)) {
			errors.push(`${colorsPath} 的 colors[${index}] 的 logoBg 应为颜色字符串`);
		}
		if (
			color.logoText !== undefined &&
			(typeof color.logoText !== 'string' || !color.logoText)
		) {
			errors.push(`${colorsPath} 的 colors[${index}] 的 logoText 应为颜色字符串`);
		}
		for (const field of TSA_META_FIELDS) {
			if (typeof color[field] !== 'string' || !color[field]) {
				errors.push(`${colorsPath} 的 colors[${index}] 缺少 ${field}`);
			}
		}
		if (
			color.shades !== undefined &&
			(!Array.isArray(color.shades) ||
				color.shades.some((value) => typeof value !== 'string'))
		) {
			errors.push(`${colorsPath} 的 colors[${index}] 的 shades 应为颜色字符串数组`);
		}
		if (typeof color.accent !== 'string' || !/^#[0-9a-f]{6}$/i.test(color.accent)) {
			errors.push(`${colorsPath} 的 colors[${index}] 的 accent 应为六位十六进制颜色`);
		}
		if (typeof rawColor.side !== 'string') {
			// 指示色必须显式声明，避免白色方案把主色继续当指示色导致不可见
			if (
				typeof rawColor.indicator !== 'string' ||
				!/^#[0-9a-f]{6}$/i.test(rawColor.indicator)
			) {
				errors.push(`${colorsPath} 的 colors[${index}] 的 indicator 应为六位十六进制颜色`);
			}
		}
		for (const field of TSA_SHADE_FIELDS) {
			if (typeof color[field] !== 'string' || !color[field]) {
				errors.push(`${colorsPath} 的 colors[${index}] 缺少 ${field} 颜色配置`);
			}
		}
		if (colorIds.has(String(color.id))) {
			errors.push(`${colorsPath} 的 colors 存在重复 id：${color.id}`);
		}
		colorIds.add(String(color.id));
	}

	if (defaultColor !== undefined && !colorIds.has(String(defaultColor))) {
		errors.push(`${colorsPath} 中未找到 defaultColor=${defaultColor}`);
	}
}

function validateSkinOpacity(value, opacityPath, errors) {
	if (typeof value === 'number') {
		if (!Number.isFinite(value) || value < 0 || value > 100) {
			errors.push(`${opacityPath} 应为 0-100 的数字`);
		}
		return;
	}
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		errors.push(`${opacityPath} 应为数字或包含 logo/side/header/tabs/body/iframe 的对象`);
		return;
	}
	for (const key of SKIN_OPACITY_KEYS) {
		const item = value[key];
		// tabs/logo 为拆分后的新字段，旧配置可缺省并分别沿用 header/side
		if (item === undefined && !SKIN_OPACITY_REQUIRED_KEYS.includes(key)) {
			continue;
		}
		if (typeof item !== 'number' || !Number.isFinite(item) || item < 0 || item > 100) {
			errors.push(`${opacityPath}.${key} 应为 0-100 的数字`);
		}
	}
}

export function validateSkinList(skins, skinsPath, errors) {
	if (!Array.isArray(skins) || !skins.length) {
		errors.push(`${skinsPath} 必须是非空数组`);
		return;
	}

	const skinIds = new Set();
	for (const [index, skin] of skins.entries()) {
		if (!skin || typeof skin !== 'object') {
			errors.push(`${skinsPath} 的 skins[${index}] 不是对象`);
			continue;
		}
		for (const field of SKIN_FIELDS) {
			if (typeof skin[field] !== 'string' || !skin[field]) {
				errors.push(`${skinsPath} 的 skins[${index}] 缺少 ${field}`);
			}
		}
		if (skin.thumb !== undefined && typeof skin.thumb !== 'string') {
			errors.push(`${skinsPath} 的 skins[${index}].thumb 不是字符串`);
		}
		validateSkinOpacity(skin.opacity, `${skinsPath} 的 skins[${index}].opacity`, errors);
		if (typeof skin.mask !== 'string' || !/^rgba\(/i.test(skin.mask)) {
			errors.push(`${skinsPath} 的 skins[${index}].mask 应为 rgba(...) 颜色`);
		}
		if (skin.id && skinIds.has(String(skin.id))) {
			errors.push(`${skinsPath} 的 skins 存在重复 id：${skin.id}`);
		}
		skinIds.add(String(skin.id));
	}
}

export function resolveThemeSource(config, key) {
	const theme = config && config.theme && typeof config.theme === 'object' ? config.theme : {};
	if (theme[key] !== undefined) {
		return theme[key];
	}
	if (key === 'colors' && config && config.colors !== undefined) {
		return config.colors;
	}
	return null;
}

export function validateThemeConfig(config, configPath, errors) {
	if (!config.menu || typeof config.menu !== 'object') {
		errors.push(`${configPath} 缺少 menu 配置`);
	}
	if (!config.theme || typeof config.theme !== 'object') {
		errors.push(`${configPath} 缺少 theme 配置`);
	}
	const colors = resolveThemeSource(config, 'colors');
	if (Array.isArray(colors)) {
		validateColorList(colors, configPath, errors, config.theme.defaultColor);
	} else if (!colors || typeof colors.data !== 'string' || !colors.data) {
		errors.push(`${configPath} 的 theme.colors.data（旧版 colors.data）必须指向配色数据文件`);
	}

	const theme = config.theme || {};
	const skins = resolveThemeSource(config, 'skins');
	if (Array.isArray(skins)) {
		validateSkinList(skins, configPath, errors);
	} else if (!skins || typeof skins.data !== 'string' || !skins.data) {
		errors.push(`${configPath} 的 theme.skins.data 必须指向皮肤数据文件`);
	}
	if (!Array.isArray(theme.modes) || !theme.modes.length) {
		errors.push(`${configPath} 的 theme.modes 必须是非空数组`);
		return;
	}

	const modeIds = new Set();
	const modeLabels = new Set();
	for (const [index, mode] of theme.modes.entries()) {
		for (const field of ['id', 'label', 'mode']) {
			if (!mode[field]) {
				errors.push(`${configPath} 的 theme.modes[${index}] 缺少 ${field}`);
			}
		}
		if (mode.mode && mode.mode !== 'light' && mode.mode !== 'dark') {
			errors.push(`${configPath} 的 theme.modes[${index}] 的 mode 只能是 light 或 dark`);
		}
		if (modeIds.has(String(mode.id))) {
			errors.push(`${configPath} 的 theme.modes 存在重复 id：${mode.id}`);
		}
		modeIds.add(String(mode.id));
		if (modeLabels.has(mode.label)) {
			errors.push(`${configPath} 的 theme.modes 存在重复 label：${mode.label}`);
		}
		modeLabels.add(mode.label);
	}

	if (theme.defaultMode !== undefined && !modeIds.has(String(theme.defaultMode))) {
		errors.push(`${configPath} 的 theme.defaultMode=${theme.defaultMode} 未在 modes 中找到`);
	}
}
export function validateRuntimeConfig(config, configPath, errors) {
	if (config.tab && config.tab.max !== undefined && typeof config.tab.max !== 'number') {
		errors.push(`${configPath} 的 tab.max 应为数字`);
	}
	if (
		config.other &&
		config.other.keepLoad !== undefined &&
		typeof config.other.keepLoad !== 'number'
	) {
		errors.push(`${configPath} 的 other.keepLoad 应为数字`);
	}
}

// 布局预设的四个作用区域
export const LAYOUT_TARGETS = ['side', 'header', 'tabs', 'logo'];
// 布局预设的合法取值
export const LAYOUT_PRESET_VALUES = ['light', 'dark', 'primary'];
// 各区域在布局预设中需要的字段，与 colors.json 的区域分组保持一致
export const LAYOUT_TEXT_FIELDS = {
	side: ['text', 'menuText', 'hrefText', 'indicator'],
	header: ['text', 'hrefText', 'indicator'],
	tabs: ['text', 'checked', 'indicator'],
	logo: ['text'],
};
// 布局预设允许引用的语义 token：bg、text 与 indicator 共用同一份白名单
export const LAYOUT_TOKENS = new Set([
	'tsa',
	'primary',
	'tsa-side',
	'tsa-header',
	'tsa-tabs',
	'tsa-tab',
	'tsa-logo',
	'tsa-side-text',
	'tsa-side-menu-text',
	'tsa-side-href-text',
	'tsa-side-indicator',
	'tsa-menu-text',
	'tsa-href-text',
	'tsa-side-light-text',
	'tsa-side-light-menu-text',
	'tsa-side-light-href-text',
	'tsa-side-light-indicator',
	'tsa-side-dark-text',
	'tsa-side-dark-menu-text',
	'tsa-side-dark-href-text',
	'tsa-side-dark-indicator',
	'tsa-header-text',
	'tsa-header-href-text',
	'tsa-header-indicator',
	'tsa-header-light-text',
	'tsa-header-light-href-text',
	'tsa-header-light-indicator',
	'tsa-header-dark-text',
	'tsa-header-dark-href-text',
	'tsa-header-dark-indicator',
	'tsa-header-switch',
	'tsa-header-switch-light',
	'tsa-header-switch-dark',
	'tsa-tabs-text',
	'tsa-tabs-checked',
	'tsa-tabs-indicator',
	'tsa-tabs-light-text',
	'tsa-tabs-light-checked',
	'tsa-tabs-light-indicator',
	'tsa-tabs-dark-text',
	'tsa-tabs-dark-checked',
	'tsa-tabs-dark-indicator',
	'tsa-logo-text',
	'tsa-logo-light-text',
	'tsa-logo-dark-text',
]);
// 中性亮色/暗色表面兜底：正常从 layouts.json 的 light/dark 预设读取，
// 与 light.css 的 --global-color-white / --global-color-bg-1 保持一致
export const NEUTRAL_LIGHT = '#FAFAFA';
export const NEUTRAL_DARK = '#17171A';
// 右侧主题面板固定表面色（admin.css 的 --panel-surface-bg）
export const PANEL_SURFACE = '#f2f2f2';

// 从 layouts.json 的 side 预设取中性亮/暗表面，避免校验与配置双源漂移
export function getNeutralSurfaces(layouts) {
	const presets = layouts && Array.isArray(layouts.side) ? layouts.side : [];
	const light = presets.find((item) => item && item.value === 'light');
	const dark = presets.find((item) => item && item.value === 'dark');
	return {
		light: light && isColorValue(light.bg) ? light.bg : NEUTRAL_LIGHT,
		dark: dark && isColorValue(dark.bg) ? dark.bg : NEUTRAL_DARK,
	};
}
// 非正文文字（标签、菜单项）的最低可辨识度，用于亮/暗文字组的阻断校验
export const MIN_VARIANT_TEXT_CONTRAST = 3;
// 指示色（导航条、选中态等 UI 图形）的最低可辨识度
export const MIN_INDICATOR_CONTRAST = 3;
// 主色与浅色布局底的对比度低于该值时视为“近白”，此时指示色必须另行提供
export const NEAR_WHITE_RATIO = 1.5;

function isLayoutToken(value) {
	return typeof value === 'string' && (LAYOUT_TOKENS.has(value) || isColorValue(value));
}

/**
 * 校验 layouts.json：分组结构、字段完整、token 合法、与 colors.json 四区字段对齐
 */
export function validateLayouts(layouts, layoutsPath, errors, colors) {
	if (!layouts || typeof layouts !== 'object' || Array.isArray(layouts)) {
		errors.push(`${layoutsPath} 必须是按区域分组的对象`);
		return;
	}
	for (const target of LAYOUT_TARGETS) {
		const presets = layouts[target];
		if (!Array.isArray(presets) || !presets.length) {
			errors.push(`${layoutsPath} 缺少 ${target} 分组`);
			continue;
		}
		const seenValues = new Set();
		for (const [index, preset] of presets.entries()) {
			const label = `${layoutsPath} 的 ${target}[${index}]`;
			if (!preset || typeof preset !== 'object') {
				errors.push(`${label} 不是对象`);
				continue;
			}
			if (!LAYOUT_PRESET_VALUES.includes(preset.value)) {
				errors.push(`${label} 的 value 只能是 light/dark/primary`);
			}
			if (seenValues.has(preset.value)) {
				errors.push(`${label} 的 value 重复：${preset.value}`);
			}
			seenValues.add(preset.value);
			if (typeof preset.label !== 'string' || !preset.label.trim()) {
				errors.push(`${label} 缺少 label`);
			}
			if ('target' in preset) {
				errors.push(`${label} 不应重复写 target，作用区域由分组键提供`);
			}
			if ('skinBg' in preset) {
				errors.push(`${label} 不应再包含 skinBg`);
			}
			if (!isLayoutToken(preset.bg)) {
				errors.push(`${label} 的 bg 必须是合法颜色或受支持的语义 token`);
			}
			if (preset.switch !== undefined && !isLayoutToken(preset.switch)) {
				errors.push(`${label} 的 switch 必须是受支持的语义 token`);
			}
			for (const field of LAYOUT_TEXT_FIELDS[target]) {
				const value = preset[field];
				if (typeof value !== 'string' || !value.trim()) {
					errors.push(`${label} 缺少 ${field}`);
					continue;
				}
				if (!isLayoutToken(value)) {
					errors.push(`${label} 的 ${field} 必须是合法颜色或受支持的语义 token`);
				}
			}
		}
	}

	// 预设字段与配色方案的四区字段必须一一对应，避免运行时取不到色
	if (!Array.isArray(colors) || !colors.length) {
		return;
	}
	const sample = colors[0] || {};
	for (const target of LAYOUT_TARGETS) {
		const colorFields = Object.keys(sample[target] || {}).filter(
			(key) => !['light', 'dark', 'switch'].includes(key)
		);
		const presetFields = Object.keys((layouts[target] || [])[0] || {}).filter(
			(key) => !['value', 'label', 'switch'].includes(key)
		);
		if (!colorFields.length) {
			errors.push(`${layoutsPath} 无法与配色方案对齐：colors.json 缺少 ${target} 分组`);
			continue;
		}
		const missing = colorFields.filter((key) => !presetFields.includes(key));
		const extra = presetFields.filter((key) => !colorFields.includes(key));
		if (missing.length) {
			errors.push(`${layoutsPath} 的 ${target} 预设缺少字段：${missing.join('、')}`);
		}
		if (extra.length) {
			errors.push(`${layoutsPath} 的 ${target} 预设存在多余字段：${extra.join('、')}`);
		}
	}
}

/**
 * 校验配色方案的亮/暗文字组必须与其中性底色形成足够对比
 *
 * 该规则阻断 CI：白字写白底、黑字写黑底属于配置错误而非设计选择。
 * 主色预设的对比度因方案而异（饱和底色配白字是既有设计），
 * 由 auditColorContrast 统一体检并由单测锁定已知结论。
 */
export function validateColorContrast(colors, colorsPath, errors, layouts) {
	if (!Array.isArray(colors)) {
		return;
	}
	const surfaces = getNeutralSurfaces(layouts);
	for (const [index, rawColor] of colors.entries()) {
		if (!rawColor || typeof rawColor !== 'object') {
			continue;
		}
		const label = `${colorsPath} 的 colors[${index}]（${rawColor.label || rawColor.id}）`;
		const primary = rawColor.primary || rawColor.selected;
		const indicator = rawColor.indicator || primary;
		if (!isColorValue(indicator)) {
			errors.push(`${label} 的 indicator 不是合法颜色`);
		} else if (
			isColorValue(primary) &&
			contrastOn(primary, surfaces.light) < NEAR_WHITE_RATIO &&
			contrastOn(indicator, surfaces.light) < MIN_INDICATOR_CONTRAST
		) {
			// 近白主色（如浅色方案）不能继续兼任指示色，否则顶栏导航条、选中菜单等在浅色面上不可见
			const ratio = contrastOn(indicator, surfaces.light);
			errors.push(
				`${label} 的主色 ${primary} 在 ${surfaces.light} 上几乎不可见，指示色 ${indicator} 对比度仅 ${ratio.toFixed(2)}:1，低于 ${MIN_INDICATOR_CONTRAST}:1`
			);
		}
		for (const target of LAYOUT_TARGETS) {
			const group = rawColor[target];
			if (!group || typeof group !== 'object') {
				continue;
			}
			for (const variant of ['light', 'dark']) {
				const surface = variant === 'light' ? surfaces.light : surfaces.dark;
				const variantGroup = group[variant];
				if (!variantGroup || typeof variantGroup !== 'object') {
					errors.push(`${label} 的 ${target}.${variant} 缺少文字色配置`);
					continue;
				}
				for (const field of LAYOUT_TEXT_FIELDS[target]) {
					const text = variantGroup[field];
					if (!isColorValue(text)) {
						errors.push(`${label} 的 ${target}.${variant}.${field} 不是合法颜色`);
						continue;
					}
					const ratio = contrastOn(text, surface);
					if (ratio < MIN_VARIANT_TEXT_CONTRAST) {
						errors.push(
							`${label} 的 ${target}.${variant}.${field} 在 ${surface} 上对比度仅 ${ratio.toFixed(2)}:1，低于 ${MIN_VARIANT_TEXT_CONTRAST}:1`
						);
					}
				}
			}
		}
	}
}
