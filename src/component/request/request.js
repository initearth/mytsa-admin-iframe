(function () {
	var src = document.currentScript.src;
	var rootPath = src.substring(0, src.lastIndexOf('/') + 1);

	layui.extend({
		request: '{/}' + rootPath + 'module/index',
	});
})();
