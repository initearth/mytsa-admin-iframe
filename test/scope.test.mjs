import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/mytsa/module/scope.js', import.meta.url),
	'utf8'
);

function loadScope() {
	const sandbox = {};
	sandbox.layui = {
		define(depsOrFactory, maybeFactory) {
			const factory = typeof depsOrFactory === 'function' ? depsOrFactory : maybeFactory;
			factory((name, value) => {
				sandbox.exported = value;
			});
		},
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return sandbox.exported;
}

describe('scope 模块', () => {
	const scope = loadScope();

	it('为相对地址追加站点标识', () => {
		assert.equal(
			scope.appendScope('iframe/home.html', 'default'),
			'iframe/home.html?mytsa_scope=default'
		);
	});

	it('已有查询参数时使用 & 连接', () => {
		assert.equal(
			scope.appendScope('iframe/home.html?a=1', 'default'),
			'iframe/home.html?a=1&mytsa_scope=default'
		);
	});

	it('保留 hash 片段', () => {
		assert.equal(
			scope.appendScope('iframe/home.html#top', 'default'),
			'iframe/home.html?mytsa_scope=default#top'
		);
		assert.equal(
			scope.appendScope('iframe/home.html?a=1#top', 'default'),
			'iframe/home.html?a=1&mytsa_scope=default#top'
		);
	});

	it('不重复追加已有标识', () => {
		assert.equal(
			scope.appendScope('iframe/home.html?mytsa_scope=old', 'default'),
			'iframe/home.html?mytsa_scope=old'
		);
	});

	it('外链与协议相对地址保持原样', () => {
		assert.equal(
			scope.appendScope('https://example.com/a', 'default'),
			'https://example.com/a'
		);
		assert.equal(scope.appendScope('//cdn.example.com/a', 'default'), '//cdn.example.com/a');
	});

	it('scope 为空保持原样，url 为空时沿用原实现追加参数', () => {
		assert.equal(scope.appendScope('', 'default'), '?mytsa_scope=default');
		assert.equal(scope.appendScope('iframe/home.html', ''), 'iframe/home.html');
	});

	it('对 scope 做 URL 编码', () => {
		assert.equal(
			scope.appendScope('iframe/home.html', '站点 A'),
			'iframe/home.html?mytsa_scope=%E7%AB%99%E7%82%B9%20A'
		);
	});
});
