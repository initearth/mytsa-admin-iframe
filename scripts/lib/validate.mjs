import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { walk, exists, shownPath } from './fs-utils.mjs';

export { walk, exists, shownPath };

// 外部链接、锚点、脚本协议等无需校验
export const SKIP_PATTERN = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

// CSS url() 中的变量与模板占位符无需校验
export const SKIP_URL_PATTERN = /^(?:var\(|\$\{)/i;

export const SCHEME_FIELDS = ['id', 'label'];

export const SCHEME_COLOR_FIELDS = ['side', 'selected', 'logo', 'header', 'headerText', 'tab'];
export const SCHEME_META_FIELDS = [
	'name',
	'title',
	'color',
	'maskColor',
	'headerBg',
	'sidebarBg',
	'cardBg',
	'defaultLayout',
];
export const SCHEME_DARK_FIELDS = ['color', 'maskColor', 'headerBg', 'sidebarBg', 'cardBg'];
export const SKIN_FIELDS = ['id', 'label', 'src'];
export const SKIN_OPACITY_KEYS = ['side', 'header', 'body', 'iframe'];

// 将分组 colors.json 展开为校验使用的扁平结构，同时兼容旧版扁平配置。
export function expandColor(color) {
	if (!color) return color;
	if (typeof color.side === 'string') return color;

	const global = color.global || {};
	const header = color.header || {};
	const tabs = color.tabs || {};
	const side = color.side || {};
	const body = color.body || {};
	const dark = color.dark || color.darkConfig || {};

	return {
		...color,
		side: side.bg,
		selected: global.selected,
		logo: side.logo,
		header: header.bg,
		headerText: header.text,
		tab: tabs.bg,
		body: body.bg,
		shades: global.shades,
		color: global.color,
		maskColor: global.maskColor,
		headerBg: header.skinBg,
		sidebarBg: side.skinBg,
		cardBg: body.cardBg,
		darkConfig: dark,
		defaultLayout: global.defaultLayout,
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
		if (!color.id || !color.selected) {
			errors.push(`${colorsPath} 的 colors[${index}] 缺少 id 或 selected`);
		}
		for (const field of SCHEME_COLOR_FIELDS) {
			if (typeof color[field] !== 'string' || !color[field]) {
				errors.push(`${colorsPath} 的 colors[${index}] 缺少 ${field}`);
			}
		}
		for (const field of SCHEME_META_FIELDS) {
			if (typeof color[field] !== 'string' || !color[field]) {
				errors.push(`${colorsPath} 的 colors[${index}] 缺少 ${field}`);
			}
		}
		if (!color.darkConfig || typeof color.darkConfig !== 'object') {
			errors.push(`${colorsPath} 的 colors[${index}] 缺少 darkConfig`);
		} else {
			for (const field of SCHEME_DARK_FIELDS) {
				if (typeof color.darkConfig[field] !== 'string' || !color.darkConfig[field]) {
					errors.push(`${colorsPath} 的 colors[${index}] 缺少 darkConfig.${field}`);
				}
			}
		}
		if (
			color.shades !== undefined &&
			(!Array.isArray(color.shades) ||
				color.shades.some((value) => typeof value !== 'string'))
		) {
			errors.push(`${colorsPath} 的 colors[${index}] 的 shades 应为颜色字符串数组`);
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
		errors.push(`${opacityPath} 应为数字或包含 side/header/body/iframe 的对象`);
		return;
	}
	for (const key of SKIN_OPACITY_KEYS) {
		const item = value[key];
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

export function validateDarkConfig(dark, darkPath, errors) {
	if (!dark || typeof dark !== 'object' || Array.isArray(dark)) {
		errors.push(`${darkPath} 的暗色配置必须是对象`);
		return;
	}
	for (const field of ['side', 'header', 'tab', 'logo', 'selected', 'headerText']) {
		if (typeof dark[field] !== 'string' || !/^#[0-9a-f]{3,8}$/i.test(dark[field])) {
			errors.push(`${darkPath}.${field} 不是颜色值`);
		}
	}
	if (
		!Array.isArray(dark.shades) ||
		dark.shades.length === 0 ||
		dark.shades.some((value) => typeof value !== 'string')
	) {
		errors.push(`${darkPath}.shades 应为非空颜色字符串数组`);
	}
}

export function validateThemeConfig(config, configPath, errors) {
	if (!config.menu || typeof config.menu !== 'object') {
		errors.push(`${configPath} 缺少 menu 配置`);
	}
	if (!config.theme || typeof config.theme !== 'object') {
		errors.push(`${configPath} 缺少 theme 配置`);
	}
	if (Array.isArray(config.colors)) {
		validateColorList(config.colors, configPath, errors, config.theme.defaultColor);
	} else if (!config.colors || typeof config.colors.data !== 'string' || !config.colors.data) {
		errors.push(`${configPath} 的 colors.data 必须指向配色数据文件`);
	}

	const theme = config.theme || {};
	if (Array.isArray(theme.skins)) {
		validateSkinList(theme.skins, configPath, errors);
	} else if (!theme.skins || typeof theme.skins.data !== 'string' || !theme.skins.data) {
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

	const dark = theme.dark;
	const darkIsSource =
		dark &&
		typeof dark === 'object' &&
		!Array.isArray(dark) &&
		(typeof dark.data === 'string' || typeof dark.url === 'string');
	if (!darkIsSource) {
		validateDarkConfig(dark, `${configPath} 的 theme.dark`, errors);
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
