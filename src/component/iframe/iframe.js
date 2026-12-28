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

	// 仅同步背景皮肤透明度（不含主题配色与明暗模式），作用于组件表面而不影响文字
	function applySkinAlpha(alpha) {
		var value = Number(alpha);
		if (!isNaN(value) && value >= 0 && value < 1) {
			document.documentElement.style.setProperty('--skin-alpha', String(value));
		} else {
			document.documentElement.style.removeProperty('--skin-alpha');
		}
	}

	var skinData = layui.sessionData('mytsa-skin');
	applySkinAlpha(skinData && skinData.alpha);

	// 父页面每次写入会话键时同源 iframe 即时收到 storage 事件，无需重载即可平滑调整透明度
	window.addEventListener('storage', function (event) {
		if (event.key !== 'mytsa-skin') {
			return;
		}
		var data;
		try {
			data = JSON.parse(event.newValue || '{}');
		} catch (error) {
			data = {};
		}
		applySkinAlpha(data && data.alpha);
	});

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
