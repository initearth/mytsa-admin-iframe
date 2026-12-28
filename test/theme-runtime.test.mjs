import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { expandColor } from '../scripts/lib/validate.mjs';
import { runThemeModule, createThemeStorage } from '../scripts/lib/theme-runtime.mjs';
import { computedStyle, parseStylesheet, resolveRootVariables } from '../scripts/lib/css-style.mjs';
import { contrastOn, relativeLuminance } from '../scripts/lib/color.mjs';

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

const data = {
	'api/colors.json': colors,
	'api/layouts.json': layouts,
	'api/skins.json': skins,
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
		const scheme = colors.find((item) => item.id === '1');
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
			storage: { 'mytsa:default:theme-color': '3' },
		});
		const scheme = colors.find((item) => item.id === '3');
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
		assert.equal(vars['--tsa-tab'], '#364248');
	});

	it('四区暗色预设按 LOGO < 侧栏 < 顶栏 < 标签栏 提亮', async () => {
		const { vars } = await runTheme({
			storage: {
				'mytsa:default:theme-layout-side': 'dark',
				'mytsa:default:theme-layout-header': 'dark',
				'mytsa:default:theme-layout-tabs': 'dark',
				'mytsa:default:theme-layout-logo': 'dark',
			},
		});
		const surfaces = [
			vars['--tsa-logo'],
			vars['--tsa-side'],
			vars['--tsa-header'],
			vars['--tsa-tab'],
		];
		assert.equal(new Set(surfaces).size, 4, '四区暗色底色应各不相同');
		for (let i = 1; i < surfaces.length; i += 1) {
			assert.ok(
				relativeLuminance(surfaces[i]) > relativeLuminance(surfaces[i - 1]),
				`${surfaces[i]} 应比 ${surfaces[i - 1]} 更亮以形成层次`
			);
		}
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
		runtime.fire('click', '[data-select-color]', { 'data-select-color': '2' });
		const fields = JSON.parse(runtime.storage['mytsa:default:mytsa-theme'] || '{}');
		assert.equal(fields['theme-layout-side'], undefined);
		assert.equal(fields['theme-layout-logo'], undefined);
		assert.equal(fields['skin-background'], undefined);
		assert.equal(fields['theme-color'], '2');
	});

	it('内容组件透明度经会话键共享给 iframe 表面且不跟随框架主题', async () => {
		const { vars, storage } = await runTheme({
			storage: {
				'mytsa:default:skin-background': '01',
				'mytsa:default:skin-body-opacity': '20',
				'mytsa:default:skin-iframe-opacity': '60',
			},
		});
		assert.equal(vars['--skin-body-alpha'], '0.8');
		assert.equal(vars['--skin-alpha'], '0.4');
		assert.equal(JSON.parse(storage['mytsa-skin'] || '{}').alpha, '0.4');
	});

	it('默认深色方案的指示色与品牌表面色独立配置', async () => {
		const { vars } = await runTheme();
		const scheme = colors.find((item) => item.id === '1');
		assert.equal(vars['--global-selected-color'], scheme.primary);
		assert.equal(vars['--tsa-surface'], scheme.primary);
		assert.equal(vars['--tsa-indicator'], scheme.indicator);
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
		const lightScheme = colors.find((item) => item.id === '3');
		const light = await runTheme({
			storage: {
				'mytsa:default:theme-color': '3',
				'mytsa:default:theme-layout-side': 'light',
			},
		});
		assert.equal(light.vars['--tsa-indicator-side'], lightScheme.side.light.indicator);

		const dark = await runTheme({
			storage: {
				'mytsa:default:theme-color': '2',
				'mytsa:default:theme-layout-side': 'dark',
				'mytsa:default:theme-layout-header': 'dark',
			},
		});
		const scheme = colors.find((item) => item.id === '2');
		assert.equal(dark.vars['--tsa-indicator-side'], scheme.side.dark.indicator);
		assert.equal(dark.vars['--tsa-indicator-header'], scheme.header.dark.indicator);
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

	it('界面布局四区自定义色值覆盖默认底色并按底色明暗分流角色', async () => {
		const runtime = await runTheme({
			storage: {
				'mytsa:default:theme-layout-side': 'dark',
				'mytsa:default:theme-layout-header': 'dark',
				'mytsa:default:theme-layout-tabs': 'dark',
				'mytsa:default:theme-layout-logo': 'dark',
			},
		});
		assert.equal(runtime.fire('click', '.setting'), 1);
		const pickers = runtime.pickers.filter(
			(item) =>
				item.elem && item.elem.__attrs && item.elem.__attrs['data-layout-color-target']
		);
		assert.equal(pickers.length, 4);
		const pickerOf = (target) =>
			pickers.find((item) => item.elem.__attrs['data-layout-color-target'] === target);
		const scheme = colors.find((item) => item.id === '1');
		assert.equal(runtime.swatches.side, '#1B2226');
		assert.equal(runtime.swatches.header, '#283238');
		assert.equal(runtime.swatches.tabs, '#364248');
		assert.equal(runtime.swatches.logo, '#0F1316');
		pickerOf('side').change('#654321');
		assert.equal(runtime.swatches.side, '#654321');
		assert.equal(
			JSON.parse(runtime.storage['mytsa:default:mytsa-theme'] || '{}')[
				'theme-layout-color-side'
			],
			undefined
		);
		pickerOf('side').done('#123456');
		assert.equal(runtime.vars['--tsa-side'], '#123456');
		assert.equal(runtime.vars['--tsa-side-text'], scheme.side.dark.text);
		assert.equal(runtime.vars['--tsa-indicator-side'], scheme.side.dark.indicator);
		pickerOf('header').done('#F8FAFC');
		assert.equal(runtime.vars['--tsa-header'], '#F8FAFC');
		assert.equal(runtime.vars['--tsa-header-text'], scheme.header.light.text);
		assert.equal(runtime.vars['--tsa-header-switch-thumb'], scheme.header.switch.light.thumb);
		pickerOf('tabs').done('#1F2933');
		assert.equal(runtime.vars['--tsa-tab'], '#1F2933');
		assert.equal(runtime.vars['--tsa-tab-text'], scheme.tabs.dark.text);
		pickerOf('logo').done('#FFFFFF');
		assert.equal(runtime.vars['--tsa-logo'], '#FFFFFF');
		assert.equal(runtime.vars['--tsa-logo-text'], scheme.logo.light.text);
		const fields = JSON.parse(runtime.storage['mytsa:default:mytsa-theme'] || '{}');
		assert.equal(fields['theme-layout-color-side'], '#123456');
		assert.equal(fields['theme-layout-color-header'], '#F8FAFC');
		assert.equal(fields['theme-layout-color-tabs'], '#1F2933');
		assert.equal(fields['theme-layout-color-logo'], '#FFFFFF');
		assert.deepEqual(runtime.swatches, {
			side: '#123456',
			header: '#F8FAFC',
			tabs: '#1F2933',
			logo: '#FFFFFF',
		});
		const expectedText = {
			side: runtime.vars['--tsa-side-text'],
			header: runtime.vars['--tsa-header-text'],
			tabs: runtime.vars['--tsa-tab-text'],
			logo: runtime.vars['--tsa-logo-text'],
		};
		assert.deepEqual(runtime.labelColors, expectedText);
		assert.deepEqual(runtime.iconColors, expectedText);
	});

	it('切换配色方案保留四区自定义色值并按新方案刷新明暗角色', async () => {
		const runtime = await runTheme({
			storage: {
				'mytsa:default:theme-layout-color-side': '#123456',
			},
		});
		assert.equal(runtime.vars['--tsa-side'], '#123456');
		assert.equal(runtime.vars['--tsa-side-text'], colors[0].side.dark.text);
		runtime.fire('click', '[data-select-color]', { 'data-select-color': '2' });
		const fields = JSON.parse(runtime.storage['mytsa:default:mytsa-theme'] || '{}');
		assert.equal(fields['theme-layout-color-side'], '#123456');
		assert.equal(runtime.vars['--tsa-side'], '#123456');
		assert.equal(runtime.vars['--tsa-side-text'], colors[1].side.dark.text);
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
		for (const scheme of colors) {
			assert.deepStrictEqual(
				JSON.parse(JSON.stringify(expandColor(scheme))),
				JSON.parse(JSON.stringify(runtimeExpand(scheme))),
				`${scheme.label} 的展开结果在运行时与校验侧不一致`
			);
		}
	});
});
