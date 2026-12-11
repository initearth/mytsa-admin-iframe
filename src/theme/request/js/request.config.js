/**
 * axios 全局配置（所有页面共用的默认值）。
 *
 * 页面加载顺序：axios.min.js → request.config.js → request.js。
 * request.js 注册的 Layui 模块直接导出 window.axios，因此这里配置的就是 axios 全局实例。
 */
(function () {
	'use strict';

	if (!window.axios || window.__MYTSA_AXIOS_CONFIG__) {
		return;
	}

	var axios = window.axios;
	window.__MYTSA_AXIOS_CONFIG__ = true;

	var defaults = {
		baseURL: '',
		timeout: 10000,
		withCredentials: false,
		validateStatus: function (status) {
			return status >= 200 && status < 300;
		},
	};

	window.MYTSA_REQUEST_DEFAULTS = defaults;
	// 与站点 scope 隔离的令牌键，登录、登出与请求拦截器共用
	window.MYTSA_AUTH_STORAGE_KEY = 'mytsa:default:mytsa-token';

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

	// 全局令牌鉴权：单次配置传 meta: { auth: false } 可跳过
	axios.interceptors.request.use(function (config) {
		var meta = config.meta || {};
		if (meta.auth === false) {
			return config;
		}
		var token = readToken();
		if (!token || hasAuthHeader(config.headers)) {
			return config;
		}
		var value = 'Bearer ' + token;
		if (config.headers && typeof config.headers.set === 'function') {
			config.headers.set('Authorization', value);
		} else {
			config.headers = config.headers || {};
			config.headers.Authorization = value;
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
