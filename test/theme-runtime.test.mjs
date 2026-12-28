import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { expandColor } from '../scripts/lib/validate.mjs';
import { runThemeModule, createThemeStorage } from '../scripts/lib/theme-runtime.mjs';
import { computedStyle, parseStylesheet, resolveRootVariables } from '../scripts/lib/css-style.mjs';
import { contrastOn } from '../scripts/lib/color.mjs';

const root = new URL('../', import.meta.url);

const themeSource = await readFile(new URL('src/component/mytsa/module/theme.js', root), 'utf8');
const themeColorSource = await readFile(
	new URL('src/component/mytsa/module/themeColor.js', root),
	'utf8'
);
const config = JSON.parse(await readFile(new URL('src/api/mytsa.config.json', root), 'utf8'));
const colors = JSON.parse(await readFile(new URL('src/api/colors.json', root), 'utf8'));
const layouts = JSON.parse(await readFile(new URL('src/api/layouts.json', root), 'utf8'));
const skins = JSON.parse(await readFile(new URL('src/api/skins.json', root), 'utf8'));
const fallback = JSON.parse(await readFile(new URL('src/api/colors.fallback.json', root), 'utf8'));

const data = {
	'api/colors.json': colors,
	'api/layouts.json': layouts,
	'api/skins.json': skins,
	'api/colors.fallback.json': fallback,
};

async function runTheme(options = {}) {
	const { storage = {}, ...rest } = options;
	const fields = {};
	for (const [key, value] of Object.entries(storage)) {
		fields[key.replace(/^mytsa:default:/, '')] = value;
	}
	return runThemeModule({
		themeSource,
		themeColorSource,
		config,
		data,
		storage: createThemeStorage('mytsa:default', fields),
		...rest,
	});
}

describe('主题运行时桩', () => {
	it('默认方案下引擎写出与配色方案一致的变量', async () => {
		const { vars } = await runTheme();
		const scheme = colors.find((item) => item.id === '0');
		assert.equal(vars['--global-selected-color'], scheme.primary);
		assert.equal(vars['--tsa-side'], scheme.side.bg);
		assert.equal(vars['--tsa-side-text'], scheme.side.text);
		assert.equal(vars['--tsa-header'], scheme.header.bg);
		assert.equal(vars['--tsa-header-text'], scheme.header.text);
		assert.equal(vars['--tsa-tab'], scheme.tabs.bg);
		// 标签栏文字直接取配置声明值，不做运行时对比度改写
		assert.equal(vars['--tsa-tab-text'], scheme.tabs.text);
		assert.equal(vars['--tsa-logo'], scheme.logo.bg);
		assert.equal(vars['--global-color-1'], scheme.first);
		assert.equal(vars['--global-color-10'], scheme.tenth);
	});

	it('切换配色方案后四区取色跟随新方案', async () => {
		const { vars } = await runTheme({
			storage: { 'mytsa:default:theme-color': '1' },
		});
		const scheme = colors.find((item) => item.id === '1');
		assert.equal(vars['--global-selected-color'], scheme.primary);
		assert.equal(vars['--tsa-side'], scheme.side.bg);
		assert.equal(vars['--tsa-tab'], scheme.tabs.bg);
	});

	it('布局预设写入时按区域取值', async () => {
		const { vars } = await runTheme({
			storage: {
				'mytsa:default:theme-layout-side': 'light',
				'mytsa:default:theme-layout-header': 'light',
				'mytsa:default:theme-layout-logo': 'light',
				'mytsa:default:theme-layout-tabs': 'light',
			},
		});
		assert.equal(vars['--tsa-side'], '#FAFAFA');
		assert.equal(vars['--tsa-header'], '#FAFAFA');
		assert.equal(vars['--tsa-tab'], '#FAFAFA');
	});

	it('暗黑模式下标签栏默认切换为暗色底', async () => {
		const { vars } = await runTheme({ storage: { 'mytsa:default:theme-mode': 'dark' } });
		assert.equal(vars['--tsa-tab'], '#17171A');
	});

	it('切换配色方案会清除各区域的显式预设与背景皮肤', async () => {
		const runtime = await runTheme({
			storage: {
				'mytsa:default:theme-layout-side': 'dark',
				'mytsa:default:theme-layout-header': 'dark',
				'mytsa:default:theme-layout-logo': 'dark',
				'mytsa:default:theme-layout-tabs': 'dark',
				'mytsa:default:skin-background': '0',
			},
		});
		runtime.fire('click', '[data-select-color]', { 'data-select-color': '1' });
		const fields = JSON.parse(runtime.storage['mytsa:default:mytsa-theme'] || '{}');
		assert.equal(fields['theme-layout-side'], undefined);
		assert.equal(fields['theme-layout-logo'], undefined);
		assert.equal(fields['skin-background'], undefined);
		assert.equal(fields['theme-color'], '1');
	});

	it('白色方案的指示色与品牌表面色分离', async () => {
		const { vars } = await runTheme();
		const scheme = colors.find((item) => item.id === '0');
		assert.equal(vars['--global-selected-color'], scheme.primary);
		assert.equal(vars['--tsa-surface'], scheme.primary);
		assert.equal(vars['--tsa-indicator'], scheme.indicator);
		assert.notEqual(vars['--tsa-indicator'], vars['--global-selected-color']);
	});

	it('暗色布局预设的文字取方案 dark 文字色而不是主色', async () => {
		const { vars } = await runTheme({
			storage: {
				'mytsa:default:theme-color': '1',
				'mytsa:default:theme-layout-side': 'dark',
				'mytsa:default:theme-layout-header': 'dark',
				'mytsa:default:theme-layout-tabs': 'dark',
			},
		});
		const scheme = colors.find((item) => item.id === '1');
		assert.equal(vars['--tsa-side-text'], scheme.side.dark.text);
		assert.equal(vars['--tsa-side-menu-text'], scheme.side.dark.menuText);
		assert.equal(vars['--tsa-header-text'], scheme.header.dark.text);
		assert.equal(vars['--tsa-tab-text'], scheme.tabs.dark.text);
		assert.equal(vars['--tsa-tab-checked'], scheme.tabs.dark.checked);
		assert.notEqual(vars['--tsa-side-text'], scheme.primary);
	});

	it('指示色按承载表面的明暗解析', async () => {
		const light = await runTheme({
			storage: {
				'mytsa:default:theme-color': '0',
				'mytsa:default:theme-layout-side': 'light',
			},
		});
		assert.equal(light.vars['--tsa-indicator-side'], '#0B0907');

		const dark = await runTheme({
			storage: {
				'mytsa:default:theme-color': '1',
				'mytsa:default:theme-layout-side': 'dark',
				'mytsa:default:theme-layout-header': 'dark',
			},
		});
		const scheme = colors.find((item) => item.id === '1');
		assert.equal(dark.vars['--tsa-indicator-side'], scheme.side.dark.text);
		assert.equal(dark.vars['--tsa-indicator-header'], scheme.header.dark.text);
	});

	it('亮主色表面保持 colors.json 的白字声明，不做对比度改写', async () => {
		const { vars } = await runTheme({ storage: { 'mytsa:default:theme-color': '3' } });
		const scheme = colors.find((item) => item.id === '3');
		assert.equal(vars['--tsa-side-text'], scheme.side.text);
		assert.equal(vars['--tsa-header-text'], scheme.header.text);
		assert.equal(vars['--tsa-indicator-side'], scheme.side.indicator);
	});

	it('浅色表面上的指示色取 colors.json 的 light 分组配置', async () => {
		const { vars } = await runTheme({
			storage: {
				'mytsa:default:theme-color': '3',
				'mytsa:default:theme-layout-side': 'light',
				'mytsa:default:theme-layout-header': 'light',
			},
		});
		const scheme = colors.find((item) => item.id === '3');
		assert.equal(vars['--tsa-indicator-side'], scheme.side.light.indicator);
		assert.ok(contrastOn(vars['--tsa-indicator-side'], vars['--tsa-side']) >= 3);
	});

	it('标签栏普通态与选中态保持层级差', async () => {
		const { vars } = await runTheme({ storage: { 'mytsa:default:theme-color': '3' } });
		const text = contrastOn(vars['--tsa-tab-text'], vars['--tsa-tab']);
		const checked = contrastOn(vars['--tsa-tab-checked'], vars['--tsa-tab']);
		assert.ok(checked > text, '选中标签没有比普通标签更突出');
	});

	it('各方案的 LOGO 块文字在其表面上均达标', async () => {
		for (const scheme of colors) {
			const { vars } = await runTheme({
				storage: { 'mytsa:default:theme-color': scheme.id },
			});
			assert.ok(
				contrastOn(vars['--tsa-logo-text'], vars['--tsa-logo']) >= 4.5,
				`${scheme.label} 的 LOGO 文字在 LOGO 底色上不可读`
			);
		}
	});
});

