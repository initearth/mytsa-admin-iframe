/**
 * 请求客户端：创建项目自有 axios 实例，装配认证策略与静态 Mock 适配器。
 *
 * 加载顺序：axios.min.js → auth.js → mock-adapter.js → request.config.js → request.js。
 * layui.request 导出本实例，全局 window.axios 保持原始状态。
 */
(function () {
	'use strict';

	if (
		!window.axios ||
		!window.MYTSA_AUTH ||
		!window.MYTSA_CREATE_MOCK_ADAPTER ||
		window.MYTSA_HTTP
	) {
		return;
	}

	var axios = window.axios;
	var auth = window.MYTSA_AUTH;
	var mock = window.MYTSA_CREATE_MOCK_ADAPTER({ axios: axios, auth: auth });
	var cfg = auth.getConfig();

	var defaults = {
		baseURL: '',
		timeout: 10000,
		// 受控 API 由 auth.attach 统一开启 session Cookie 凭据
		headers: {
			common: {
				'X-Requested-With': 'XMLHttpRequest',
				Accept: 'application/json, text/plain, */*',
			},
		},
	};

	var http = axios.create(defaults);
	window.MYTSA_HTTP = http;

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

	// 仅受控 API 走双凭据注入与响应信封解包，静态资源与第三方地址保持原生行为
	function isControlledApi(config) {
		var url = String((config && config.url) || '')
			.split(/[?#]/)[0]
			.replace(/\\/g, '/');
		var origin = getOrigin();
		if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
			if (!origin || url.slice(0, origin.length).toLowerCase() !== origin.toLowerCase()) {
				return false;
			}
			url = url.slice(origin.length);
		}
		if (url.indexOf('//') === 0 || url.charAt(0) !== '/') {
			return false;
		}
		var path = url.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
		return cfg.apiPrefixes.some(function (prefix) {
			return path === prefix || path.indexOf(prefix + '/') === 0;
		});
	}

	http.interceptors.request.use(function (config) {
		// 显式传入的函数 adapter 优先；axios 预填的默认 adapter 数组可由 Mock 接管
		if (typeof config.adapter !== 'function' && mock.isMockEndpoint(config)) {
			config.adapter = mock.adapter;
		}
		return auth.attach(config, isControlledApi(config));
	});

	http.interceptors.response.use(
		function (response) {
			var config = response.config || {};
			var meta = config.meta || {};
			var data = response.data;
			if (
				meta.envelope !== false &&
				isControlledApi(config) &&
				data &&
				data.status === 'success'
			) {
				response.data = data.data !== undefined ? data.data : data;
			}
			return response;
		},
		function (error) {
			var config = (error && error.config) || {};
			var meta = config.meta || {};
			var status = error && error.response && error.response.status;
			if (
				status === 401 &&
				meta.auth !== false &&
				meta.handle401 !== false &&
				isControlledApi(config)
			) {
				auth.notifyUnauthorized();
			}
			return Promise.reject(error);
		}
	);
})();
