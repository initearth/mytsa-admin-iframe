import { readFile, readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { getFileInfo } from 'prettier';
import eslintConfig from '../eslint.config.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const SKIP_DIRS = ['node_modules', '.git', 'dist'];

// 极简 glob 匹配：支持 *、**、{a,b}，语义对齐 lint-staged 使用的 picomatch
// （不含 '/' 的模式按文件名匹配，含 '/' 的模式按相对路径匹配）
function expandBraces(pattern) {
	const match = /\{([^{}]+)\}/.exec(pattern);
	if (!match) {
		return [pattern];
	}
	const options = match[1].split(',');
	const result = [];
	for (const option of options) {
		result.push(...expandBraces(pattern.replace(match[0], option)));
	}
	return result;
}

function patternToRegExp(pattern) {
	let source = '';
	for (let i = 0; i < pattern.length; i += 1) {
		const char = pattern[i];
		if (char === '*') {
			if (pattern[i + 1] === '*') {
				source += '.*';
				i += 1;
				if (pattern[i + 1] === '/') {
					i += 1;
				}
			} else {
				source += '[^/]*';
			}
		} else if ('.+^$()|[]\\'.includes(char)) {
			source += '\\' + char;
		} else {
			source += char;
		}
	}
	return new RegExp('^' + source + '$');
}

function matchFile(filePath, pattern) {
	const basenameOnly = !pattern.includes('/');
	const target = basenameOnly ? filePath.split('/').pop() : filePath;
	return expandBraces(pattern).some((expanded) => patternToRegExp(expanded).test(target));
}

function matchesAny(filePath, patterns) {
	return patterns.some((pattern) => matchFile(filePath, pattern));
}

async function listRepoFiles() {
	const entries = await readdir(root, { recursive: true, withFileTypes: true });
	return entries
		.filter((entry) => entry.isFile())
		.map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
		.filter((file) => !SKIP_DIRS.some((dir) => file === dir || file.startsWith(dir + '/')));
}

function extractGlobs(script, command) {
	const index = script.indexOf(command);
	if (index === -1) {
		return [];
	}
	const rest = script.slice(index + command.length);
	const quoted = rest.match(/"([^"]+)"/g) || [];
	return quoted.map((item) => item.replace(/"/g, ''));
}

async function readJson(relativePath) {
	return JSON.parse(await readFile(join(root, relativePath), 'utf8'));
}

function lintStagedCommands(config, tool) {
	const commands = [];
	Object.keys(config).forEach((pattern) => {
		(config[pattern] || []).forEach((command) => {
			if (command.includes(tool)) {
				commands.push({ pattern, command });
			}
		});
	});
	return commands;
}

describe('工程配置一致性', () => {
	it('lint-staged 的 prettier 范围覆盖 CI format:check 的全部文件', async () => {
		const pkg = await readJson('package.json');
		const lintStaged = await readJson('.lintstagedrc.json');
		const ciGlobs = extractGlobs(pkg.scripts['format:check'], 'prettier --check');
		assert.ok(ciGlobs.length > 0, '应能从 format:check 脚本中解析出 prettier 的检查范围');

		const prettierPatterns = lintStagedCommands(lintStaged, 'prettier').map(
			(item) => item.pattern
		);
		const files = await listRepoFiles();
		const uncovered = [];

		for (const file of files) {
			if (!matchesAny(file, ciGlobs)) {
				continue;
			}
			const info = await getFileInfo(join(root, file), { resolveConfig: true });
			// prettier 无法解析或被 .prettierignore 忽略的文件，CI 同样不会检查
			if (!info.inferredParser || info.ignored) {
				continue;
			}
			if (!matchesAny(file, prettierPatterns)) {
				uncovered.push(file);
			}
		}

		assert.deepEqual(
			uncovered,
			[],
			'以下文件会被 CI format:check 检查，但不会被 pre-commit 钩子格式化：' +
				uncovered.join('、')
		);
	});

	it('lint-staged 的 eslint 范围覆盖 CI lint 的全部文件', async () => {
		const lintStaged = await readJson('.lintstagedrc.json');
		const ignores = eslintConfig.flatMap((entry) => entry.ignores || []);
		const filePatterns = eslintConfig.flatMap((entry) => entry.files || []);
		assert.ok(filePatterns.length > 0, '应能从 eslint 配置中解析出检查范围');

		const eslintPatterns = lintStagedCommands(lintStaged, 'eslint').map((item) => item.pattern);
		const files = await listRepoFiles();
		const uncovered = [];

		for (const file of files) {
			if (!matchesAny(file, filePatterns)) {
				continue;
			}
			if (matchesAny(file, ignores)) {
				continue;
			}
			if (!matchesAny(file, eslintPatterns)) {
				uncovered.push(file);
			}
		}

		assert.deepEqual(
			uncovered,
			[],
			'以下文件会被 CI lint 检查，但不会被 pre-commit 钩子检查：' + uncovered.join('、')
		);
	});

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
			assert.match(
				name,
				/\.(js|cjs|mjs)$/,
				'test 目录下的文件必须是 .js/.cjs/.mjs，否则 node --test 不会收集：' + name
			);
		});
	});
});
