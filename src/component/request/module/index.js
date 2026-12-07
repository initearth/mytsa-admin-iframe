layui.define(['requestCore', 'requestError', 'requestCancel', 'requestAuth'], function (exports) {
	'use strict';

	var core = layui.requestCore;
	var requestError = layui.requestError;
	var cancel = layui.requestCancel;
	var auth = layui.requestAuth;

	exports('request', {
		version: '2.0.0',
		createHttp: core.createHttp,
		setGlobalDefaults: core.setGlobalDefaults,
		getAuthStorageKey: core.getAuthStorageKey,
		createCancelSource: cancel.createSource,
		isRequestError: requestError.isRequestError,
		isCancel: requestError.isCancel,
		createAuthInterceptor: auth.createAuthInterceptor,
	});
});
