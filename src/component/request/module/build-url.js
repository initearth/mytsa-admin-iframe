layui.define([], function (exports) {
	'use strict';

	function isAbsolute(url) {
		return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url);
	}

	function encode(value) {
		return encodeURIComponent(String(value));
	}

	function defaultSerializer(params) {
		if (!params) {
			return '';
		}
		if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) {
			return params.toString();
		}
		var pairs = [];
		Object.keys(params).forEach(function (key) {
			var value = params[key];
			if (value === undefined || value === null) {
				return;
			}
			if (Array.isArray(value)) {
				value.forEach(function (item) {
					if (item !== undefined && item !== null) {
						pairs.push(encode(key) + '=' + encode(item));
					}
				});
				return;
			}
			if (Object.prototype.toString.call(value) === '[object Object]') {
				value = JSON.stringify(value);
			}
			pairs.push(encode(key) + '=' + encode(value));
		});
		return pairs.join('&');
	}

	function join(baseURL, url) {
		var value = String(url || '');
		var base = String(baseURL || '');
		if (!base || isAbsolute(value)) {
			return value;
		}
		return base.replace(/\/+$/, '') + '/' + value.replace(/^\/+/, '');
	}

	function buildURL(baseURL, url, params, serializer) {
		var full = join(baseURL, url);
		var hash = '';
		var hashIndex = full.indexOf('#');
		if (hashIndex >= 0) {
			hash = full.substring(hashIndex);
			full = full.substring(0, hashIndex);
		}

		var query =
			serializer === null || serializer === undefined
				? defaultSerializer(params)
				: serializer(params);
		if (query) {
			full += (full.indexOf('?') >= 0 ? '&' : '?') + String(query).replace(/^[?&]+/, '');
		}
		return full + hash;
	}

	exports('requestUrl', {
		isAbsolute: isAbsolute,
		defaultSerializer: defaultSerializer,
		join: join,
		buildURL: buildURL,
	});
});
