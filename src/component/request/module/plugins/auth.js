layui.define(['requestError'], function (exports) {
	'use strict';

	var requestError = layui.requestError;
	var CODES = requestError.CODES;

	function cloneConfig(config) {
		var result = Object.assign({}, config || {});
		result.headers = Object.assign({}, (config && config.headers) || {});
		result.meta = Object.assign({}, (config && config.meta) || {});
		return result;
	}

	function createAuthInterceptor(options) {
		var state = Object.assign(
			{
				header: 'Authorization',
				scheme: 'Bearer',
				metaKey: 'auth',
				retryMetaKey: '_authRetried',
				fallbackToken: '',
				getToken: null,
				applyToken: null,
				refresh: null,
				retry: null,
				client: null,
				shouldRetry: null,
				onUnauthorized: null,
			},
			options || {}
		);
		var refreshTask = null;

		function shouldAuth(config) {
			return Boolean(config && config.meta && config.meta[state.metaKey] !== false);
		}

		function fallback() {
			return typeof state.fallbackToken === 'function'
				? state.fallbackToken()
				: state.fallbackToken || '';
		}

		function resolveToken() {
			if (typeof state.getToken !== 'function') {
				return fallback();
			}
			var token;
			try {
				token = state.getToken();
			} catch (error) {
				return fallback();
			}
			if (token && typeof token.then === 'function') {
				return token.then(
					function (value) {
						return value || fallback();
					},
					function () {
						return fallback();
					}
				);
			}
			return token || fallback();
		}

		function defaultApplyToken(token, config) {
			var value = String(token === undefined || token === null ? '' : token).trim();
			if (!value) {
				return config;
			}
			var scheme = String(state.scheme || '').trim();
			var prefix = scheme ? scheme + ' ' : '';
			config.headers = config.headers || {};
			config.headers[state.header] =
				prefix && value.toLowerCase().indexOf(prefix.toLowerCase()) === 0
					? value
					: prefix + value;
			return config;
		}

		function applyToken(token, config) {
			if (typeof state.applyToken !== 'function') {
				return defaultApplyToken(token, config);
			}
			return state.applyToken(token, config) || config;
		}

		function onRequest(config) {
			if (!shouldAuth(config) || (config.meta && config.meta[state.retryMetaKey])) {
				return config;
			}
			return Promise.resolve()
				.then(resolveToken)
				.then(function (token) {
					return applyToken(token, config);
				})
				.catch(function (error) {
					throw requestError.from(error, {
						code: CODES.INTERCEPTOR,
						message: '注入请求凭证失败',
						config: config,
					});
				});
		}

		function isRetryable(error) {
			if (typeof state.shouldRetry === 'function') {
				return Boolean(state.shouldRetry(error));
			}
			var status = error && error.response && error.response.statusCode;
			return error && error.code === CODES.BAD_STATUS && status === 401;
		}

		function clearRefreshTask() {
			refreshTask = null;
		}

		function runRefresh(error, config) {
			if (!refreshTask) {
				var task;
				try {
					task =
						typeof state.refresh === 'function' ? state.refresh(error, config) : null;
				} catch (refreshError) {
					task = Promise.reject(refreshError);
				}
				refreshTask = Promise.resolve(task);
				refreshTask.then(clearRefreshTask, clearRefreshTask);
			}
			return refreshTask;
		}

		function onResponseError(error) {
			var config = error && error.config;
			if (
				!isRetryable(error) ||
				!shouldAuth(config) ||
				(config.meta && config.meta[state.retryMetaKey])
			) {
				return Promise.reject(error);
			}

			if (typeof state.onUnauthorized === 'function') {
				try {
					state.onUnauthorized(error, config);
				} catch (callbackError) {
					return Promise.reject(
						requestError.from(callbackError, {
							code: CODES.INTERCEPTOR,
							config: config,
						})
					);
				}
			}

			var retryConfig = cloneConfig(config);
			retryConfig.baseURL = '';
			retryConfig.meta[state.retryMetaKey] = true;

			return runRefresh(error, config).then(
				function (token) {
					if (!token) {
						return Promise.reject(error);
					}
					applyToken(token, retryConfig);
					if (typeof state.retry === 'function') {
						return state.retry(retryConfig, error);
					}
					if (!state.client || typeof state.client.request !== 'function') {
						return Promise.reject(error);
					}
					return state.client.request(retryConfig);
				},
				function () {
					return Promise.reject(error);
				}
			);
		}

		return {
			onRequest: onRequest,
			onResponseError: onResponseError,
			setClient: function (client) {
				state.client = client;
				return this;
			},
		};
	}

	exports('requestAuth', {
		createAuthInterceptor: createAuthInterceptor,
	});
});
