(function () {
	var rootPath = (function (src) {
		src = document.currentScript
			? document.currentScript.src
			: document.scripts[document.scripts.length - 1].src;
		return src.substring(0, src.lastIndexOf('/') + 1);
	})();

	// 嵌入主框架时背景透明，透出 panel 的皮肤背景
	if (window.self !== window.top) {
		document.documentElement.classList.add('mytsa-embedded');
	}

	// 组件演示页可通过 data-theme-mode 锁定模式，避免静态示例被默认 light 类覆盖
	var lockedMode = document.documentElement.getAttribute('data-theme-mode');
	if (lockedMode !== 'light' && lockedMode !== 'dark') {
		lockedMode = '';
	}
	if (lockedMode !== 'dark' && !document.documentElement.classList.contains('dark')) {
		document.documentElement.classList.add('light');
	}

	// 仅读取背景皮肤透明度（不含主题配色与明暗模式），由 iframe 自身应用
	var skinData = layui.sessionData('mytsa-skin');
	var skinAlpha = skinData && skinData.alpha !== undefined ? Number(skinData.alpha) : 1;
	if (!isNaN(skinAlpha) && skinAlpha >= 0 && skinAlpha < 1) {
		document.documentElement.style.setProperty('--skin-alpha', String(skinAlpha));
	}

	// iframe 使用自身静态样式，不接收父窗口的配色方案或明暗切换同步
	layui
		.config({
			version: '',
		})
		.extend({
			watermark: '{/}' + rootPath + 'module/watermark',
		})
		.use(['watermark'], function () {
			// 默认不执行：只有页面中存在 .watermark 容器时才绘制
			if (document.querySelector('.watermark')) {
				layui.watermark.render();
			}
		});
})();
