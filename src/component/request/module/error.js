layui.define([], function (exports) {
	'use strict';

	var CODES = {
		INVALID_CONFIG: 'ERR_INVALID_CONFIG',
		NETWORK: 'ERR_NETWORK',
		BAD_STATUS: 'ERR_BAD_STATUS',
		BAD_RESPONSE: 'ERR_BAD_RESPONSE',
		CANCELED: 'ERR_CANCELED',
		INTERCEPTOR: 'ERR_INTERCEPTOR',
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

	function toJSON(error) {
		if (!isRequestError(error)) {
			return { name: error && error.name, message: error && error.message };
		}
		return {
			name: error.name,
			code: error.code,
			message: error.message,
			config: error.config,
			response: error.response,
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
