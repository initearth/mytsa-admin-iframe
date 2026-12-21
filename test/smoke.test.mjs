import { readFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	exists,
	walk,
	findMissingReferences,
	resolveThemeSource,
	validateThemeConfig,
	validateColorList,
	validateSkinList,
	validateRuntimeConfig,
	expandColor,
	collectLeafMenus,
	TSA_COLOR_FIELDS,
	TSA_META_FIELDS,
	TSA_SHADE_FIELDS,
	SKIN_OPACITY_KEYS,
} from '../scripts/lib/validate.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = resolve(__dirname, '..', 'src');
const COLOR_PATTERN = /^(?:#[0-9a-f]{3,8}|rgba?\([^)]+\))$/i;

function colorBrightness(value) {
	const rgba = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
	if (rgba) {
		return (Number(rgba[1]) + Number(rgba[2]) + Number(rgba[3])) / 3;
	}
	const hex = value.replace('#', '');
	const full = hex.length === 3 ? hex.replace(/./g, (char) => char + char) : hex;
	return (
		(parseInt(full.slice(0, 2), 16) +
			parseInt(full.slice(2, 4), 16) +
			parseInt(full.slice(4, 6), 16)) /
		3
	);
}

async function readJson(relPath) {
	return JSON.parse(await readFile(join(src, relPath), 'utf8'));
}

describe('菜单数据', () => {
	it('menu.json 中 id 全为字符串且唯一', async () => {
		const menu = await readJson('api/menu.json');
		const ids = [];
		const collect = (items) => {
			for (const item of items) {
				ids.push(item.id);
				assert.match(
					item.icon,
					/^layui-icon layui-icon-/,
					`菜单图标缺少 layui-icon 基础类：${item.id} -> ${item.icon}`
				);
				if (item.children) collect(item.children);
			}
		};
		collect(menu);

		for (const id of ids) {
			assert.equal(typeof id, 'string', `菜单 id 类型错误：${JSON.stringify(id)}`);
		}
		assert.equal(new Set(ids).size, ids.length, '存在重复的菜单 id');
	});

	it('叶子菜单字段完整且指向存在的页面', async () => {
		const menu = await readJson('api/menu.json');
		const leaves = collectLeafMenus(menu);
		assert.ok(leaves.length > 0, '未找到叶子菜单');

		for (const leaf of leaves) {
			assert.ok(leaf.title, `菜单缺少 title：${leaf.id}`);
			assert.ok(leaf.icon, `菜单缺少 icon：${leaf.id}`);
			assert.ok(leaf.href, `菜单缺少 href：${leaf.id}`);
			assert.ok(
				['_iframe', '_layer', '_blank'].includes(leaf.openType),
				`菜单 openType 非法：${leaf.id} -> ${leaf.openType}`
			);
			// href 允许携带查询参数（如同一页面的不同演示分组），存在性按页面路径判断
			const page = leaf.href.split(/[?#]/)[0];
			assert.ok(await exists(join(src, page)), `菜单指向的页面不存在：${leaf.href}`);
		}
	});

	it('菜单至少指向 3 个不同页面', async () => {
		const menu = await readJson('api/menu.json');
		const targets = new Set(collectLeafMenus(menu).map((leaf) => leaf.href));
		assert.ok(targets.size >= 3, `菜单只指向 ${targets.size} 个页面，示例覆盖不足`);
	});
});

describe('主题配置', () => {
	it('结构合法且主键、label 唯一', async () => {
		const config = await readJson('api/mytsa.config.json');
		const colors = (await readJson(resolveThemeSource(config, 'colors').data)).map(expandColor);
		const skins = await readJson(config.theme.skins.data);
		const errors = [];
		validateThemeConfig(config, 'api/mytsa.config.json', errors);
		validateColorList(
			colors,
			resolveThemeSource(config, 'colors').data,
			errors,
			config.theme.defaultColor
		);
		validateSkinList(skins, config.theme.skins.data, errors);
		validateRuntimeConfig(config, 'api/mytsa.config.json', errors);
		assert.deepEqual(errors, [], errors.join('\n'));
	});

	it('兼容旧版顶层 colors 配置', () => {
		const config = {
			menu: {},
			theme: {
				skins: { data: 'api/skins.json' },
				modes: [{ id: 'light', label: '浅色模式', mode: 'light' }],
			},
			colors: { data: 'api/colors.json' },
		};
		const errors = [];
		validateThemeConfig(config, 'api/mytsa.config.json', errors);
		assert.deepEqual(errors, [], errors.join('\n'));
	});

	it('主题模式仅 light/dark，配色方案含完整六色', async () => {
		const config = await readJson('api/mytsa.config.json');
		const colors = (await readJson(resolveThemeSource(config, 'colors').data)).map(expandColor);
		assert.equal(config.theme.colors.data, 'api/colors.json', '配色数据源应为 api/colors.json');
		const modes = config.theme.modes;
		assert.ok(Array.isArray(modes) && modes.length > 0, 'theme.modes 必须是非空数组');
		const modeIds = new Set(modes.map((mode) => String(mode.id)));
		for (const mode of modes) {
			assert.ok(mode.id && mode.label, `${mode.id} 缺少 id/label`);
			assert.ok(
				mode.mode === 'light' || mode.mode === 'dark',
				`${mode.id} 的 mode 只能是 light/dark`
			);
		}
		assert.ok(
			modeIds.has(String(config.theme.defaultMode)),
			`defaultMode=${config.theme.defaultMode} 未在 modes 中`
		);
		for (const color of colors) {
			for (const field of TSA_COLOR_FIELDS) {
				assert.match(color[field], COLOR_PATTERN, `${color.id} 的 ${field} 不是颜色值`);
			}
		}
	});

	it('皮肤数据已拆分为独立文件', async () => {
		const config = await readJson('api/mytsa.config.json');
		assert.equal(config.theme.skins.data, 'api/skins.json', '皮肤数据源应为 api/skins.json');
		assert.ok(!Array.isArray(config.theme.skins), '主配置不应内联皮肤数组');
		const skins = await readJson(config.theme.skins.data);
		assert.ok(Array.isArray(skins) && skins.length > 0, 'skins.json 必须是非空数组');
		const errors = [];
		validateSkinList(skins, config.theme.skins.data, errors);
		assert.deepEqual(errors, [], errors.join('\n'));
		assert.ok(
			skins.every(
				(skin) =>
					skin.opacity &&
					typeof skin.opacity === 'object' &&
					SKIN_OPACITY_KEYS.every(
						(key) =>
							typeof skin.opacity[key] === 'number' &&
							skin.opacity[key] >= 0 &&
							skin.opacity[key] <= 100
					) &&
					/^rgba\(/.test(skin.mask || '')
			),
			'皮肤应携带六区独立透明度与 rgba 蒙层'
		);
	});

	it('皮肤透明度兼容旧版数字写法', () => {
		const errors = [];
		validateSkinList(
			[
				{
					id: 'legacy',
					label: '旧皮肤',
					src: '/theme/skins/legacy/full.webp',
					opacity: 20,
					mask: 'rgba(0, 0, 0, 0.2)',
				},
			],
			'api/skins.json',
			errors
		);
		assert.deepEqual(errors, [], errors.join('\n'));
	});

	it('皮肤透明度兼容旧版四区对象写法', () => {
		const errors = [];
		validateSkinList(
			[
				{
					id: 'legacy',
					label: '旧皮肤',
					src: '/theme/skins/legacy/full.webp',
					opacity: { side: 15, header: 15, body: 15, iframe: 15 },
					mask: 'rgba(0, 0, 0, 0.15)',
				},
			],
			'api/skins.json',
			errors
		);
		assert.deepEqual(errors, [], errors.join('\n'));
	});

	it('主题色提供完整色阶', async () => {
		const config = await readJson('api/mytsa.config.json');
		const colors = (await readJson(resolveThemeSource(config, 'colors').data)).map(expandColor);
		for (const color of colors) {
			for (const field of ['primary', 'tab', 'header', 'headerText', 'tabChecked']) {
				assert.match(color[field], COLOR_PATTERN, `${color.id} 的 ${field} 不是颜色值`);
			}
			assert.doesNotMatch(
				color.headerText,
				/^#(?:fff(?:fff)?|000(?:000)?)$/i,
				`${color.id} 的 headerText 不应为纯黑或纯白`
			);
			assert.ok(Array.isArray(color.shades), `${color.id} 缺少 shades 色阶`);
			for (const value of color.shades) {
				assert.match(value, /^#[0-9a-f]{3,8}$/i, `${color.id} 的色阶值不是颜色值`);
			}
			for (const field of TSA_SHADE_FIELDS) {
				assert.match(
					color[field],
					/^#[0-9a-f]{6}$/i,
					`${color.id} 的 ${field} 不是六位色值`
				);
			}
			assert.match(color.accent, /^#[0-9a-f]{6}$/i, `${color.id} 的 accent 不是六位色值`);
			const inverted =
				'#' +
				[0, 2, 4]
					.map((i) =>
						(255 - parseInt(color.primary.slice(i + 1, i + 3), 16))
							.toString(16)
							.padStart(2, '0')
					)
					.join('');
			assert.equal(
				color.accent.toLowerCase(),
				inverted,
				`${color.id} 的 accent 不是 primary 的 RGB 反色`
			);
			for (const field of TSA_META_FIELDS) {
				assert.ok(
					typeof color[field] === 'string' && color[field],
					`${color.id} 缺少 ${field}`
				);
			}
		}
	});

	it('分组配色可展开为旧版扁平结构', async () => {
		const config = await readJson('api/mytsa.config.json');
		const colors = await readJson(resolveThemeSource(config, 'colors').data);
		const grouped = colors[0];
		const flat = expandColor(grouped);

		assert.equal(flat.side, grouped.side.bg);
		assert.equal(flat.sideText, grouped.side.text);
		assert.equal(flat.menuText, grouped.side.menuText);
		assert.equal(flat.hrefText, grouped.side.hrefText);
		assert.equal(flat.sideLightText, grouped.side.light.text);
		assert.equal(flat.sideLightMenuText, grouped.side.light.menuText);
		assert.equal(flat.sideLightHrefText, grouped.side.light.hrefText);
		assert.equal(flat.sideDarkText, grouped.side.dark.text);
		assert.equal(flat.sideDarkMenuText, grouped.side.dark.menuText);
		assert.equal(flat.sideDarkHrefText, grouped.side.dark.hrefText);
		assert.equal(flat.headerLightText, grouped.header.light.text);
		assert.equal(flat.headerLightHrefText, grouped.header.light.hrefText);
		assert.equal(flat.headerDarkText, grouped.header.dark.text);
		assert.equal(flat.headerDarkHrefText, grouped.header.dark.hrefText);
		assert.equal(flat.logoLightText, grouped.logo.light.text);
		assert.equal(flat.logoDarkText, grouped.logo.dark.text);
		assert.equal(flat.tabLightText, grouped.tabs.light.text);
		assert.equal(flat.tabLightChecked, grouped.tabs.light.checked);
		assert.equal(flat.tabDarkText, grouped.tabs.dark.text);
		assert.equal(flat.tabDarkChecked, grouped.tabs.dark.checked);
		assert.equal(flat.primary, grouped.primary);
		assert.equal(flat.selected, grouped.primary);
		assert.equal(flat.paletteBg, grouped.global.bg);
		assert.equal(flat.paletteText, grouped.global.text);
		assert.equal(flat.sidePrimary, grouped.primary);
		assert.equal(flat.headerPrimary, grouped.primary);
		assert.equal(flat.logoPrimary, grouped.primary);
		assert.equal(flat.tabPrimary, grouped.primary);
		assert.equal(flat.logo, grouped.logo.bg);
		assert.equal(flat.logoBg, grouped.logo.bg);
		assert.equal(flat.logoText, grouped.logo.text);
		assert.equal(flat.header, grouped.header.bg);
		assert.equal(flat.headerText, grouped.header.text);
		assert.equal(flat.headerHrefText, grouped.header.hrefText);
		assert.equal(flat.headerSwitchFg, grouped.header.switch.fg);
		assert.equal(flat.headerSwitchBorder, grouped.header.switch.border);
		assert.equal(flat.headerSwitchThumb, grouped.header.switch.thumb);
		assert.equal(flat.headerSwitchOnBg, grouped.header.switch.onBg);
		assert.equal(flat.tab, grouped.tabs.bg);
		assert.equal(flat.tabText, grouped.tabs.text);
		assert.equal(flat.tabChecked, grouped.tabs.checked);
		assert.equal(flat.body, grouped.body.bg);
		assert.equal(flat.shades, grouped.global.shades);

		const layouts = await readJson(resolveThemeSource(config, 'layouts').data);
		const primaryTabs = layouts.tabs.find((item) => item.value === 'primary');
		assert.equal(primaryTabs.bg, 'tsa-tabs', '主色标签栏预设未沿用配色方案 tabs.bg');
		assert.equal(primaryTabs.text, 'tsa-tabs-text', '主色标签栏预设未沿用配色方案 tabs.text');
		assert.equal(
			primaryTabs.checked,
			'tsa-tabs-checked',
			'主色标签栏预设未沿用配色方案 tabs.checked'
		);
		assert.ok(
			Object.values(layouts).every((items) =>
				items.every(
					(item) => !('target' in item) && !('skinBg' in item) && item.bg && item.text
				)
			),
			'布局预设应写全 bg/text，不应再写 skinBg 或 target'
		);
		const lightSide = layouts.side.find((item) => item.value === 'light');
		const darkSide = layouts.side.find((item) => item.value === 'dark');
		const primarySide = layouts.side.find((item) => item.value === 'primary');
		assert.equal(lightSide.text, 'tsa-side-light-text', '亮色侧栏未取亮色文字 token');
		assert.equal(
			lightSide.menuText,
			'tsa-side-light-menu-text',
			'亮色侧栏未取亮色菜单文字 token'
		);
		assert.equal(
			lightSide.hrefText,
			'tsa-side-light-href-text',
			'亮色侧栏未取亮色链接文字 token'
		);
		assert.equal(darkSide.text, 'tsa-side-dark-text', '暗色侧栏未取暗色文字 token');
		assert.equal(
			darkSide.menuText,
			'tsa-side-dark-menu-text',
			'暗色侧栏未取暗色菜单文字 token'
		);
		assert.equal(
			darkSide.hrefText,
			'tsa-side-dark-href-text',
			'暗色侧栏未取暗色链接文字 token'
		);
		assert.equal(
			primarySide.menuText,
			'tsa-side-menu-text',
			'主色侧栏未沿用当前方案 menuText token'
		);
		assert.equal(
			primarySide.hrefText,
			'tsa-side-href-text',
			'主色侧栏未沿用当前方案 hrefText token'
		);
		assert.equal(
			layouts.header.find((item) => item.value === 'light').text,
			'tsa-header-light-text',
			'亮色顶栏未取亮色文字 token'
		);
		assert.equal(
			layouts.header.find((item) => item.value === 'light').hrefText,
			'tsa-header-light-href-text',
			'亮色顶栏未取亮色链接文字 token'
		);
		assert.equal(
			layouts.header.find((item) => item.value === 'dark').text,
			'tsa-header-dark-text',
			'暗色顶栏未取暗色文字 token'
		);
		assert.equal(
			layouts.header.find((item) => item.value === 'dark').hrefText,
			'tsa-header-dark-href-text',
			'暗色顶栏未取暗色链接文字 token'
		);
		assert.equal(
			layouts.header.find((item) => item.value === 'primary').text,
			'tsa-header-text',
			'主色顶栏未沿用当前方案文字 token'
		);
		assert.ok(
			layouts.header.every((item) => item.hrefText),
			'顶栏预设应写 hrefText token'
		);
		const lightTabs = layouts.tabs.find((item) => item.value === 'light');
		const darkTabs = layouts.tabs.find((item) => item.value === 'dark');
		assert.equal(lightTabs.text, 'tsa-tabs-light-text', '亮色标签栏未取亮色文字 token');
		assert.equal(
			lightTabs.checked,
			'tsa-tabs-light-checked',
			'亮色标签栏未取亮色选中文字 token'
		);
		assert.equal(darkTabs.text, 'tsa-tabs-dark-text', '暗色标签栏未取暗色文字 token');
		assert.equal(darkTabs.checked, 'tsa-tabs-dark-checked', '暗色标签栏未取暗色选中文字 token');
		const lightLogo = layouts.logo.find((item) => item.value === 'light');
		const darkLogo = layouts.logo.find((item) => item.value === 'dark');
		assert.equal(lightLogo.text, 'tsa-logo-light-text', '亮色 LOGO 未取亮色文字 token');
		assert.equal(darkLogo.text, 'tsa-logo-dark-text', '暗色 LOGO 未取暗色文字 token');
		assert.equal(
			layouts.side.find((item) => item.value === 'primary').bg,
			'tsa-side',
			'主色侧栏预设未使用 tsa-side token'
		);

		for (const color of colors) {
			assert.ok(color.primary, `${color.id} 的 primary 缺失`);
			assert.ok(!('primary' in color.global), `${color.id} 的 global 不应再写 primary`);
			assert.match(color.global.bg, COLOR_PATTERN, `${color.id} 的 global.bg 不是颜色值`);
			assert.match(color.global.text, COLOR_PATTERN, `${color.id} 的 global.text 不是颜色值`);
			for (const area of ['header', 'logo', 'tabs', 'side']) {
				const group = color[area];
				assert.ok(!('primary' in group), `${color.id} 的 ${area} 不应再写 primary`);
				assert.ok(group.bg, `${color.id} 的 ${area}.bg 缺失`);
				assert.ok(group.text, `${color.id} 的 ${area}.text 缺失`);
				assert.ok(!('skinBg' in group), `${color.id} 的 ${area} 不应再写 skinBg`);
			}
			assert.ok(color.header.hrefText, `${color.id} 的 header.hrefText 缺失`);
			assert.ok(color.tabs.checked, `${color.id} 的 tabs.checked 缺失`);
			assert.match(
				color.tabs.checked,
				COLOR_PATTERN,
				`${color.id} 的 tabs.checked 不是颜色值`
			);
			for (const variant of ['light', 'dark']) {
				for (const field of ['text', 'menuText', 'hrefText']) {
					assert.match(
						color.side[variant][field],
						COLOR_PATTERN,
						`${color.id} 的 side.${variant}.${field} 不是颜色值`
					);
				}
				for (const field of ['text', 'hrefText']) {
					assert.match(
						color.header[variant][field],
						COLOR_PATTERN,
						`${color.id} 的 header.${variant}.${field} 不是颜色值`
					);
				}
				assert.match(
					color.logo[variant].text,
					COLOR_PATTERN,
					`${color.id} 的 logo.${variant}.text 不是颜色值`
				);
				for (const field of ['text', 'checked']) {
					assert.match(
						color.tabs[variant][field],
						COLOR_PATTERN,
						`${color.id} 的 tabs.${variant}.${field} 不是颜色值`
					);
				}
			}
			assert.ok(
				colorBrightness(color.side.light.text) < 160,
				`${color.id} 的 side.light 文字色应为深色，避免亮底白字`
			);
			assert.ok(
				colorBrightness(color.side.dark.text) > 160,
				`${color.id} 的 side.dark 文字色应为浅色，避免暗底黑字`
			);
			assert.ok(
				colorBrightness(color.header.light.text) < 160,
				`${color.id} 的 header.light 文字色应为深色，避免亮底白字`
			);
			assert.ok(
				colorBrightness(color.header.dark.text) > 160,
				`${color.id} 的 header.dark 文字色应为浅色，避免暗底黑字`
			);
			assert.ok(
				colorBrightness(color.logo.light.text) < 160,
				`${color.id} 的 logo.light 文字色应为深色，避免亮底白字`
			);
			assert.ok(
				colorBrightness(color.logo.dark.text) > 160,
				`${color.id} 的 logo.dark 文字色应为浅色，避免暗底黑字`
			);
			assert.ok(
				colorBrightness(color.tabs.light.text) < 160,
				`${color.id} 的 tabs.light 文字色应为深色，避免亮底白字`
			);
			assert.ok(
				colorBrightness(color.tabs.dark.text) > 160,
				`${color.id} 的 tabs.dark 文字色应为浅色，避免暗底黑字`
			);
		}

		const legacy = {
			id: 'legacy',
			side: '#ffffff',
			selected: '#000000',
			logo: '#ffffff',
			header: '#ffffff',
			headerText: '#141414',
			tab: '#ffffff',
			body: '#f7f7f9',
			shades: [],
		};
		assert.strictEqual(expandColor(legacy), legacy, '旧扁平配置应原样返回');
	});

	it('兜底配色与默认方案一致', async () => {
		const config = await readJson('api/mytsa.config.json');
		const colors = await readJson(resolveThemeSource(config, 'colors').data);
		const fallback = await readJson('api/colors.fallback.json');

		assert.deepStrictEqual(
			fallback.colors,
			[colors.find((color) => String(color.id) === String(config.theme.defaultColor))],
			'兜底配色应与 colors.json 默认方案一致'
		);
		assert.equal(fallback.defaults.side, '#23292E', '默认侧栏色应写入兜底配置');
		assert.equal(fallback.defaults.header, '#FAFAFA', '默认顶栏色应写入兜底配置');
		const errors = [];
		validateColorList(
			fallback.colors,
			'api/colors.fallback.json',
			errors,
			config.theme.defaultColor
		);
		assert.deepStrictEqual(errors, [], `兜底配色校验失败：${errors.join('；')}`);
	});

	it('主色统一来自顶层 primary', async () => {
		const config = await readJson('api/mytsa.config.json');
		const colors = await readJson(resolveThemeSource(config, 'colors').data);
		const grouped = JSON.parse(JSON.stringify(colors[0]));
		grouped.primary = '#000000';

		const flat = expandColor(grouped);
		assert.equal(flat.primary, '#000000');
		assert.equal(flat.selected, '#000000');
		assert.equal(flat.sidePrimary, '#000000');
		assert.equal(flat.headerPrimary, '#000000');
		assert.equal(flat.logoPrimary, '#000000');
		assert.equal(flat.tabPrimary, '#000000');

		delete grouped.primary;
		grouped.global.primary = '#123456';
		assert.equal(expandColor(grouped).primary, '#123456', '旧配置应回退到 global.primary');

		delete grouped.global.primary;
		grouped.global.selected = '#654321';
		assert.equal(expandColor(grouped).primary, '#654321', '旧配置应回退到 global.selected');
	});

	it('首页标签指向存在的页面', async () => {
		const config = await readJson('api/mytsa.config.json');
		assert.ok(
			await exists(join(src, config.tab.index.href)),
			`tab.index.href 不存在：${config.tab.index.href}`
		);
	});
});

describe('HTML 页面', () => {
	it('页面具备 doctype、lang、title 与 viewport', async () => {
		const files = (await walk(src)).filter((file) => extname(file) === '.html');
		assert.ok(files.length > 0, '未找到 HTML 页面');

		for (const file of files) {
			const html = await readFile(file, 'utf8');
			const shown = relative(src, file).replace(/\\/g, '/');
			assert.match(html, /<!doctype html>/i, `${shown} 缺少 doctype`);
			assert.match(html, /<html[^>]+lang=/i, `${shown} 缺少 lang`);
			assert.match(html, /<title>[^<]+<\/title>/i, `${shown} 缺少 title`);
			assert.match(html, /name="viewport"/i, `${shown} 缺少 viewport`);
		}
	});

	it('页面静态引用的资源都存在', async () => {
		const files = (await walk(src)).filter((file) => extname(file) === '.html');
		const errors = await findMissingReferences({ rootDir: src, files, kind: 'html' });
		assert.deepEqual(errors, [], errors.join('\n'));
	});
});
