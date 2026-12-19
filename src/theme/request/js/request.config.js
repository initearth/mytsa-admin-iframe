/**
 * axios 全局配置（所有页面共用的默认值）。
 *
 * 页面加载顺序：axios.min.js → request.config.js → request.js。
 * request.js 注册的 Layui 模块直接导出 window.axios，因此这里配置的就是 axios 全局实例。
 *
 * 本项目内置静态 Mock API：数据文件随构建发布到 dist/api/mock/api.json，
 * 浏览器端适配器负责登录签发与令牌校验，静态部署无需后端。
 */
(function () {
	'use strict';

	if (!window.axios || window.__MYTSA_AXIOS_CONFIG__) {
		return;
	}

	var axios = window.axios;
	window.__MYTSA_AXIOS_CONFIG__ = true;

	// 认证模式：token / session / both（both 表示任一凭据有效即通过）
	function getAuthMode() {
		var mode = String(window.MYTSA_AUTH_MODE || 'token').toLowerCase();
		return ['token', 'session', 'both'].indexOf(mode) >= 0 ? mode : 'token';
	}

	var authMode = getAuthMode();
	var useToken = authMode === 'token' || authMode === 'both';
	var useSession = authMode === 'session' || authMode === 'both';

	window.MYTSA_AUTH_MODE = authMode;

	// 站点标识由中转页/登录页通过 mytsa_scope 传入，未声明时沿用默认站点
	function getSiteScope() {
		try {
			var search = (window.location && window.location.search) || '';
			var match = /(?:^|[?&])mytsa_scope=([^&]*)/.exec(search);
			var scope = match ? decodeURIComponent(match[1]) : 'default';
			return /^[a-z0-9_-]+$/i.test(scope) ? scope : 'default';
		} catch (error) {
			return 'default';
		}
	}

	var defaults = {
		baseURL: '',
		timeout: 10000,
		withCredentials: useSession,
		validateStatus: function (status) {
			return status >= 200 && status < 300;
		},
	};

	window.MYTSA_REQUEST_DEFAULTS = defaults;
	window.MYTSA_SITE_SCOPE = getSiteScope();
	// 与站点 scope 隔离的令牌键，登录、登出与请求拦截器共用
	window.MYTSA_AUTH_STORAGE_KEY = 'mytsa:' + window.MYTSA_SITE_SCOPE + ':mytsa-token';

	Object.keys(defaults).forEach(function (key) {
		axios.defaults[key] = defaults[key];
	});
	axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';
	axios.defaults.headers.common.Accept = 'application/json, text/plain, */*';

	function hasAuthHeader(headers) {
		if (!headers) {
			return false;
		}
		if (typeof headers.has === 'function') {
			return headers.has('Authorization');
		}
		return Object.keys(headers).some(function (name) {
			return name.toLowerCase() === 'authorization';
		});
	}

	function readToken() {
		try {
			return localStorage.getItem(window.MYTSA_AUTH_STORAGE_KEY) || '';
		} catch (error) {
			return '';
		}
	}

	// ---------- 静态 Mock API ----------

	// 如需接入真实后端，在加载本脚本前设置 window.MYTSA_MOCK_API = false。
	var mockEnabled = window.MYTSA_MOCK_API !== false;
	var MOCK_TOKEN_SECRET = 'mytsa-static-mock-secret';
	var MOCK_PATHS = {
		'/admin/login': true,
		'/admin/me': true,
		'/admin/logout': true,
		'/api/dashboard': true,
		'/api/user.json': true,
		'/api/health': true,
	};
	var mockDataPromise = null;

	function normalizeUrl(value) {
		var url = String(value || '')
			.split(/[?#]/)[0]
			.replace(/\\/g, '/');
		url = url.replace(/^https?:\/\/[^/]+/i, '');
		while (url.indexOf('../') === 0 || url.indexOf('./') === 0) {
			url = url.replace(/^(?:\.\.\/|\.\/)/, '');
		}
		if (url.charAt(0) !== '/') {
			url = '/' + url;
		}
		return url.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
	}

	function isMockEndpoint(url) {
		return MOCK_PATHS[normalizeUrl(url)] === true;
	}

	function resolveMockDataUrl() {
		if (typeof window.MYTSA_MOCK_DATA_URL === 'string' && window.MYTSA_MOCK_DATA_URL) {
			return window.MYTSA_MOCK_DATA_URL;
		}
		var pathname = mockPathname();
		return /(?:^|\/)iframe\/[^/]*$/.test(pathname)
			? '../api/mock/api.json'
			: 'api/mock/api.json';
	}

	function mockPathname() {
		try {
			return ((window.location && window.location.pathname) || '').replace(/\\/g, '/');
		} catch (error) {
			return '';
		}
	}

	function loadMockData() {
		if (typeof fetch !== 'function') {
			return Promise.reject(new Error('当前浏览器不支持 fetch，无法加载 Mock 数据'));
		}
		if (!mockDataPromise) {
			mockDataPromise = fetch(resolveMockDataUrl(), { cache: 'no-store' })
				.then(function (response) {
					if (!response.ok) {
						throw new Error('Mock 数据加载失败：HTTP ' + response.status);
					}
					return response.json();
				})
				.catch(function (error) {
					mockDataPromise = null;
					throw error;
				});
		}
		return mockDataPromise;
	}

	function utf8ToBase64Url(text) {
		var bytes = new TextEncoder().encode(text);
		var binary = '';
		for (var i = 0; i < bytes.length; i += 1) {
			binary += String.fromCharCode(bytes[i]);
		}
		return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
	}

	function base64UrlToUtf8(text) {
		var base64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
		while (base64.length % 4) {
			base64 += '=';
		}
		var binary = atob(base64);
		var bytes = new Uint8Array(binary.length);
		for (var i = 0; i < binary.length; i += 1) {
			bytes[i] = binary.charCodeAt(i);
		}
		return new TextDecoder().decode(bytes);
	}

	function checksum(text) {
		var hash = 5381;
		for (var i = 0; i < text.length; i += 1) {
			hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
		}
		return hash.toString(36);
	}

	// 演示用签名令牌：静态包中密钥可见，不具备真实安全意义。
	function createToken(username) {
		var now = Date.now();
		var payload = {
			sub: username,
			iat: now,
			exp: now + 60 * 60 * 1000,
		};
		var body = utf8ToBase64Url(JSON.stringify(payload));
		return 'mock.' + body + '.' + checksum(body + MOCK_TOKEN_SECRET);
	}

	function verifyToken(token, data) {
		var value = String(token || '');
		if (value.indexOf('mock.') !== 0) {
			return null;
		}
		var parts = value.split('.');
		if (parts.length !== 3 || checksum(parts[1] + MOCK_TOKEN_SECRET) !== parts[2]) {
			return null;
		}
		var payload;
		try {
			payload = JSON.parse(base64UrlToUtf8(parts[1]));
		} catch (error) {
			return null;
		}
		if (!payload || !payload.sub || !data.accounts || !data.accounts[payload.sub]) {
			return null;
		}
		if (!payload.exp || payload.exp <= Date.now()) {
			return null;
		}
		return payload.sub;
	}

	// 演示用 Cookie Session：真实项目应由后端设置 HttpOnly / Secure Cookie。
	function sessionCookieName() {
		return 'mytsa:' + window.MYTSA_SITE_SCOPE + ':mytsa-session';
	}

	function writeSessionCookie(username) {
		if (typeof document === 'undefined') {
			return;
		}
		var now = Date.now();
		var payload = {
			sub: username,
			iat: now,
			exp: now + 60 * 60 * 1000,
		};
		var body = utf8ToBase64Url(JSON.stringify(payload));
		var value = 'session.' + body + '.' + checksum(body + MOCK_TOKEN_SECRET);
		document.cookie =
			encodeURIComponent(sessionCookieName()) +
			'=' +
			encodeURIComponent(value) +
			'; Path=/; SameSite=Lax';
	}

	function readSessionCookie() {
		if (typeof document === 'undefined') {
			return '';
		}
		var name = encodeURIComponent(sessionCookieName()) + '=';
		var parts = String(document.cookie || '').split(';');
		for (var i = 0; i < parts.length; i += 1) {
			var item = parts[i].trim();
			if (item.indexOf(name) === 0) {
				return decodeURIComponent(item.slice(name.length));
			}
		}
		return '';
	}

	function clearSessionCookie() {
		if (typeof document === 'undefined') {
			return;
		}
		document.cookie =
			encodeURIComponent(sessionCookieName()) + '=; Path=/; Max-Age=0; SameSite=Lax';
	}

	function verifySession(value, data) {
		var text = String(value || '');
		if (text.indexOf('session.') !== 0) {
			return null;
		}
		var parts = text.split('.');
		if (parts.length !== 3 || checksum(parts[1] + MOCK_TOKEN_SECRET) !== parts[2]) {
			return null;
		}
		var payload;
		try {
			payload = JSON.parse(base64UrlToUtf8(parts[1]));
		} catch (error) {
			return null;
		}
		if (!payload || !payload.sub || !data.accounts || !data.accounts[payload.sub]) {
			return null;
		}
		if (!payload.exp || payload.exp <= Date.now()) {
			return null;
		}
		return payload.sub;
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

	function getBearer(config) {
		var headers = config.headers || {};
		var value =
			typeof headers.get === 'function'
				? headers.get('Authorization') || headers.get('authorization') || ''
				: headers.Authorization || headers.authorization || '';
		var match = /^Bearer\s+(.+)$/i.exec(String(value || ''));
		return match ? match[1] : '';
	}

	function makeResponse(config, status, data, headers) {
		return {
			data: data,
			status: status,
			statusText: status === 200 ? 'OK' : status === 401 ? 'Unauthorized' : 'Error',
			headers: headers || {},
			config: config,
			request: null,
		};
	}

	function failureResponse(config, status, message) {
		return makeResponse(
			config,
			status,
			{
				status: 'fail',
				code: status,
				message: message,
				data: null,
				error: null,
			},
			status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {}
		);
	}

	// 自定义 adapter 不经过 axios 的 validateStatus，失败响应必须显式拒绝。
	function rejectResponse(config, status, message) {
		var response = failureResponse(config, status, message);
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
		// 兼容未实现 AxiosError 的构建与测试桩。
		error.isAxiosError = true;
		error.config = config;
		error.response = response;
		error.status = status;
		return Promise.reject(error);
	}

	function mockAdapter(config) {
		var url = normalizeUrl(config.url);
		var method = String(config.method || 'get').toLowerCase();

		return loadMockData().then(function (data) {
			if (url === '/api/health') {
				return makeResponse(config, 200, {
					status: 'success',
					code: 0,
					message: 'ok',
					data: { service: 'mytsa-static-mock' },
				});
			}

			if (url === '/admin/login' && method === 'post') {
				var body = parseBody(config.data);
				var username = String(body.username || '').trim();
				var password = String(body.password || '');
				var account = data.accounts && data.accounts[username];
				if (!account || account.password !== password) {
					return rejectResponse(config, 401, '用户名或密码错误');
				}
				var user = {
					id: account.id,
					username: username,
					name: account.name,
					group: account.group,
				};
				var result = {
					tokenType: 'Bearer',
					expiresIn: 3600,
					user: user,
				};
				if (useToken) {
					result.token = createToken(username);
				}
				if (useSession) {
					writeSessionCookie(username);
				}
				return makeResponse(config, 200, {
					status: 'success',
					code: 0,
					message: '登录成功',
					data: result,
				});
			}

			if (url === '/admin/logout' && method === 'post') {
				clearSessionCookie();
				return makeResponse(config, 200, {
					status: 'success',
					code: 0,
					message: '退出成功',
					data: null,
				});
			}

			if (url === '/admin/me' || url === '/api/dashboard' || url === '/api/user.json') {
				var tokenSubject = useToken ? verifyToken(getBearer(config), data) : null;
				var sessionSubject = useSession ? verifySession(readSessionCookie(), data) : null;
				var subject = tokenSubject || sessionSubject;
				if (!subject) {
					return rejectResponse(config, 401, '登录状态无效或已过期');
				}
				if (url === '/admin/me') {
					var me = data.accounts[subject];
					return makeResponse(config, 200, {
						status: 'success',
						code: 0,
						message: 'ok',
						data: {
							username: subject,
							name: me.name,
							group: me.group,
						},
					});
				}
				if (url === '/api/dashboard') {
					return makeResponse(config, 200, {
						status: 'success',
						code: 0,
						message: 'ok',
						data: data.dashboard || {},
					});
				}
				var users = data.users || [];
				return makeResponse(config, 200, {
					code: 0,
					msg: '',
					count: users.length,
					data: users,
				});
			}

			return rejectResponse(config, 404, 'Mock 接口不存在');
		});
	}

	// 全局鉴权：单次配置传 meta: { auth: false } 可跳过
	axios.interceptors.request.use(function (config) {
		var meta = config.meta || {};
		if (meta.auth !== false) {
			if (useToken) {
				var token = readToken();
				if (token && !hasAuthHeader(config.headers)) {
					var value = 'Bearer ' + token;
					if (config.headers && typeof config.headers.set === 'function') {
						config.headers.set('Authorization', value);
					} else {
						config.headers = config.headers || {};
						config.headers.Authorization = value;
					}
				}
			}
			if (useSession && config.withCredentials !== true) {
				config.withCredentials = true;
			}
		}
		if (mockEnabled && isMockEndpoint(config.url)) {
			config.adapter = mockAdapter;
		}
		return config;
	});

	// 统一响应解包：status === 'success' 的信封返回 data，其余保持 axios 原生结构
	axios.interceptors.response.use(function (response) {
		var data = response.data;
		if (data && data.status === 'success') {
			response.data = data.data !== undefined ? data.data : data;
		}
		return response;
	});
})();
