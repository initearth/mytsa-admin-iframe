import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { contrastOn } from '../scripts/lib/color.mjs';
import { getNeutralSurfaces, validateColorContrast } from '../scripts/lib/validate.mjs';
import { runThemeModule, createThemeStorage } from '../scripts/lib/theme-runtime.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

const colors = JSON.parse(await read('src/api/colors.json'));
const config = JSON.parse(await read('src/api/mytsa.config.json'));
const layouts = JSON.parse(await read('src/api/layouts.json'));
const skins = JSON.parse(await read('src/api/skins.json'));
const fallback = JSON.parse(await read('src/api/colors.fallback.json'));
const themeSource = await read('src/component/mytsa/module/theme.js');
const themeColorSource = await read('src/component/mytsa/module/themeColor.js');

const data = {
	'api/colors.json': colors,
	'api/layouts.json': layouts,
	'api/skins.json': skins,
	'api/colors.fallback.json': fallback,
};

const scope = `mytsa:${config.site.scope}`;

async function runTheme(schemeId, preset) {
	const fields = { 'theme-color': schemeId };
	if (preset) {
		for (const target of ['side', 'header', 'tabs', 'logo']) {
			fields[`theme-layout-${target}`] = preset;
		}
	}
	const { vars } = await runThemeModule({
		themeSource,
		themeColorSource,
		config,
		data,
		storage: createThemeStorage(scope, fields),
	});
	return vars;
}

describe('配色方案对比度校验', () => {
	it('现有配色方案通过亮/暗文字组下限', () => {
		const errors = [];
		validateColorContrast(colors, 'api/colors.json', errors, layouts);
		assert.deepEqual(errors, [], errors.join('；'));
	});

	it('中性表面从 layouts.json 读取，与预设底色保持一致', () => {
		const surfaces = getNeutralSurfaces(layouts);
		assert.equal(surfaces.light, layouts.side.find((item) => item.value === 'light').bg);
		assert.equal(surfaces.dark, layouts.side.find((item) => item.value === 'dark').bg);
		const custom = JSON.parse(JSON.stringify(layouts));
		custom.side.find((item) => item.value === 'light').bg = '#F0F0F0';
		assert.equal(getNeutralSurfaces(custom).light, '#F0F0F0');
	});

	it('亮色文字组写白底时立即报错', () => {
		const broken = JSON.parse(JSON.stringify(colors));
		broken[0].side.light.text = 'rgba(255, 255, 255, 0.8)';
		const errors = [];
		validateColorContrast(broken, 'api/colors.json', errors);
		assert.ok(errors.some((item) => item.includes('side.light.text')));
	});

	it('暗色文字组写黑底时立即报错', () => {
		const broken = JSON.parse(JSON.stringify(colors));
		broken[0].header.dark.text = 'rgba(0, 0, 0, 0.8)';
		const errors = [];
		validateColorContrast(broken, 'api/colors.json', errors);
		assert.ok(errors.some((item) => item.includes('header.dark.text')));
	});

	it('近白主色把主色兼任指示色时立即报错', () => {
		const broken = JSON.parse(JSON.stringify(colors));
		const nearWhite = JSON.parse(JSON.stringify(broken[0]));
		nearWhite.primary = '#F4F6F8';
		nearWhite.indicator = '#F4F6F8';
		broken.push(nearWhite);
		const errors = [];
		validateColorContrast(broken, 'api/colors.json', errors);
		assert.ok(errors.some((item) => item.includes('指示色')));
	});

	it('指示色不是合法颜色时立即报错', () => {
		const broken = JSON.parse(JSON.stringify(colors));
		broken[3].indicator = 'not-a-color';
		const errors = [];
		validateColorContrast(broken, 'api/colors.json', errors);
		assert.ok(errors.some((item) => item.includes('indicator')));
	});
});

