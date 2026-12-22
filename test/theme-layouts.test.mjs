import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateLayouts, LAYOUT_TARGETS } from '../scripts/lib/validate.mjs';

const layouts = JSON.parse(
	await readFile(new URL('../src/api/layouts.json', import.meta.url), 'utf8')
);
const colors = JSON.parse(
	await readFile(new URL('../src/api/colors.json', import.meta.url), 'utf8')
);

function collect(layoutsInput, colorsInput = colors) {
	const errors = [];
	validateLayouts(layoutsInput, 'api/layouts.json', errors, colorsInput);
	return errors;
}

describe('布局预设校验', () => {
	it('现有 layouts.json 通过全部规则', () => {
		assert.deepEqual(collect(layouts), []);
	});

	it('四个区域都必须存在且每区给出三个预设', () => {
		for (const target of LAYOUT_TARGETS) {
			assert.ok(Array.isArray(layouts[target]), `${target} 应为数组`);
			assert.equal(layouts[target].length, 3, `${target} 应有三个预设`);
			assert.deepEqual(
				layouts[target].map((item) => item.value),
				['light', 'dark', 'primary'],
				`${target} 的预设取值顺序不符`
			);
		}
	});

	it('缺少区域分组时报错', () => {
		const broken = { ...layouts };
		delete broken.tabs;
		const errors = collect(broken);
		assert.ok(errors.some((item) => item.includes('缺少 tabs 分组')));
	});

	it('预设取值非法时报错', () => {
		const broken = {
			...layouts,
			side: layouts.side.map((item, index) =>
				index === 0 ? { ...item, value: 'bright' } : item
			),
		};
		const errors = collect(broken);
		assert.ok(errors.some((item) => item.includes('value 只能是 light/dark/primary')));
	});

	it('预设缺少区域字段时报错', () => {
		const broken = {
			...layouts,
			header: layouts.header.map((item, index) =>
				index === 1 ? { ...item, hrefText: undefined } : item
			),
		};
		const errors = collect(broken);
		assert.ok(errors.some((item) => item.includes('缺少 hrefText')));
	});

	it('引用未登记的语义 token 时报错', () => {
		const broken = {
			...layouts,
			side: layouts.side.map((item, index) =>
				index === 0 ? { ...item, text: 'tsa-side-light-typo' } : item
			),
		};
		const errors = collect(broken);
		assert.ok(errors.some((item) => item.includes('受支持的语义 token')));
	});

	it('预设字段与配色方案四区字段不一致时报错', () => {
		const broken = {
			...layouts,
			tabs: layouts.tabs.map((item) => {
				const copy = { ...item };
				delete copy.checked;
				return copy;
			}),
		};
		const errors = collect(broken);
		assert.ok(errors.some((item) => item.includes('tabs 预设缺少字段：checked')));
	});

	it('残留 skinBg 或 target 时报错', () => {
		const broken = {
			...layouts,
			logo: layouts.logo.map((item) => ({ ...item, target: 'logo', skinBg: '#fff' })),
		};
		const errors = collect(broken);
		assert.ok(errors.some((item) => item.includes('不应重复写 target')));
		assert.ok(errors.some((item) => item.includes('不应再包含 skinBg')));
	});
});
