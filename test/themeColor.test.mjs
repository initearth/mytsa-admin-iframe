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
		assert.equal(color.isDarkHeaderText('#333333'), false);
	});

	it('随机配色输出完整且格式正确', () => {
		const color = loadThemeColor();
		const palette = color.buildRandomPalette('#123456');
		const hex = /^#[0-9A-F]{6}$/;

		assert.match(palette.id, /^random-\d+$/);
		assert.equal(palette.label, '随机');
		['side', 'selected', 'logo', 'header', 'tab'].forEach((key) => {
			assert.match(palette[key], hex);
		});
		assert.match(palette.headerText, hex);
		assert.ok(palette.shades.length >= 4);
		palette.shades.forEach((shade) => assert.match(shade, hex));
	});
});
