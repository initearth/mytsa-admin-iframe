/**
 * 静态 Mock 后端适配器：与认证策略共用凭据签发/校验/撤销逻辑。
 * 仅接管相对路径或同源的受控端点，不拦截第三方请求。
 */
(function () {
	'use strict';

	if (window.MYTSA_CREATE_MOCK_ADAPTER) {
		return;
	}

	var MOCK_TOKEN_SECRET = 'mytsa-static-mock-secret';

	function normalizeUrl(value, origin) {
		var url = String(value || '')
			.split(/[?#]/)[0]
			.replace(/\\/g, '/');
		if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
			if (!origin || url.slice(0, origin.length).toLowerCase() !== origin.toLowerCase()) {
				return null;
			}
			url = url.slice(origin.length);
		}
		if (url.indexOf('//') === 0) {
			return null;
		}
		while (url.indexOf('../') === 0 || url.indexOf('./') === 0) {
			url = url.replace(/^(?:\.\.\/|\.\/)/, '');
		}
		if (url.charAt(0) !== '/') {
			url = '/' + url;
		}
		return url.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
	}

	function parseBody(data) {
		if (!data) {
			return {};
		}
		if (typeof data === 'string') {
			try {
				return JSON.parse(data);
			} catch (error) {
				return {};
			}
		}
		return data;
	}

	function makeResponse(config, status, data) {
		return {
			data: data,
			status: status,
			statusText: status === 200 ? 'OK' : status === 401 ? 'Unauthorized' : 'Error',
			headers: status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {},
			config: config,
			request: null,
		};
	}

	function envelope(message, data) {
		return {
			status: 'success',
			code: 0,
			message: message,
			data: data,
		};
	}

	window.MYTSA_CREATE_MOCK_ADAPTER = function (options) {
		var axios = options.axios;
		var auth = options.auth;
		var enabled = window.MYTSA_MOCK_API !== false;
		var mockDataPromise = null;

		function getOrigin() {
			try {
				var location = window.location || {};
				return location.protocol && location.host
					? location.protocol + '//' + location.host
					: '';
			} catch (error) {
				return '';
			}
		}

		function resolveMockDataUrl() {
			if (typeof window.MYTSA_MOCK_DATA_URL === 'string' && window.MYTSA_MOCK_DATA_URL) {
				return window.MYTSA_MOCK_DATA_URL;
			}
			var pathname = String((window.location && window.location.pathname) || '').replace(
				/\\/g,
				'/'
			);
			return /(?:^|\/)iframe\/[^/]*$/.test(pathname)
				? '../api/mock/api.json'
				: 'api/mock/api.json';
		}

		function loadMockData(config) {
			if (typeof fetch !== 'function') {
				return Promise.reject(new Error('当前浏览器不支持 fetch，无法加载 Mock 数据'));
			}
			if (!mockDataPromise) {
				var controller =
					typeof AbortController === 'function' ? new AbortController() : null;
				var timer = null;
				var timeout = Number(config && config.timeout) || 10000;
				var externalSignal = config && config.signal;
				var onExternalAbort = null;

				if (externalSignal && externalSignal.aborted) {
					return Promise.reject(new Error('请求已取消'));
				}

				mockDataPromise = fetch(resolveMockDataUrl(), {
					cache: 'no-store',
					signal: controller ? controller.signal : undefined,
				})
					.then(function (response) {
						if (!response.ok) {
							throw new Error('Mock 数据加载失败：HTTP ' + response.status);
						}
						return response.json();
					})
					.catch(function (error) {
						mockDataPromise = null;
						throw error;
					})
					.finally(function () {
						if (timer) {
							clearTimeout(timer);
						}
						if (controller && externalSignal && onExternalAbort) {
							externalSignal.removeEventListener('abort', onExternalAbort);
						}
					});

				if (controller) {
					timer = setTimeout(function () {
						controller.abort();
					}, timeout);
					if (externalSignal) {
						onExternalAbort = function () {
							controller.abort();
						};
						externalSignal.addEventListener('abort', onExternalAbort, { once: true });
					}
				}
			}
			return mockDataPromise;
		}

		function rejectResponse(config, status, message) {
			var response = makeResponse(config, status, {
				status: 'fail',
				code: status,
				message: message,
				data: null,
				error: null,
			});
			var error;
			if (typeof axios.AxiosError === 'function') {
				error = new axios.AxiosError(
					message,
					status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
					config,
					null,
					response
				);
			} else {
				error = new Error(message);
			}
			error.isAxiosError = true;
			error.config = config;
			error.response = response;
			error.status = status;
			return Promise.reject(error);
		}

		function verifyToken(value, data) {
			return auth.verify(value, 'mock', data, MOCK_TOKEN_SECRET);
		}

		function verifySession(value, data) {
			return auth.verify(value, 'session', data, MOCK_TOKEN_SECRET);
		}

		function resolveSubject(config, data) {
			return auth.resolveSubject(
				{
					token: auth.getBearer(config),
					session: auth.readSession(),
					data: data,
				},
				verifyToken,
				verifySession
			);
		}

		var routes = {
			'/api/health': function (config) {
				return makeResponse(config, 200, envelope('ok', { service: 'mytsa-static-mock' }));
			},
			'/admin/login': function (config, data) {
				var body = parseBody(config.data);
				var username = String(body.username || '').trim();
				var password = String(body.password || '');
				var account = data.accounts && data.accounts[username];
				if (!account || account.password !== password) {
					return rejectResponse(config, 401, '用户名或密码错误');
				}
				var cfg = auth.getConfig();
				var result = {
					tokenType: cfg.token.scheme,
					expiresIn: cfg.token.ttl / 1000,
					user: {
						id: account.id,
						username: username,
						name: account.name,
						group: account.group,
					},
				};
				if (cfg.token.enabled) {
					result.token = auth.issue(username, 'mock', MOCK_TOKEN_SECRET);
				}
				if (cfg.session.enabled) {
					auth.writeSession(username, MOCK_TOKEN_SECRET);
				}
				return makeResponse(config, 200, envelope('登录成功', result));
			},
			'/admin/logout': function (config) {
				auth.revokeCredential(auth.getBearer(config));
				auth.revoke();
				return makeResponse(config, 200, envelope('退出成功', null));
			},
			'/admin/me': function (config, data) {
				var subject = resolveSubject(config, data);
				if (!subject) {
					return rejectResponse(config, 401, '登录状态无效或已过期');
				}
				var me = data.accounts[subject];
				return makeResponse(
					config,
					200,
					envelope('ok', {
						username: subject,
						name: me.name,
						group: me.group,
					})
				);
			},
			'/api/dashboard': function (config, data) {
				var subject = resolveSubject(config, data);
				if (!subject) {
					return rejectResponse(config, 401, '登录状态无效或已过期');
				}
				return makeResponse(config, 200, envelope('ok', data.dashboard || {}));
			},
			'/api/user.json': function (config, data) {
				var subject = resolveSubject(config, data);
				if (!subject) {
					return rejectResponse(config, 401, '登录状态无效或已过期');
				}
				var users = data.users || [];
				return makeResponse(config, 200, {
					code: 0,
					msg: '',
					count: users.length,
					data: users,
				});
			},
		};

		function isMockEndpoint(config) {
			if (!enabled || !config || !config.url) {
				return false;
			}
			var path = normalizeUrl(config.url, getOrigin());
			return Boolean(path && Object.prototype.hasOwnProperty.call(routes, path));
		}

		function mockAdapter(config) {
			var path = normalizeUrl(config.url, getOrigin());
			if (!path || !Object.prototype.hasOwnProperty.call(routes, path)) {
				return rejectResponse(config, 404, 'Mock 接口不存在');
			}
			if (config.signal && config.signal.aborted) {
				return Promise.reject(new Error('请求已取消'));
			}
			return loadMockData(config).then(function (data) {
				if (config.signal && config.signal.aborted) {
					throw new Error('请求已取消');
				}
				return routes[path](config, data);
			});
		}

		return {
			adapter: mockAdapter,
			isMockEndpoint: isMockEndpoint,
		};
	};
})();
