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
	it('按 WCAG 相对亮度判断表面明暗（支持 hex / rgb / rgba）', () => {
		const color = loadThemeColor();

		assert.equal(color.isLightColor('#FAFAFA'), true);
		assert.equal(color.isLightColor('#1E9FFF'), true);
		assert.equal(color.isLightColor('#23292E'), false);
		assert.equal(color.isLightColor('rgba(255, 255, 255, 0.7)'), true);
		assert.equal(color.isLightColor('rgba(26, 26, 26, 0.8)'), false);
		assert.equal(color.isLightColor('invalid'), false);
		assert.deepEqual(Object.keys(color).sort(), [
			'isDarkHeaderText',
			'isLightColor',
			'withAlpha',
		]);
	});

	it('替换颜色 alpha 通道', () => {
		const color = loadThemeColor();

		assert.equal(color.withAlpha('#1E9FFF', 0.65), 'rgba(30, 159, 255, 0.65)');
		assert.equal(color.withAlpha('#1E9FFF', 1), '#1E9FFF');
		assert.equal(color.withAlpha('invalid', 0.5), 'invalid');
	});

	it('识别顶栏文字是深色还是浅色', () => {
		const color = loadThemeColor();

		assert.equal(color.isDarkHeaderText('#FFFFFF'), true);
		assert.equal(color.isDarkHeaderText('rgba(255, 255, 255, 0.8)'), true);
		assert.equal(color.isDarkHeaderText('#F6DCCE'), true);
		assert.equal(color.isDarkHeaderText('#333333'), false);
		assert.equal(color.isDarkHeaderText('rgba(0, 0, 0, 0.8)'), false);
	});
});
