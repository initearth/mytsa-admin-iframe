import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/mytsa/module/storage.js', import.meta.url),
	'utf8'
);

function createMemoryStorage() {
	const data = new Map();
	return {
		getItem(key) {
			return data.has(key) ? data.get(key) : null;
		},
		setItem(key, value) {
			data.set(key, String(value));
		},
		removeItem(key) {
			data.delete(key);
		},
	};
}

function loadStorage() {
	const sandbox = {
		localStorage: createMemoryStorage(),
		sessionStorage: createMemoryStorage(),
	};
	sandbox.window = sandbox;
	sandbox.layui = {
		define(factory) {
			factory((name, value) => {
				sandbox.exported = value;
			});
		},
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return sandbox;
}

describe('storage 模块', () => {
	it('按前缀读写 localStorage', () => {
		const sandbox = loadStorage();
		const store = sandbox.exported.local('mytsa:default:');

		store.set('theme-mode', 'dark');
		assert.equal(sandbox.localStorage.getItem('mytsa:default:theme-mode'), 'dark');
		assert.equal(store.get('theme-mode'), 'dark');

		store.remove('theme-mode');
		assert.equal(store.get('theme-mode'), null);
	});

	it('local 与 session 相互隔离', () => {
		const sandbox = loadStorage();
		const local = sandbox.exported.local();
		const session = sandbox.exported.session();

		local.set('key', 'local-value');
		session.set('key', 'session-value');

		assert.equal(local.get('key'), 'local-value');
		assert.equal(session.get('key'), 'session-value');
		assert.equal(sandbox.localStorage.getItem('key'), 'local-value');
		assert.equal(sandbox.sessionStorage.getItem('key'), 'session-value');
	});

	it('JSON 读写与损坏数据兜底', () => {
		const sandbox = loadStorage();
		const store = sandbox.exported.local();

		store.setJSON('theme-color-value', { id: '1', selected: '#fff' });
		// 跨 vm 上下文的对象原型不同，统一按序列化结果比较
		assert.equal(
			JSON.stringify(store.getJSON('theme-color-value')),
			JSON.stringify({ id: '1', selected: '#fff' })
		);

		store.set('broken', '{not-json');
		assert.equal(store.getJSON('broken'), null);
		assert.equal(store.getJSON('missing'), null);
	});

	it('批量写入一次完成多个键', () => {
		const sandbox = loadStorage();
		const store = sandbox.exported.local('mytsa:default:');

		assert.equal(
			store.setMany({
				'theme-mode': 'dark',
				'theme-color': 'blue',
				'theme-color-second': '',
			}),
			true
		);
		assert.equal(sandbox.localStorage.getItem('mytsa:default:theme-mode'), 'dark');
		assert.equal(sandbox.localStorage.getItem('mytsa:default:theme-color'), 'blue');
		assert.equal(sandbox.localStorage.getItem('mytsa:default:theme-color-second'), '');
	});

	it('存储不可用时静默降级', () => {
		const sandbox = loadStorage();
		Object.defineProperty(sandbox, 'localStorage', {
			get() {
				throw new Error('storage disabled');
			},
		});
		const store = sandbox.exported.local();

		assert.equal(store.get('key'), null);
		assert.equal(store.set('key', 'value'), false);
		assert.doesNotThrow(() => store.remove('key'));
	});

	it('同时暴露同步全局，供 iframe 子页直接使用', () => {
		const sandbox = loadStorage();
		assert.equal(sandbox.MytsaStorage, sandbox.exported);

		const store = sandbox.MytsaStorage.local('mytsa:default:');
		store.set('theme-iframe-vars', '{}');
		assert.equal(sandbox.localStorage.getItem('mytsa:default:theme-iframe-vars'), '{}');
	});

	it('getJSON/setJSON 解绑后仍可独立调用', () => {
		const sandbox = loadStorage();
		const store = sandbox.exported.local('mytsa:default:');

		// 方法被解绑（this 指向 undefined）时不应抛错
		const { getJSON, setJSON } = store;
		assert.equal(setJSON('theme-mode', 'dark'), true);
		assert.equal(
			JSON.stringify(getJSON('theme-mode')),
			JSON.stringify('dark'),
			'解绑后 getJSON 仍应读到写入的值'
		);
		assert.equal(sandbox.localStorage.getItem('mytsa:default:theme-mode'), '"dark"');
	});
});
