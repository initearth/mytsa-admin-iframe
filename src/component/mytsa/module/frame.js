// iframe 加载状态工具：统一标签页守卫与后台主题同步的判断口径
layui.define(function (exports) {
	'use strict';

	// about:blank 视为尚未导航；跨域文档无法读取时按已加载处理
	function isFrameLoaded(frame) {
		try {
			var doc = frame && frame.contentDocument;
			return !!doc && doc.readyState === 'complete' && !!doc.URL && doc.URL !== 'about:blank';
		} catch (error) {
			return true;
		}
	}

	function waitFrameLoad(frame) {
		return new Promise(function (resolve) {
			if (!frame || isFrameLoaded(frame)) {
				resolve();
				return;
			}
			frame.addEventListener('load', resolve, { once: true });
		});
	}

	exports('frame', {
		isFrameLoaded: isFrameLoaded,
		waitFrameLoad: waitFrameLoad,
	});
});
