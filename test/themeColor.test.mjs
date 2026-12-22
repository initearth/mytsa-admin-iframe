import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/mytsa/module/themeColor.js', import.meta.url),
	'utf8'
);

function loadThemeColor() {
	const sandbox = {
		layui: {
			define(factory) {
				factory((name, value) => {
					sandbox.exported = value;
				});
			},
		},
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return sandbox.exported;
}

describe('themeColor 配色纯函数', () => {
	it('解析三位与六位十六进制颜色', () => {
		const color = loadThemeColor();

		assert.deepEqual(Array.from(color.parseRgb('#abc')), [170, 187, 204]);
		assert.deepEqual(Array.from(color.parseRgb('#1E90FF')), [30, 144, 255]);
		assert.equal(color.parseRgb('abcde'), null);
		assert.equal(color.parseRgb(''), null);
	});

	it('HSL 转十六进制主色相正确', () => {
		const color = loadThemeColor();

		assert.equal(color.hslToHex(0, 100, 50), '#FF0000');
		assert.equal(color.hslToHex(120, 100, 50), '#00FF00');
		assert.equal(color.hslToHex(240, 100, 50), '#0000FF');
	});

	it('按对比度选择黑/白文字并识别浅色', () => {
		const color = loadThemeColor();

		assert.equal(color.getReadableTextColor('#FFFFFF'), '#000000');
		assert.equal(color.getReadableTextColor('#000000'), '#FFFFFF');
		assert.equal(color.isLightColor('#FAFAFA'), true);
		assert.equal(color.isLightColor('#23292E'), false);
		assert.equal(color.isLightColor('invalid'), false);
	});

	it('暗底上的纯白文字归一化为 .8 白', () => {
		const color = loadThemeColor();

		assert.equal(color.normalizeDarkText('#fff', '#23292E'), color.DARK_TEXT.strong);
		assert.equal(color.normalizeDarkText('#fff', '#FAFAFA'), '#fff');
		assert.equal(color.getContrastText('#23292E'), color.DARK_TEXT.strong);
		assert.equal(color.getContrastText('#FAFAFA'), '#000000');
	});

	it('识别顶栏文字是深色还是浅色', () => {
		const color = loadThemeColor();

		assert.equal(color.isDarkHeaderText('#FFFFFF'), true);
		assert.equal(color.isDarkHeaderText('rgba(255, 255, 255, 0.8)'), true);
		assert.equal(color.isDarkHeaderText('#F6DCCE'), true);
		assert.equal(color.isDarkHeaderText('#333333'), false);
	});

	it('从主题色阶派生文字色且不使用纯黑白', () => {
		const color = loadThemeColor();
		const shades = ['#D1FAEA', '#8DF2C9', '#48EAA9', '#16B777', '#0D724A'];
		const darkText = color.getThemeTextColor('#FFFFFF', shades);
		const lightText = color.getThemeTextColor('#24262F', shades);
		const accentText = color.getThemeTextColor('#16B777', shades);

		for (const value of [darkText, lightText, accentText]) {
			assert.match(value, /^#[0-9a-f]{6}$/i);
			assert.doesNotMatch(value, /^#(?:ffffff|000000)$/i);
		}
		assert.ok(color.contrastRatio(darkText, '#FFFFFF') >= 4.5);
		assert.ok(color.contrastRatio(lightText, '#24262F') >= 4.5);
		assert.ok(color.contrastRatio(accentText, '#16B777') >= 4.5);
		assert.equal(color.getContrastText('#16B777', shades), accentText);
		assert.equal(color.normalizeDarkText('#FFFFFF', '#24262F', shades), lightText);
		assert.equal(color.withAlpha(darkText, 0.65), 'rgba(13, 114, 74, 0.65)');
	});

	it('强制浅色文字时中亮主色不再切成黑字', () => {
		const color = loadThemeColor();
		const shades = ['#DEECFF', '#8BBBFF', '#1677FF', '#125FCC', '#1A1A1A'];
		const forced = color.getContrastText('#1677FF', shades, true);

		assert.notEqual(forced, color.getContrastText('#1677FF', shades));
		assert.match(forced, /^#[0-9a-f]{6}$/i);
		assert.ok(color.relativeLuminance(forced) > color.relativeLuminance('#1677FF'));
		assert.equal(color.getContrastText('#1677FF'), color.getContrastText('#1677FF', [], false));
	});

	it('新旧颜色函数共用 WCAG 与 rgba 合成口径', () => {
		const color = loadThemeColor();

		assert.deepEqual(Array.from(color.parseRgb('rgba(30, 159, 255, 0.7)')), [30, 159, 255]);
		assert.equal(color.isLightColor('rgba(255, 255, 255, 0.7)'), true);
		assert.equal(color.isLightColor('rgba(26, 26, 26, 0.8)'), false);
		assert.equal(color.relativeLuminance('invalid'), 0);
		assert.ok(
			Math.abs(
				color.contrastRatio('rgba(255, 255, 255, 0.7)', '#1E9FFF') -
					color.contrastOnValue('rgba(255, 255, 255, 0.7)', '#1E9FFF')
			) < 0.0001
		);
	});

	it('模块不再导出随机配色函数', () => {
		const color = loadThemeColor();
		assert.equal(color.buildRandomPalette, undefined);
	});
});

describe('themeColor 颜色工具纯函数', () => {
	it('解析十六进制与 rgba 颜色', () => {
		const color = loadThemeColor();

		const solid = color.parseColorValue('#1E9FFF');
		assert.deepEqual(Array.from(solid.rgb), [30, 159, 255]);
		assert.equal(solid.alpha, 1);

		const faded = color.parseColorValue('rgba(255, 255, 255, 0.7)');
		assert.deepEqual(Array.from(faded.rgb), [255, 255, 255]);
		assert.equal(faded.alpha, 0.7);

		assert.equal(color.parseColorValue('not-a-color'), null);
		assert.equal(color.formatColorValue([30, 159, 255], 1), '#1E9FFF');
		assert.equal(color.formatColorValue([255, 255, 255], 0.7), 'rgba(255, 255, 255, 0.7)');
	});

	it('半透明前景先合成再比较对比度', () => {
		const color = loadThemeColor();

		const solid = color.contrastOnValue('#FFFFFF', '#1E9FFF');
		const faded = color.contrastOnValue('rgba(255, 255, 255, 0.7)', '#1E9FFF');
		assert.ok(faded < solid);
		assert.ok(Math.abs(color.contrastOnValue('#FFFFFF', '#1E9FFF') - solid) < 0.0001);
	});

	it('表面明暗按 WCAG 相对亮度判定', () => {
		const color = loadThemeColor();

		assert.equal(color.isLightSurface('#FAFAFA'), true);
		assert.equal(color.isLightSurface('#1E9FFF'), true);
		assert.equal(color.isLightSurface('#17171A'), false);
		assert.equal(color.isLightSurface('#2F363C'), false);
	});
});
