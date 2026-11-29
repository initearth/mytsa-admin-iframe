(function () {
	var rootPath = (function (src) {
		src = document.currentScript
			? document.currentScript.src
			: document.scripts[document.scripts.length - 1].src;
		return src.substring(0, src.lastIndexOf('/') + 1);
	})();

	layui.extend({
		request: '{/}' + rootPath + 'module/index',
		requestCore: '{/}' + rootPath + 'module/http',
		requestConfig: '{/}' + rootPath + 'module/config',
		requestUrl: '{/}' + rootPath + 'module/build-url',
		requestCancel: '{/}' + rootPath + 'module/cancel',
		requestInterceptors: '{/}' + rootPath + 'module/interceptors',
		requestError: '{/}' + rootPath + 'module/error',
		requestAjax: '{/}' + rootPath + 'module/adapter/ajax',
		requestUpload: '{/}' + rootPath + 'module/adapter/upload',
		requestDownload: '{/}' + rootPath + 'module/adapter/download',
		requestAuth: '{/}' + rootPath + 'module/plugins/auth',
	});
})();
