import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');

// 第三方插件目录由页面按需动态注入，不参与引用检查
const THEME_EXCLUDE = ['theme/plugin/'];

// 已删除的死代码文件
const REMOVED_FILES = ['theme/admin/js/about.js', 'theme/extend/js/extend.js'];

async function walk(dir, acc = []) {
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			await walk(full, acc);
		} else {
			acc.push(full);
		}
	}
	return acc;
}

function label(file) {
	return relative(src, file).replace(/\\/g, '/');
}

describe('死代码守卫', () => {
	it('theme 目录下的脚本都被页面或源码引用', async () => {
		const files = await walk(src);
		const contents = new Map();
		for (const file of files) {
			// 只读文本文件，避免把图片等二进制也扫一遍
			if (!/\.(?:html?|js|mjs|cjs|css|json)$/i.test(file)) {
				continue;
			}
			contents.set(file, await readFile(file, 'utf8'));
		}

		const orphans = [];
		for (const file of files) {
			const path = label(file);
			if (!path.startsWith('theme/') || !path.endsWith('.js')) {
				continue;
			}
			if (THEME_EXCLUDE.some((prefix) => path.startsWith(prefix))) {
				continue;
			}
			const name = basename(file);
			const referenced = [...contents.entries()].some(
				([other, content]) => other !== file && content.includes(name)
			);
			if (!referenced) {
				orphans.push(path);
			}
		}

		assert.deepEqual(
			orphans,
			[],
			`以下脚本没有任何引用，应删除或接入页面：${orphans.join('、')}`
		);
	});

	it('已删除的死代码文件不再存在', async () => {
		for (const path of REMOVED_FILES) {
			assert.equal(
				await readFile(join(src, ...path.split('/')), 'utf8').then(
					() => true,
					() => false
				),
				false,
				`${path} 应保持删除状态`
			);
		}
	});
});
