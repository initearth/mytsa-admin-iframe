import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateColorContrast } from '../scripts/lib/validate.mjs';
import {
	auditThemeContrast,
	findContrastIssues,
	TEXT_MIN,
	INDICATOR_MIN,
} from '../scripts/lib/theme-audit.mjs';

const root = new URL('../', import.meta.url);

const colors = JSON.parse(await readFile(new URL('src/api/colors.json', root), 'utf8'));
const config = JSON.parse(await readFile(new URL('src/api/mytsa.config.json', root), 'utf8'));
const layouts = JSON.parse(await readFile(new URL('src/api/layouts.json', root), 'utf8'));
const skins = JSON.parse(await readFile(new URL('src/api/skins.json', root), 'utf8'));
const fallback = JSON.parse(await readFile(new URL('src/api/colors.fallback.json', root), 'utf8'));
const themeSource = await readFile(new URL('src/component/mytsa/module/theme.js', root), 'utf8');
const themeColorSource = await readFile(
	new URL('src/component/mytsa/module/themeColor.js', root),
	'utf8'
);

// 体检直接驱动真实主题引擎，结果与浏览器渲染同源
const entries = await auditThemeContrast({
	themeSource,
	themeColorSource,
	config,
	colors,
	layouts,
	skins,
	fallback,
});

function pick(key) {
	const [scheme, region, variant] = key.split('|');
	const group = entries.filter(
		(item) => item.schemeId === scheme && item.region === region && item.variant === variant
	);
	assert.ok(group.length, `未找到体检条目：${key}`);
	return group;
}

describe('配色方案对比度校验', () => {
	it('现有配色方案通过亮/暗文字组下限', () => {
		const errors = [];
		validateColorContrast(colors, 'api/colors.json', errors);
		assert.deepEqual(errors, [], errors.join('；'));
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

	it('白色方案的指示色写成主色时立即报错', () => {
		const broken = JSON.parse(JSON.stringify(colors));
		broken[0].indicator = broken[0].primary;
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

describe('配色方案对比度体检快照', () => {
	it('引擎写出的文字、指示色与顶栏开关全部达标', () => {
		const issues = findContrastIssues(entries);
		const detail = issues
			.map(
				(item) =>
					`${item.schemeLabel}/${item.region}.${item.field}/${item.variant}` +
					` 文字 ${item.textRatio.toFixed(2)}:1` +
					(item.indicatorRatio === null
						? ''
						: `，指示色 ${item.indicatorRatio.toFixed(2)}:1`)
			)
			.join('；');
		assert.equal(issues.length, 0, `以下组合未达标：${detail}`);
	});

	it('体检覆盖全部配色方案与三种布局预设', () => {
		const schemes = new Set(entries.map((item) => item.schemeId));
		const variants = new Set(entries.map((item) => item.variant));
		assert.equal(schemes.size, colors.length);
		assert.deepEqual([...variants].sort(), ['current', 'dark', 'light']);
	});

	it('白色方案的指示色与品牌表面色分离', () => {
		const white = pick('0|side|current');
		assert.equal(white[0].indicator, '#050505');
		assert.notEqual(white[0].indicator, white[0].surface);
	});

	it('暗色布局预设的文字取方案 dark 配置而不是主色', () => {
		const scheme = colors.find((item) => item.id === '1');
		const dark = pick('1|side|dark');
		assert.equal(dark[0].text, scheme.side.dark.text);
		assert.notEqual(dark[0].text, scheme.primary);
	});

	it('主色表面的文字按表面对比度解析，亮主色不再压半透明白字', () => {
		const bright = pick('3|side|current');
		const scheme = colors.find((item) => item.id === '3');
		assert.notEqual(bright[0].text, scheme.side.text);
		assert.ok(bright[0].textRatio >= TEXT_MIN);
		assert.ok(bright[0].indicatorRatio >= INDICATOR_MIN);
	});

	it('标签栏普通态与选中态保持层级差', () => {
		for (const scheme of colors) {
			const tabs = pick(`${scheme.id}|tabs|current`);
			const text = tabs.find((item) => item.field === 'tab-text');
			const checked = tabs.find((item) => item.field === 'tab-checked');
			assert.ok(
				checked.textRatio > text.textRatio,
				`${scheme.label} 的选中标签没有比普通标签更突出`
			);
		}
	});

	it('顶栏开关在三种顶栏表面上都可见', () => {
		for (const scheme of colors) {
			for (const variant of ['current', 'light', 'dark']) {
				const group = pick(`${scheme.id}|switch|${variant}`);
				for (const field of ['switch-fg', 'switch-thumb', 'switch-border']) {
					const entry = group.find((item) => item.field === field);
					assert.ok(
						entry.textRatio >= INDICATOR_MIN,
						`${scheme.label} 的${field} 在${variant}顶栏上只有 ${entry.textRatio.toFixed(2)}:1`
					);
				}
				for (const field of ['switch-fg-on', 'switch-thumb-on']) {
					const entry = group.find((item) => item.field === field);
					assert.ok(
						entry.textRatio >= INDICATOR_MIN,
						`${scheme.label} 的${field} 在${variant}顶栏上只有 ${entry.textRatio.toFixed(2)}:1`
					);
				}
			}
		}
	});

	it('亮色顶栏上的开关不再沿用白色配色', () => {
		const light = pick('3|switch|light');
		const fg = light.find((item) => item.field === 'switch-fg');
		const thumb = light.find((item) => item.field === 'switch-thumb');
		assert.doesNotMatch(fg.text, /255,\s*255,\s*255/);
		assert.doesNotMatch(thumb.text, /255,\s*255,\s*255/);
		assert.ok(fg.textRatio >= INDICATOR_MIN);
	});
});
