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

		// 实例默认配置视图（对外暴露为 api.defaults）：
		//   读取——返回当前生效值（内置默认 < 全局配置 < 实例级 defaults）；
		//   写入——落到实例级 defaults，后续请求立即生效（不再是一次性快照）。
		// 嵌套对象（headers / meta 等）返回写穿代理，修改嵌套字段同样写入实例级 defaults。
		function createDefaultsView(instanceDefaults) {
			var dirty = Object.create(null);

			function localAt(path) {
				var current = instanceDefaults;
				for (var i = 0; i < path.length; i++) {
					if (!current || typeof current !== 'object') {
						return undefined;
					}
					current = current[path[i]];
				}
				return current;
			}

			function effectiveAt(path) {
				var current = configUtils.resolveConfig(instanceDefaults, {});
				for (var i = 0; i < path.length; i++) {
					if (!current || typeof current !== 'object') {
						return undefined;
					}
					current = current[path[i]];
				}
				return current;
			}

			// 写入 path 末级时应落在的容器（必要时按生效值创建中间层）
			function ensureObjectAt(path) {
				var current = instanceDefaults;
				for (var i = 0; i < path.length; i++) {
					var key = path[i];
					if (!configUtils.isPlainObject(current[key])) {
						var fallback = effectiveAt(path.slice(0, i + 1));
						current[key] = configUtils.isPlainObject(fallback)
							? configUtils.clone(fallback)
							: {};
					}
					current = current[key];
				}
				return current;
			}

			// 标记该分支已被显式改写，之后读取直接返回实例级值
			function markDirty(path) {
				if (path.length) {
					dirty[path[0]] = true;
				}
			}

			function objectView(path, fallback) {
				var local = localAt(path);
				return new Proxy(configUtils.isPlainObject(local) ? local : {}, {
					get: function (obj, prop) {
						if (obj[prop] !== undefined) {
							return obj[prop];
						}
						if (
							fallback &&
							typeof fallback === 'object' &&
							fallback[prop] !== undefined
						) {
							return viewAt(path.concat(prop));
						}
						return undefined;
					},
					set: function (obj, prop, value) {
						ensureObjectAt(path)[prop] = value;
						markDirty(path);
						return true;
					},
					deleteProperty: function (obj, prop) {
						delete ensureObjectAt(path)[prop];
						markDirty(path);
						return true;
					},
					has: function (obj, prop) {
						return (
							prop in obj ||
							Boolean(fallback && typeof fallback === 'object' && prop in fallback)
						);
					},
					ownKeys: function (obj) {
						var keys = Object.keys(obj);
						if (fallback && typeof fallback === 'object') {
							Object.keys(fallback).forEach(function (key) {
								if (keys.indexOf(key) === -1) {
									keys.push(key);
								}
							});
						}
						return keys;
					},
					getOwnPropertyDescriptor: function (obj, prop) {
						var value = obj[prop];
						if (value === undefined && fallback && typeof fallback === 'object') {
							value = fallback[prop];
						}
						if (value === undefined) {
							return undefined;
						}
						return {
							value: value,
							enumerable: true,
							writable: true,
							configurable: true,
						};
					},
				});
			}

			function viewAt(path) {
				var local = localAt(path);
				if (path.length && dirty[path[0]] && local !== undefined) {
					return local;
				}
				var fallback = effectiveAt(path);
				if (configUtils.isPlainObject(fallback) && !configUtils.isPlainObject(local)) {
					return objectView(path, fallback);
				}
				return local !== undefined ? local : fallback;
			}

			return new Proxy(instanceDefaults, {
				get: function (target, prop) {
					return viewAt([prop]);
				},
				set: function (target, prop, value) {
					target[prop] = value;
					dirty[prop] = true;
					return true;
				},
				deleteProperty: function (target, prop) {
					delete target[prop];
					dirty[prop] = true;
					return true;
				},
				has: function (target, prop) {
					return (
						prop in target ||
						Object.prototype.hasOwnProperty.call(
							configUtils.resolveConfig(target, {}),
							prop
						)
					);
				},
				ownKeys: function (target) {
					return Object.keys(configUtils.resolveConfig(target, {}));
				},
				getOwnPropertyDescriptor: function (target, prop) {
					var effective = configUtils.resolveConfig(target, {});
					if (!Object.prototype.hasOwnProperty.call(effective, prop)) {
						return undefined;
					}
					return {
						value: effective[prop],
						enumerable: true,
						writable: true,
						configurable: true,
					};
				},
			});
		}

		// 业务失败信封：HTTP 状态码成功，但响应显式声明失败状态（如 status: 'fail'）时抛错，
		// 避免调用方把业务失败当成成功。字段名与开关由 envelope 配置提供：
		//   statusKey——判定失败状态的字段名，默认 'status'；
		//   failValue——表示失败的状态值，默认 'fail'；
		//   throwOnFail——为 false 时不抛错，失败信封原样返回给调用方。
		function checkEnvelope(config, response) {
			var envelope = config.envelope;
			if (!envelope || envelope.throwOnFail === false) {
				return response;
			}
			var statusKey = envelope.statusKey || 'status';
			var failValue = envelope.failValue || 'fail';
			var data = response.data;
			if (!isPlainObject(data) || data[statusKey] !== failValue) {
				return response;
			}
			var message = data.message;
			throw new RequestError(
				message === undefined || message === null || message === ''
					? '业务请求失败'
					: String(message),
				{
					code: CODES.BUSINESS,
					config: config,
					response: response,
					task: response.task,
				}
			);
		}

		// 全局令牌鉴权：全局配置（window.REQUEST_GLOBAL_DEFAULTS.auth）提供令牌来源，
		// 登录后所有请求自动携带；meta.auth === false 的请求跳过，
		// 实例拦截器已写入的同名头不覆盖（实例级鉴权插件优先）。
		//
		// 令牌按站点隔离：auth.scope 存在时，存储键与 storage.js 的站点前缀保持一致
		// （mytsa:<scope>:<storageKey>），避免同源多站点共用一份令牌。
		function resolveAuthStorageKey(auth) {
			if (!auth || !auth.storageKey) {
				return '';
			}
			var scope =
				auth.scope === undefined || auth.scope === null ? '' : String(auth.scope).trim();
			var prefix = scope ? 'mytsa:' + scope + ':' : '';
			return prefix + auth.storageKey;
		}

		function readGlobalToken(auth) {
			if (typeof auth.getToken === 'function') {
				try {
					return auth.getToken();
				} catch (error) {
					return '';
				}
			}
			var key = resolveAuthStorageKey(auth);
			if (key && typeof localStorage !== 'undefined') {
				try {
					return localStorage.getItem(key) || '';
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

		// 拦截器可能在执行期间声明免鉴权（config.meta.auth = false），
		// 此时移除此前注入的凭证，避免请求仍携带令牌。
		function applyAuthOptOut(config) {
			var auth = config.auth;
			if (!auth || !config.meta || config.meta.auth !== false) {
				return config;
			}
			var header = String(auth.header || 'Authorization').toLowerCase();
			Object.keys(config.headers || {}).forEach(function (name) {
				if (name.toLowerCase() === header) {
					delete config.headers[name];
				}
			});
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

		// 记录未经 transformRequest 处理的原始 body。
		// transformRequest 会把 config.data 原地改写成字符串，401 重试时若沿用改写后的值，
		// 同一份数据会被二次转换（如自定义转换器把对象包成 { wrapped: ... }）导致请求体损坏。
		// 该字段不可枚举，避免混入响应结构与日志输出。
		function rememberRawData(config) {
			Object.defineProperty(config, '__rawData', {
				value: config.data,
				enumerable: false,
				writable: true,
				configurable: true,
			});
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
			// 业务失败信封判定：仅在 envelope.throwOnFail 开启时生效
			checkEnvelope(config, response);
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
				applyAuthOptOut(finalConfig);
				rememberRawData(finalConfig);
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
					// 全局鉴权在拦截器之前注入：拦截器能看到真实请求头，
					// 也可通过删除该头或声明 meta.auth = false 关闭携带。
					applyGlobalAuth(initial);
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
					})
					.catch(function (error) {
						// 响应拦截器中抛出的异常不会进入上面的 onRejected 分支，
						// 这里补齐统一错误结构，保证调用方拿到的始终是 RequestError。
						throw toError(error, { code: CODES.INTERCEPTOR });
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

			// 实例默认配置视图：写入落到实例级 defaults，对后续请求立即生效
			var defaultsView = createDefaultsView(defaults);

			// 整体赋值（http.defaults = {...}）：整体替换实例级默认配置
			function replaceDefaults(value) {
				Object.keys(defaults).forEach(function (key) {
					delete defaults[key];
				});
				var next = configUtils.clone(value || {});
				Object.keys(next).forEach(function (key) {
					defaults[key] = next[key];
				});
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
				// 实例默认配置视图：读取返回当前生效值，写入对后续请求立即生效
				get defaults() {
					return defaultsView;
				},
				set defaults(value) {
					replaceDefaults(value);
				},
				createCancelSource: cancel.createSource,
				isCancel: requestError.isCancel,
				// 令牌在 localStorage 中的完整键名（含站点前缀），
				// 供登录、注销等场景与请求模块保持同一套存取约定。
				getAuthStorageKey: function () {
					return resolveAuthStorageKey(configUtils.resolveConfig(defaults, {}).auth);
				},
			};
			return api;
		}

		exports('requestCore', {
			createHttp: createHttp,
			setGlobalDefaults: configUtils.setGlobalDefaults,
			getAuthStorageKey: function () {
				return resolveAuthStorageKey(configUtils.resolveConfig({}, {}).auth);
			},
		});
	}
);
