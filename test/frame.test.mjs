import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(
	new URL('../src/component/mytsa/module/frame.js', import.meta.url),
	'utf8'
);

function loadFrame() {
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

function createFrame({ url = 'about:blank', readyState = 'complete' } = {}) {
	const listeners = [];
	return {
		contentDocument: { URL: url, readyState: readyState },
		addEventListener(type, handler, options) {
			listeners.push({ type, handler, options });
		},
		listeners,
	};
}

describe('frame 工具', () => {
	it('按 readyState 与目标地址判断是否加载完成', () => {
		const frame = loadFrame();

		assert.equal(frame.isFrameLoaded(null), false);
		assert.equal(frame.isFrameLoaded(createFrame()), false);
		assert.equal(
			frame.isFrameLoaded(createFrame({ url: 'https://a.test/', readyState: 'loading' })),
			false
		);
		assert.equal(
			frame.isFrameLoaded(createFrame({ url: 'https://a.test/', readyState: 'complete' })),
			true
		);
	});

	it('跨域无法读取文档时按已加载处理', () => {
		const frame = loadFrame();
		const crossOrigin = {
			get contentDocument() {
				throw new Error('cross origin');
			},
		};
		assert.equal(frame.isFrameLoaded(crossOrigin), true);
	});

	it('waitFrameLoad 对已加载或空 iframe 立即完成', async () => {
		const frame = loadFrame();
		await frame.waitFrameLoad(null);
		await frame.waitFrameLoad(createFrame({ url: 'https://a.test/' }));
	});

	it('waitFrameLoad 等待 load 事件且只监听一次', async () => {
		const frame = loadFrame();
		const iframe = createFrame({ url: 'https://a.test/', readyState: 'loading' });
		let settled = false;

		const pending = frame.waitFrameLoad(iframe);
		iframe.listeners.forEach((listener) => listener.handler());
		await pending.then(() => {
			settled = true;
		});

		assert.equal(settled, true);
		assert.equal(iframe.listeners.length, 1);
		assert.equal(iframe.listeners[0].type, 'load');
		assert.equal(iframe.listeners[0].options.once, true);
	});
});
