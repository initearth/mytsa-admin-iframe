layui.define(['requestError', 'requestCancel'], function (exports) {
	'use strict';

	var requestError = layui.requestError;
	var cancel = layui.requestCancel;
	var CODES = requestError.CODES;
	var RequestError = requestError.RequestError;

	function isPlainObject(value) {
		return Object.prototype.toString.call(value) === '[object Object]';
	}

	function hasHeader(headers, name) {
		var target = String(name).toLowerCase();
		return Object.keys(headers || {}).some(function (key) {
			return key.toLowerCase() === target;
		});
	}

	function isInstance(value, name) {
		var Ctor = typeof globalThis !== 'undefined' ? globalThis[name] : undefined;
		return Boolean(Ctor && typeof value === 'object' && value instanceof Ctor);
	}

	function isArrayBufferView(value) {
		return typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(value);
	}

	function prepareBody(config) {
		var data = config.data;
		if (data === undefined || data === null) {
			return null;
		}
		if (
			typeof data === 'string' ||
			isInstance(data, 'FormData') ||
			isInstance(data, 'Blob') ||
			isInstance(data, 'ArrayBuffer') ||
			isInstance(data, 'URLSearchParams') ||
			isArrayBufferView(data)
		) {
			return data;
		}
		if (isPlainObject(data) || Array.isArray(data)) {
			if (!hasHeader(config.headers, 'Content-Type')) {
				config.headers['Content-Type'] = 'application/json;charset=utf-8';
			}
			return JSON.stringify(data);
		}
		return String(data);
	}

	function parseHeaders(xhr) {
		var result = {};
		var raw =
			xhr && typeof xhr.getAllResponseHeaders === 'function'
				? xhr.getAllResponseHeaders()
				: '';
		String(raw || '')
			.split(/\r?\n/)
			.forEach(function (line) {
				var index = line.indexOf(':');
				if (index <= 0) {
					return;
				}
				var key = line.substring(0, index).trim();
				var value = line.substring(index + 1).trim();
				if (!key) {
					return;
				}
				result[key] = result[key] ? result[key] + ', ' + value : value;
			});
		return result;
	}

	function readResponse(xhr) {
		var type = xhr.responseType || '';
		return type === '' || type === 'text' ? xhr.responseText : xhr.response;
	}

	function progress(callback, event) {
		if (typeof callback !== 'function') {
			return;
		}
		var total = event && typeof event.total === 'number' ? event.total : 0;
		var loaded = event && typeof event.loaded === 'number' ? event.loaded : 0;
		var percent = total > 0 ? Math.round((loaded / total) * 10000) / 100 : null;
		callback({ loaded: loaded, total: total, percent: percent, event: event });
	}

	function canceledError(config) {
		return new RequestError('请求已取消', {
			code: CODES.CANCELED,
			config: config,
			cause: cancel.reason(config.signal),
		});
	}

	function networkError(message, config, cause, task, timeout) {
		var error = new RequestError(message, {
			code: CODES.NETWORK,
			config: config,
			task: task || null,
			cause: cause || null,
		});
		error.timeout = Boolean(timeout);
		return error;
	}

	function createXHRTransport(config, options) {
		options = options || {};
		return new Promise(function (resolve, reject) {
			if (cancel.isAborted(config.signal)) {
				reject(canceledError(config));
				return;
			}
			if (typeof XMLHttpRequest !== 'function') {
				reject(networkError('当前环境不支持 XMLHttpRequest', config));
				return;
			}

			var xhr = new XMLHttpRequest();
			var settled = false;
			var offAbort = cancel.noop || function () {};

			function cleanup() {
				offAbort();
				xhr.onload = null;
				xhr.onerror = null;
				xhr.ontimeout = null;
				xhr.onabort = null;
				xhr.onprogress = null;
				if (xhr.upload) {
					xhr.upload.onprogress = null;
				}
			}

			function settle(callback, value) {
				if (settled) {
					return;
				}
				settled = true;
				cleanup();
				callback(value);
			}

			function emit(callback, event) {
				try {
					progress(callback, event);
				} catch (error) {
					settle(
						reject,
						requestError.from(error, {
							code: CODES.INTERCEPTOR,
							message: '进度回调执行失败',
							config: config,
						})
					);
				}
			}

			xhr.onload = function () {
				if (!xhr.status) {
					settle(reject, networkError('网络请求失败', config, null, xhr));
					return;
				}
				var raw = readResponse(xhr);
				settle(resolve, {
					data: raw,
					statusCode: xhr.status,
					statusText: xhr.statusText || '',
					header: parseHeaders(xhr),
					raw: raw,
					task: xhr,
				});
			};
			xhr.onerror = function (event) {
				settle(reject, networkError('网络请求失败', config, event, xhr));
			};
			xhr.ontimeout = function () {
				settle(reject, networkError('请求超时', config, null, xhr, true));
			};
			xhr.onabort = function () {
				settle(reject, canceledError(config));
			};
			xhr.onprogress = function (event) {
				emit(options.onDownloadProgress, event);
			};
			if (xhr.upload) {
				xhr.upload.onprogress = function (event) {
					emit(options.onUploadProgress, event);
				};
			}

			offAbort = cancel.onAbort(config.signal, function () {
				xhr.abort();
				settle(reject, canceledError(config));
			});

			try {
				xhr.open(options.method || config.method || 'GET', config.url, true);
				if (config.withCredentials) {
					xhr.withCredentials = true;
				}
				if (config.timeout) {
					xhr.timeout = config.timeout;
				}
				if (options.responseType) {
					xhr.responseType = options.responseType;
				}
				Object.keys(config.headers || {}).forEach(function (key) {
					var value = config.headers[key];
					if (value !== undefined && value !== null) {
						xhr.setRequestHeader(key, String(value));
					}
				});
				if (typeof config.onTask === 'function') {
					config.onTask(xhr, config);
				}
				xhr.send(options.body === undefined ? null : options.body);
			} catch (error) {
				settle(reject, networkError('请求发送失败', config, error, xhr));
			}
		});
	}

	function xhrAdapter(config) {
		var responseType = config.responseType === 'json' ? '' : config.responseType;
		return createXHRTransport(config, {
			method: config.method,
			body: prepareBody(config),
			responseType: responseType,
			onUploadProgress: config.onUploadProgress,
			onDownloadProgress: config.onDownloadProgress,
		});
	}

	function jqueryAdapter(config) {
		return new Promise(function (resolve, reject) {
			var $ = layui && layui.jquery;
			if (!$ || typeof $.ajax !== 'function') {
				reject(networkError('当前环境不支持 jQuery ajax', config));
				return;
			}

			var settled = false;
			var jqXHR = null;
			var offAbort = cancel.onAbort(config.signal, function () {
				if (jqXHR && typeof jqXHR.abort === 'function') {
					jqXHR.abort();
				}
				reject(canceledError(config));
			});

			function settle(callback, value) {
				if (settled) {
					return;
				}
				settled = true;
				offAbort();
				callback(value);
			}

			var settings = {
				url: config.url,
				type: config.method || 'GET',
				data: config.data,
				dataType: config.responseType === 'json' ? 'json' : 'text',
				timeout: config.timeout,
				headers: config.headers || {},
				xhrFields: config.withCredentials ? { withCredentials: true } : undefined,
				xhr: function () {
					var xhr = new XMLHttpRequest();
					if (typeof config.onTask === 'function') {
						config.onTask(xhr, config);
					}
					var type = config.responseType === 'json' ? '' : config.responseType;
					if (type) {
						xhr.responseType = type;
					}
					if (xhr.upload) {
						xhr.upload.onprogress = function (event) {
							progress(config.onUploadProgress, event);
						};
					}
					xhr.onprogress = function (event) {
						progress(config.onDownloadProgress, event);
					};
					return xhr;
				},
				success: function (data, textStatus, xhr) {
					settle(resolve, {
						data: data,
						statusCode: xhr && xhr.status,
						statusText: (xhr && xhr.statusText) || textStatus || '',
						header: parseHeaders(xhr),
						raw: xhr && xhr.responseText !== undefined ? xhr.responseText : data,
						task: xhr || jqXHR,
					});
				},
				error: function (xhr, textStatus, thrown) {
					var error = networkError(
						(thrown && thrown.message) || textStatus || '网络请求失败',
						config,
						thrown || null,
						xhr || jqXHR,
						textStatus === 'timeout'
					);
					settle(reject, error);
				},
			};

			jqXHR = $.ajax(settings);
		});
	}

	var api = xhrAdapter;
	api.xhr = xhrAdapter;
	api.jquery = jqueryAdapter;
	api.createXHRTransport = createXHRTransport;
	api.prepareBody = prepareBody;
	api.parseHeaders = parseHeaders;
	api.progress = progress;
	api.canceledError = canceledError;
	api.networkError = networkError;

	exports('requestAjax', api);
});
