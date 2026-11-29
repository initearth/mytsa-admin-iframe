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
				(key === 'headers' || key === 'meta' || key === 'params') &&
				isPlainObject(result[key]) &&
				isPlainObject(value);
			result[key] = shouldMerge ? Object.assign({}, result[key], clone(value)) : clone(value);
		});
		return result;
	}

	function resolveConfig(instanceDefaults, requestConfig) {
		return merge(merge(DEFAULTS, instanceDefaults || {}), requestConfig || {});
	}

	exports('requestConfig', {
		DEFAULTS: DEFAULTS,
		isPlainObject: isPlainObject,
		clone: clone,
		merge: merge,
		resolveConfig: resolveConfig,
	});
});
