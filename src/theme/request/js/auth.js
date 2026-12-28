/**
 * Session 认证策略：受控 API 统一通过 Cookie 携带会话凭据。
 *
 * 前端只控制 withCredentials；会话 Cookie 由服务端下发（HttpOnly），
 * 仅在静态 Mock 环境下由 mock-adapter.js 写入用于本地演示。
 * 任意受控请求返回 401 时统一清理会话并通知页面跳转登录页。
 */
(function () {
	'use strict';

	if (window.MYTSA_AUTH) {
		return;
	}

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
		scope: scope,
		session: {
			cookieName: 'mytsa:' + scope + ':mytsa-session',
			withCredentials: true,
			ttl: 60 * 60 * 1000,
		},
		// 受控 API 前缀：仅这些路径开启 session 凭据
		apiPrefixes: ['/admin', '/api'],
	};

	window.MYTSA_SITE_SCOPE = scope;
	window.MYTSA_AUTH_CONFIG = config;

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

	function issue(username, secret) {
		var now = Date.now();
		var payload = {
			sub: username,
			iat: now,
			exp: now + config.session.ttl,
		};
		var body = utf8ToBase64Url(JSON.stringify(payload));
		return 'session.' + body + '.' + checksum(body + secret);
	}

	function verify(value, data, secret) {
		var text = String(value || '');
		if (text.indexOf('session.') !== 0) {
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

	function cookieNameFor(targetScope) {
		if (!targetScope || targetScope === config.scope) {
			return config.session.cookieName;
		}
		return 'mytsa:' + targetScope + ':mytsa-session';
	}

	function readSession(targetScope) {
		if (typeof document === 'undefined') {
			return '';
		}
		var prefix = encodeURIComponent(cookieNameFor(targetScope)) + '=';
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
		if (typeof document === 'undefined') {
			return false;
		}
		var value = issue(username, secret);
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

	// 受控 API 开启 Cookie 凭据；不覆盖调用方显式声明的 withCredentials
	function attach(requestConfig, controlled) {
		var meta = requestConfig.meta || {};
		if (meta.auth === false || !controlled) {
			return requestConfig;
		}
		if (requestConfig.withCredentials === undefined) {
			requestConfig.withCredentials = config.session.withCredentials;
		}
		return requestConfig;
	}

	function resolveSubject(credentials, verifySession) {
		return verifySession(credentials && credentials.session, credentials && credentials.data);
	}

	// Session Cookie 由服务端响应下发，前端无需保存令牌
	function acceptLogin() {
		return { ok: true };
	}

	function revoke() {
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
		readSession: readSession,
		writeSession: writeSession,
		clearSession: clearSession,
		attach: attach,
		resolveSubject: resolveSubject,
		acceptLogin: acceptLogin,
		revoke: revoke,
		onUnauthorized: onUnauthorized,
		notifyUnauthorized: notifyUnauthorized,
	};
})();
