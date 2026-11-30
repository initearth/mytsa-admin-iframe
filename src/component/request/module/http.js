layui.define(
	[
		'requestError',
		'requestConfig',
		'requestUrl',
		'requestCancel',
		'requestInterceptors',
		'requestAjax',
		'requestUpload',
		'requestDownload',
	],
	function (exports) {
		'use strict';

		var requestError = layui.requestError;
		var configUtils = layui.requestConfig;
		var urlUtils = layui.requestUrl;
		var cancel = layui.requestCancel;
		var interceptorUtils = layui.requestInterceptors;
		var ajax = layui.requestAjax;
		var upload = layui.requestUpload;
		var download = layui.requestDownload;
		var CODES = requestError.CODES;
		var RequestError = requestError.RequestError;

		function isPlainObject(value) {
			return Object.prototype.toString.call(value) === '[object Object]';
		}

		function isInstance(value, name) {
			var Ctor = typeof globalThis !== 'undefined' ? globalThis[name] : undefined;
			return Boolean(Ctor && typeof value === 'object' && value instanceof Ctor);
		}

		function toError(error, options) {
			return requestError.from(error, options || { code: CODES.INTERCEPTOR });
		}

		function normalizeInput(input) {
			if (typeof input === 'string') {
				return { url: input };
			}
			return isPlainObject(input) ? input : {};
		}

		function validateConfig(config) {
			if (!config.url || typeof config.url !== 'string') {
				throw new RequestError('请求地址不能为空', {
					code: CODES.INVALID_CONFIG,
					config: config,
				});
			}
			if (!config.method || typeof config.method !== 'string') {
				throw new RequestError('请求方法非法', {
					code: CODES.INVALID_CONFIG,
					config: config,
				});
			}
			if (!isPlainObject(config.headers)) {
				throw new RequestError('请求头配置必须是对象', {
					code: CODES.INVALID_CONFIG,
					config: config,
				});
			}
			if (!isPlainObject(config.meta)) {
				throw new RequestError('meta 配置必须是对象', {
					code: CODES.INVALID_CONFIG,
					config: config,
				});
			}
			if (
				config.params !== null &&
				config.params !== undefined &&
				!isPlainObject(config.params) &&
				!isInstance(config.params, 'URLSearchParams')
			) {
				throw new RequestError('params 配置必须是对象', {
					code: CODES.INVALID_CONFIG,
					config: config,
				});
			}
		}

		function hasHeader(headers, name) {
			var target = String(name).toLowerCase();
			return Object.keys(headers || {}).some(function (key) {
				return key.toLowerCase() === target;
			});
		}

		// 全局令牌鉴权：全局配置（window.REQUEST_GLOBAL_DEFAULTS.auth）提供令牌来源，
		// 登录后所有请求自动携带；meta.auth === false 的请求跳过，
		// 实例拦截器已写入的同名头不覆盖（实例级鉴权插件优先）。
		function readGlobalToken(auth) {
			if (typeof auth.getToken === 'function') {
				try {
					return auth.getToken();
				} catch (error) {
					return '';
				}
			}
			if (auth.storageKey && typeof localStorage !== 'undefined') {
				try {
					return localStorage.getItem(auth.storageKey) || '';
				} catch (error) {
					return '';
				}
			}
			return '';
		}

		function applyGlobalAuth(config) {
			var auth = config.auth;
			if (!auth || (config.meta && config.meta.auth === false)) {
				return config;
			}
			var token = String(readGlobalToken(auth) || '').trim();
			var header = auth.header || 'Authorization';
			if (!token || hasHeader(config.headers, header)) {
				return config;
			}
			var scheme = String(auth.scheme || '').trim();
			config.headers[header] = scheme ? scheme + ' ' + token : token;
			return config;
		}

		function defaultTransformRequest(data, headers) {
			if (
				data === undefined ||
				data === null ||
				typeof data === 'string' ||
				isInstance(data, 'FormData') ||
				isInstance(data, 'Blob') ||
				isInstance(data, 'ArrayBuffer') ||
				isInstance(data, 'URLSearchParams') ||
				(typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(data))
			) {
				return data;
			}
			if (isPlainObject(data) || Array.isArray(data)) {
				if (!hasHeader(headers, 'Content-Type')) {
					headers['Content-Type'] = 'application/json;charset=utf-8';
				}
				return JSON.stringify(data);
			}
			return String(data);
		}

		function applyTransformRequest(config) {
			if (typeof config.transformRequest === 'function') {
				config.data = config.transformRequest(config.data, config.headers, config);
				return;
			}
			config.data = defaultTransformRequest(config.data, config.headers);
		}

		function defaultTransformResponse(response) {
			var config = response.config;
			var data = response.data;
			if (config.responseType !== 'json') {
				return data;
			}
			if (data === undefined || data === null || data === '') {
				return null;
			}
			if (typeof data !== 'string') {
				return data;
			}
			try {
				return JSON.parse(data);
			} catch (error) {
				throw new RequestError('响应 JSON 解析失败', {
					code: CODES.BAD_RESPONSE,
					config: config,
					response: response,
					cause: error,
				});
			}
		}

		function transformData(response) {
			var config = response.config;
			if (typeof config.transformResponse !== 'function') {
				return defaultTransformResponse(response);
			}
			try {
				return config.transformResponse(response.data, response.raw, config);
			} catch (error) {
				throw requestError.from(error, {
					code: CODES.BAD_RESPONSE,
					message: '响应转换失败',
					config: config,
					response: response,
				});
			}
		}

		function normalizeHeader(header) {
			if (isPlainObject(header)) {
				return configUtils.clone(header);
			}
			if (typeof header !== 'string') {
				return {};
			}
			return ajax.parseHeaders({
				getAllResponseHeaders: function () {
					return header;
				},
			});
		}

		function buildResponse(transport, config) {
			if (!isPlainObject(transport)) {
				throw new RequestError('适配器返回无效响应', {
					code: CODES.BAD_RESPONSE,
					config: config,
				});
			}
			var response = {
				data: transport.data,
				statusCode:
					Number(
						transport.statusCode === undefined ? transport.status : transport.statusCode
					) || 0,
				statusText: transport.statusText || '',
				header: normalizeHeader(transport.header),
				config: config,
				raw: transport.raw,
				task: transport.task || transport.xhr || null,
			};
			var valid;
			try {
				valid =
					typeof config.validateStatus === 'function'
						? config.validateStatus(response.statusCode)
						: true;
			} catch (error) {
				throw requestError.from(error, {
					code: CODES.BAD_RESPONSE,
					message: 'validateStatus 执行失败',
					config: config,
					response: response,
				});
			}
			if (!valid) {
				var errorResponse = response;
				try {
					errorResponse = Object.assign({}, response, { data: transformData(response) });
				} catch (error) {
					// 非成功响应即使解析失败，也保留 ERR_BAD_STATUS 的语义
				}
				throw new RequestError('请求失败（HTTP ' + response.statusCode + '）', {
					code: CODES.BAD_STATUS,
					config: config,
					response: errorResponse,
					task: response.task,
				});
			}
			response.data = transformData(response);
			return response;
		}

		function selectAdapter(config) {
			if (typeof config.adapter === 'function') {
				return config.adapter;
			}
			if (config.__operation === 'upload') {
				return upload;
			}
			if (config.__operation === 'download') {
				return download.adapter;
			}
			return ajax.xhr;
		}

		function createHttp(instanceDefaults) {
			var defaults = configUtils.clone(instanceDefaults || {});
			var requestInterceptors = interceptorUtils.createInterceptorManager();
			var responseInterceptors = interceptorUtils.createInterceptorManager();
			var api;

			function dispatch(config) {
				var finalConfig = configUtils.resolveConfig({}, config);
				finalConfig.method = String(finalConfig.method || 'GET').toUpperCase();
				validateConfig(finalConfig);
				applyGlobalAuth(finalConfig);
				finalConfig.url = urlUtils.buildURL(
					finalConfig.baseURL,
					finalConfig.url,
					finalConfig.params,
					finalConfig.paramsSerializer
				);
				applyTransformRequest(finalConfig);
				var adapter = selectAdapter(finalConfig);
				return Promise.resolve()
					.then(function () {
						return adapter(finalConfig);
					})
					.then(function (transport) {
						return buildResponse(transport, finalConfig);
					});
			}

			function runResponseChain(value) {
				return responseInterceptors.run(value);
			}

			function request(input) {
				var initial;
				try {
					initial = configUtils.resolveConfig(defaults, normalizeInput(input));
					initial.method = String(initial.method || 'GET').toUpperCase();
					validateConfig(initial);
				} catch (error) {
					return runResponseChain(Promise.reject(toError(error)));
				}

				return requestInterceptors
					.run(initial)
					.then(dispatch)
					.then(runResponseChain, function (error) {
						return runResponseChain(
							Promise.reject(toError(error, { code: CODES.INTERCEPTOR }))
						);
					});
			}

			function createParamMethod(methodName) {
				return function (url, options) {
					var config = isPlainObject(url)
						? Object.assign({}, url, { method: methodName })
						: Object.assign({}, options || {}, { url: url, method: methodName });
					return request(config);
				};
			}

			function createBodyMethod(methodName) {
				return function (url, data, options) {
					var config = isPlainObject(url)
						? Object.assign({}, url, { method: methodName })
						: Object.assign({}, options || {}, {
								url: url,
								method: methodName,
								data: data,
							});
					return request(config);
				};
			}

			function uploadRequest(url, options) {
				var settings = options || {};
				return request(
					Object.assign({}, settings, {
						url: url,
						method: settings.method || 'POST',
						__operation: 'upload',
					})
				);
			}

			function downloadRequest(url, options) {
				var settings = options || {};
				return request(
					Object.assign({ responseType: 'blob', autoSave: true }, settings, {
						url: url,
						method: settings.method || 'GET',
						__operation: 'download',
					})
				);
			}

			api = {
				request: request,
				get: createParamMethod('GET'),
				delete: createParamMethod('DELETE'),
				head: createParamMethod('HEAD'),
				options: createParamMethod('OPTIONS'),
				post: createBodyMethod('POST'),
				put: createBodyMethod('PUT'),
				patch: createBodyMethod('PATCH'),
				upload: uploadRequest,
				download: downloadRequest,
				interceptors: {
					request: requestInterceptors,
					response: responseInterceptors,
				},
				defaults: configUtils.resolveConfig(defaults, {}),
				createCancelSource: cancel.createSource,
				isCancel: requestError.isCancel,
			};
			return api;
		}

		exports('requestCore', {
			createHttp: createHttp,
			setGlobalDefaults: configUtils.setGlobalDefaults,
		});
	}
);
