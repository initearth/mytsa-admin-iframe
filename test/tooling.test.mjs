import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

async function readJson(relativePath) {
	return JSON.parse(await readFile(join(root, relativePath), 'utf8'));
}

describe('工程配置一致性', () => {
	it('npm test 使用发现式，不枚举测试文件', async () => {
		const pkg = await readJson('package.json');
		const script = pkg.scripts.test;
		const hardCoded = script.match(/[\w./-]*\.test\.mjs/g) || [];
		assert.deepEqual(hardCoded, [], 'npm test 不应硬编码测试文件列表，新增测试文件后容易漏跑');
		assert.match(script, /node\s+--test\b/, 'npm test 应使用 node --test 发现测试文件');

		// node --test 遇到 test 目录时会递归收集其中的 .js/.cjs/.mjs 文件
		const entries = await readdir(join(root, 'test'));
		const testFiles = entries.filter((name) => !name.startsWith('.'));
		assert.ok(testFiles.length > 0, 'test 目录应包含测试文件');
		testFiles.forEach((name) => {
			assert.match(name, /\.test\.mjs$/, `测试文件命名应统一：${name}`);
		});
	});
});
