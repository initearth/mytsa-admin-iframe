layui.define([], function (exports) {
	'use strict';

	var DEFAULTS = {
		url: '',
		method: 'GET',
		baseURL: '',
		params: null,
		paramsSerializer: null,
		data: null,
		headers: {},
		timeout: 30000,
		withCredentials: false,
		responseType: 'json',
		validateStatus: function (status) {
			return status >= 200 && status < 300;
		},
		transformRequest: null,
		transformResponse: null,
		signal: null,
		adapter: null,
		meta: {},
		// 业务失败信封配置：{ statusKey, failValue, throwOnFail }
		// 为 null 时不启用业务失败判定（由应用层按需开启）
		envelope: null,
		onTask: null,
		onUploadProgress: null,
		onDownloadProgress: null,
	};

	function isPlainObject(value) {
		return Object.prototype.toString.call(value) === '[object Object]';
	}

	function clone(value) {
		if (Array.isArray(value)) {
			return value.map(clone);
		}
		if (isPlainObject(value)) {
			var result = {};
			Object.keys(value).forEach(function (key) {
				result[key] = clone(value[key]);
			});
			return result;
		}
		return value;
	}

	function merge(base, override) {
		var result = clone(base || {});
		Object.keys(override || {}).forEach(function (key) {
			var value = override[key];
			if (value === undefined) {
				return;
			}
			var shouldMerge =
				(key === 'headers' || key === 'meta' || key === 'params' || key === 'envelope') &&
				isPlainObject(result[key]) &&
				isPlainObject(value);
			result[key] = shouldMerge ? Object.assign({}, result[key], clone(value)) : clone(value);
		});
		return result;
	}

	// 全局基础配置：由 theme/request/js/request.config.js 通过 window.REQUEST_GLOBAL_DEFAULTS
	// 静态注入，或通过 setGlobalDefaults 运行时合并；优先级低于实例 defaults 与单次配置
	var GLOBAL_DEFAULTS = {};

	function injectedGlobals() {
		if (typeof window === 'undefined' || !isPlainObject(window.REQUEST_GLOBAL_DEFAULTS)) {
			return {};
		}
		return window.REQUEST_GLOBAL_DEFAULTS;
	}

	function globalLayer() {
		return merge(GLOBAL_DEFAULTS, injectedGlobals());
	}

	function setGlobalDefaults(partial) {
		if (isPlainObject(partial)) {
			GLOBAL_DEFAULTS = merge(GLOBAL_DEFAULTS, partial);
		}
		return clone(GLOBAL_DEFAULTS);
	}

	function resolveConfig(instanceDefaults, requestConfig) {
		return merge(
			merge(merge(DEFAULTS, globalLayer()), instanceDefaults || {}),
			requestConfig || {}
		);
	}

	exports('requestConfig', {
		DEFAULTS: DEFAULTS,
		isPlainObject: isPlainObject,
		clone: clone,
		merge: merge,
		resolveConfig: resolveConfig,
		setGlobalDefaults: setGlobalDefaults,
	});
});
