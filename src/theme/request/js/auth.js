/**
 * 双凭据认证策略：token 与 session 分开配置，登录判定统一为 both（任一有效）。
 *
 * token 由前端持有并注入 Authorization；session 由浏览器托管 HttpOnly Cookie，
 * 前端仅控制 withCredentials。两种凭据的签发/校验/撤销共用一套策略。
 */
(function () {
	'use strict';

	if (window.MYTSA_AUTH) {
		return;
	}

	var modeInput = String(window.MYTSA_AUTH_MODE || 'both').toLowerCase();
	var mode = ['token', 'session', 'both'].indexOf(modeInput) >= 0 ? modeInput : 'both';
	window.MYTSA_AUTH_MODE = mode;

	function getScope() {
		try {
			var search = (window.location && window.location.search) || '';
			var match = /(?:^|[?&])mytsa_scope=([^&]*)/.exec(search);
			var scope = match ? decodeURIComponent(match[1]) : 'default';
			return /^[a-z0-9_-]+$/i.test(scope) ? scope : 'default';
		} catch (error) {
			return 'default';
		}
	}

	var scope = getScope();
	var config = {
		mode: mode,
		scope: scope,
		token: {
			enabled: mode === 'token' || mode === 'both',
			storageKey: 'mytsa:' + scope + ':mytsa-token',
			header: 'Authorization',
			scheme: 'Bearer',
			ttl: 60 * 60 * 1000,
		},
		session: {
			enabled: mode === 'session' || mode === 'both',
			cookieName: 'mytsa:' + scope + ':mytsa-session',
			withCredentials: true,
			ttl: 60 * 60 * 1000,
		},
		// 受控 API 前缀：仅这些路径同时走 token 与 session 双通道
		apiPrefixes: ['/admin', '/api'],
	};

	window.MYTSA_SITE_SCOPE = scope;
	window.MYTSA_AUTH_STORAGE_KEY = config.token.storageKey;
	window.MYTSA_AUTH_CONFIG = config;

	var revokedTokens = new Set();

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

	function issue(username, prefix, secret) {
		var now = Date.now();
		var payload = {
			sub: username,
			iat: now,
			exp: now + (prefix === 'session' ? config.session.ttl : config.token.ttl),
		};
		var body = utf8ToBase64Url(JSON.stringify(payload));
		return prefix + '.' + body + '.' + checksum(body + secret);
	}

	function verify(value, prefix, data, secret) {
		var text = String(value || '');
		if (text.indexOf(prefix + '.') !== 0 || revokedTokens.has(text)) {
			return null;
		}
		var parts = text.split('.');
		if (parts.length !== 3 || checksum(parts[1] + secret) !== parts[2]) {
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

	function readRawToken() {
		try {
			return localStorage.getItem(config.token.storageKey) || '';
		} catch (error) {
			return '';
		}
	}

	function tokenExpired(token) {
		var parts = String(token || '').split('.');
		if (parts.length < 2) {
			return false;
		}
		try {
			var payload = JSON.parse(base64UrlToUtf8(parts[1]));
			return Boolean(payload && payload.exp && payload.exp <= Date.now());
		} catch (error) {
			return false;
		}
	}

	function readToken() {
		if (!config.token.enabled) {
			return '';
		}
		var token = readRawToken();
		if (token && tokenExpired(token)) {
			clearToken();
			return '';
		}
		return token;
	}

	function writeToken(token) {
		if (!config.token.enabled) {
			return false;
		}
		localStorage.setItem(config.token.storageKey, String(token || ''));
		return true;
	}

	function clearToken() {
		try {
			localStorage.removeItem(config.token.storageKey);
		} catch (error) {
			// 存储不可用时仍继续清理会话凭据
		}
	}

	function readSession() {
		if (!config.session.enabled || typeof document === 'undefined') {
			return '';
		}
		var prefix = encodeURIComponent(config.session.cookieName) + '=';
		var parts = String(document.cookie || '').split(';');
		for (var i = 0; i < parts.length; i += 1) {
			var item = parts[i].trim();
			if (item.indexOf(prefix) === 0) {
				return decodeURIComponent(item.slice(prefix.length));
			}
		}
		return '';
	}

	function writeSession(username, secret) {
		if (!config.session.enabled || typeof document === 'undefined') {
			return false;
		}
		var value = issue(username, 'session', secret);
		document.cookie =
			encodeURIComponent(config.session.cookieName) +
			'=' +
			encodeURIComponent(value) +
			'; Path=/; SameSite=Lax';
		return true;
	}

	function clearSession() {
		if (typeof document === 'undefined') {
			return;
		}
		document.cookie =
			encodeURIComponent(config.session.cookieName) + '=; Path=/; Max-Age=0; SameSite=Lax';
	}

	function hasAuthHeader(headers) {
		if (!headers) {
			return false;
		}
		if (typeof headers.has === 'function') {
			return headers.has(config.token.header);
		}
		return Object.keys(headers).some(function (name) {
			return name.toLowerCase() === config.token.header.toLowerCase();
		});
	}

	function getBearer(requestConfig) {
		var headers = (requestConfig && requestConfig.headers) || {};
		var value =
			typeof headers.get === 'function'
				? headers.get(config.token.header) ||
					headers.get(config.token.header.toLowerCase()) ||
					''
				: headers[config.token.header] || headers[config.token.header.toLowerCase()] || '';
		var match = new RegExp('^' + config.token.scheme + '\\s+(.+)$', 'i').exec(
			String(value || '')
		);
		return match ? match[1] : '';
	}

	// 双凭据注入：受控 API 同时保留 token 与 session 两条通道
	function attach(requestConfig, controlled) {
		var meta = requestConfig.meta || {};
		if (meta.auth === false || !controlled) {
			return requestConfig;
		}
		if (config.token.enabled) {
			var token = readToken();
			if (token && !hasAuthHeader(requestConfig.headers)) {
				var value = config.token.scheme + ' ' + token;
				if (requestConfig.headers && typeof requestConfig.headers.set === 'function') {
					requestConfig.headers.set(config.token.header, value);
				} else {
					requestConfig.headers = requestConfig.headers || {};
					requestConfig.headers[config.token.header] = value;
				}
			}
		}
		if (config.session.enabled && requestConfig.withCredentials === undefined) {
			requestConfig.withCredentials = config.session.withCredentials;
		}
		return requestConfig;
	}

	// both 模式的唯一 OR 判定入口
	function resolveSubject(credentials, verifyToken, verifySession) {
		var tokenSubject = config.token.enabled
			? verifyToken(credentials && credentials.token, credentials && credentials.data)
			: null;
		var sessionSubject = config.session.enabled
			? verifySession(credentials && credentials.session, credentials && credentials.data)
			: null;
		if (mode === 'token') {
			return tokenSubject;
		}
		if (mode === 'session') {
			return sessionSubject;
		}
		return tokenSubject || sessionSubject;
	}

	function acceptLogin(payload) {
		var body = payload || {};
		var token = body.token || (body.data && body.data.token);
		if (mode === 'token' && !token) {
			return { ok: false, message: '登录失败：未返回有效令牌' };
		}
		if (token && config.token.enabled) {
			try {
				writeToken(token);
			} catch (error) {
				return { ok: false, message: '登录失败：无法保存登录状态' };
			}
		}
		// session 模式下 Cookie 由后端在响应中下发，前端无需读取
		return { ok: true };
	}

	function revokeCredential(token) {
		var value = String(token || '');
		if (value) {
			revokedTokens.add(value);
		}
	}

	function revoke() {
		clearToken();
		clearSession();
	}

	var unauthorizedHandler = null;
	var notifying = false;

	function onUnauthorized(handler) {
		unauthorizedHandler = typeof handler === 'function' ? handler : null;
	}

	function notifyUnauthorized() {
		revoke();
		if (notifying) {
			return;
		}
		notifying = true;
		try {
			if (unauthorizedHandler) {
				unauthorizedHandler();
			}
		} finally {
			notifying = false;
		}
	}

	window.MYTSA_AUTH = {
		config: config,
		getConfig: function () {
			return config;
		},
		utf8ToBase64Url: utf8ToBase64Url,
		base64UrlToUtf8: base64UrlToUtf8,
		issue: issue,
		verify: verify,
		readToken: readToken,
		writeToken: writeToken,
		clearToken: clearToken,
		readSession: readSession,
		writeSession: writeSession,
		clearSession: clearSession,
		getBearer: getBearer,
		attach: attach,
		resolveSubject: resolveSubject,
		acceptLogin: acceptLogin,
		revokeCredential: revokeCredential,
		revoke: revoke,
		onUnauthorized: onUnauthorized,
		notifyUnauthorized: notifyUnauthorized,
	};
})();