describe('配色角色直接由 colors.json 写死', () => {
	it('五套彩色主色保持白字声明，不被运行时对比度逻辑改写', async () => {
		for (const id of ['2', '3', '4', '5', '6']) {
			const scheme = colors.find((item) => String(item.id) === id);
			const vars = await runTheme(id);
			assert.equal(vars['--tsa-side-text'], scheme.side.text, `${scheme.label} 侧栏文字`);
			assert.equal(
				vars['--tsa-side-menu-text'],
				scheme.side.menuText,
				`${scheme.label} 菜单文字`
			);
			assert.equal(vars['--tsa-header-text'], scheme.header.text, `${scheme.label} 顶栏文字`);
			assert.equal(vars['--tsa-tab-text'], scheme.tabs.text, `${scheme.label} 标签文字`);
			assert.equal(
				vars['--tsa-tab-checked'],
				scheme.tabs.checked,
				`${scheme.label} 选中标签`
			);
		}
	});

	it('区域指示色、面板指示色、开关配色与 roles 全部取配置值', async () => {
		for (const scheme of colors) {
			const vars = await runTheme(scheme.id, 'primary');
			assert.equal(vars['--tsa-indicator-side'], scheme.side.indicator);
			assert.equal(vars['--tsa-indicator-header'], scheme.header.indicator);
			assert.equal(vars['--tsa-indicator-tabs'], scheme.tabs.indicator);
			assert.equal(vars['--tsa-indicator-panel'], scheme.roles.indicatorPanel);
			assert.equal(vars['--tsa-selected-text'], scheme.roles.selectedText);
			assert.equal(vars['--tsa-selected-fg'], scheme.roles.selectedFg);
			assert.equal(vars['--tsa-text'], scheme.roles.contentText);
			assert.equal(vars['--tsa-header-switch-fg'], scheme.header.switch.fg);
			assert.equal(vars['--tsa-header-switch-border'], scheme.header.switch.border);
			assert.equal(vars['--tsa-header-switch-thumb'], scheme.header.switch.thumb);
			assert.equal(vars['--tsa-header-switch-on-bg'], scheme.header.switch.onBg);
		}
	});

	it('亮色/暗色布局预设的文字、指示色与顶栏开关分别取对应分组', async () => {
		const scheme = colors.find((item) => String(item.id) === '3');
		const light = await runTheme(scheme.id, 'light');
		assert.equal(light['--tsa-side-text'], scheme.side.light.text);
		assert.equal(light['--tsa-indicator-side'], scheme.side.light.indicator);
		assert.equal(light['--tsa-header-switch-fg'], scheme.header.switch.light.fg);
		assert.equal(light['--tsa-header-switch-thumb'], scheme.header.switch.light.thumb);

		const dark = await runTheme(scheme.id, 'dark');
		assert.equal(dark['--tsa-side-text'], scheme.side.dark.text);
		assert.equal(dark['--tsa-indicator-side'], scheme.side.dark.indicator);
		assert.equal(dark['--tsa-header-text'], scheme.header.dark.text);
		assert.equal(dark['--tsa-indicator-header'], scheme.header.dark.indicator);
		assert.equal(dark['--tsa-tab-checked'], scheme.tabs.dark.checked);
		assert.equal(dark['--tsa-indicator-tabs'], scheme.tabs.dark.indicator);
		assert.equal(dark['--tsa-header-switch-fg'], scheme.header.switch.dark.fg);
		assert.equal(dark['--tsa-header-switch-thumb'], scheme.header.switch.dark.thumb);
		assert.notEqual(dark['--tsa-side-text'], scheme.primary);
	});

	it('六套方案均非近白主色且顶层指示色取配置值', async () => {
		assert.equal(colors.length, 6);
		assert.ok(!colors.some((item) => String(item.label) === '浅'));
		for (const scheme of colors) {
			const vars = await runTheme(scheme.id);
			assert.equal(vars['--tsa-indicator'], scheme.indicator);
			assert.equal(vars['--global-selected-color'], scheme.primary);
		}
	});

	it('标签栏普通态与选中态保持层级差', async () => {
		for (const scheme of colors) {
			const vars = await runTheme(scheme.id);
			assert.ok(
				contrastOn(vars['--tsa-tab-checked'], vars['--tsa-tab']) >
					contrastOn(vars['--tsa-tab-text'], vars['--tsa-tab']),
				`${scheme.label} 的选中标签没有比普通标签更突出`
			);
		}
	});
});
