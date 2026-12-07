layui.define([], function (exports) {
	'use strict';

	var CODES = {
		INVALID_CONFIG: 'ERR_INVALID_CONFIG',
		NETWORK: 'ERR_NETWORK',
		BAD_STATUS: 'ERR_BAD_STATUS',
		BAD_RESPONSE: 'ERR_BAD_RESPONSE',
		CANCELED: 'ERR_CANCELED',
		INTERCEPTOR: 'ERR_INTERCEPTOR',
		// 业务失败：HTTP 状态码成功，但响应显式声明失败状态（如 status: 'fail'）
		BUSINESS: 'ERR_BUSINESS',
	};

	function RequestError(message, options) {
		options = options || {};
		var error = new Error(message || options.message || '请求失败');
		if (Object.setPrototypeOf) {
			Object.setPrototypeOf(error, RequestError.prototype);
		}
		error.name = 'RequestError';
		error.code = options.code || CODES.INTERCEPTOR;
		error.config = options.config || null;
		error.response = options.response || null;
		error.task = options.task || null;
		error.cause = options.cause || null;
		error.isRequestError = true;
		return error;
	}

	RequestError.prototype = Object.create(Error.prototype);
	RequestError.prototype.constructor = RequestError;
	// 挂到原型上，JSON.stringify(error) 会自动走脱敏逻辑，避免令牌随错误对象进入日志或上报
	RequestError.prototype.toJSON = function () {
		return toJSON(this);
	};

	function isRequestError(value) {
		return Boolean(value && value.isRequestError === true);
	}

	function isCancel(value) {
		return isRequestError(value) && value.code === CODES.CANCELED;
	}

	function from(value, options) {
		if (isRequestError(value)) {
			return value;
		}
		options = options || {};
		return new RequestError(
			(value && value.message) || options.message || '请求失败',
			Object.assign({}, options, { cause: value || null })
		);
	}

	// 敏感请求头在序列化前脱敏，避免 Authorization 等凭证随错误对象外泄
	function maskHeaders(headers) {
		var result = {};
		Object.keys(headers || {}).forEach(function (name) {
			result[name] = /authorization|token|cookie|secret/i.test(name) ? '***' : headers[name];
		});
		return result;
	}

	// config 与 response 内各持有一份 headers，需分别脱敏
	function maskConfig(config) {
		if (!config || typeof config !== 'object') {
			return config;
		}
		var masked = Object.assign({}, config);
		masked.headers = maskHeaders(config.headers);
		return masked;
	}

	function maskResponse(response) {
		if (!response || typeof response !== 'object') {
			return response;
		}
		var masked = Object.assign({}, response);
		masked.config = maskConfig(response.config);
		// task 是原始 XHR 对象，其 requestHeaders 含明文令牌，序列化时剔除
		delete masked.task;
		return masked;
	}

	function toJSON(error) {
		if (!isRequestError(error)) {
			return { name: error && error.name, message: error && error.message };
		}
		return {
			name: error.name,
			code: error.code,
			message: error.message,
			config: maskConfig(error.config),
			response: maskResponse(error.response),
			// 顶层 task 同为原始 XHR 对象，序列化时剔除（错误对象上仍可直接访问）
			task: undefined,
		};
	}

	exports('requestError', {
		CODES: CODES,
		RequestError: RequestError,
		isRequestError: isRequestError,
		isCancel: isCancel,
		from: from,
		toJSON: toJSON,
	});
});