describe('computed style 解析', () => {
	const css = `
		:root {
			--brand: #31bdec;
			--brand-text: var(--brand);
			--surface: #ffffff;
		}
		.demo .label { color: var(--brand-text); }
		.demo .label:hover { color: var(--missing, #24262f); }
		.demo .panel { background-color: color-mix(in srgb, var(--brand) 12%, transparent); }
		.demo .item { color: var(--brand) !important; }
		.demo .item { color: var(--surface); }
	`;
	const rules = parseStylesheet(css);
	const vars = resolveRootVariables(rules);

	it('解析 :root 自定义属性', () => {
		assert.equal(vars['--brand'], '#31bdec');
		assert.equal(vars['--surface'], '#ffffff');
	});

	it('解析 var() 链', () => {
		assert.equal(vars['--brand-text'], '#31bdec');
	});

	it('按选择器求最终生效值', () => {
		assert.equal(computedStyle(rules, '.demo .label', 'color', vars), '#31bdec');
	});

	it('变量缺失时回退到兜底值', () => {
		assert.equal(computedStyle(rules, '.demo .label:hover', 'color', vars), '#24262f');
	});

	it('未定义的属性返回 null', () => {
		assert.equal(computedStyle(rules, '.demo .label', 'border-color', vars), null);
		assert.equal(computedStyle(rules, '.demo .missing', 'color', vars), null);
	});

	it('!important 声明优先于后写的普通声明', () => {
		assert.equal(computedStyle(rules, '.demo .item', 'color', vars), '#31bdec');
	});

	it('color-mix 保留为可解析的颜色表达式', () => {
		const value = computedStyle(rules, '.demo .panel', 'background-color', vars);
		assert.equal(value, 'color-mix(in srgb, #31bdec 12%, transparent)');
	});
});

describe('expandColor 口径一致性', () => {
	it('运行时与校验侧展开结果一致', () => {
		const match = themeSource.match(/function expandColor\(color\) \{[\s\S]*?\n\t\t\}/);
		assert.ok(match, 'theme.js 未找到 expandColor');
		const runtimeExpand = vm.runInNewContext(`(${match[0]})`);
		for (const scheme of [...colors, ...fallback.colors]) {
			assert.deepStrictEqual(
				JSON.parse(JSON.stringify(expandColor(scheme))),
				JSON.parse(JSON.stringify(runtimeExpand(scheme))),
				`${scheme.label} 的展开结果在运行时与校验侧不一致`
			);
		}
	});
});
