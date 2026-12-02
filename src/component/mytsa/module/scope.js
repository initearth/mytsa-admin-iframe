layui.define(function (exports) {
	'use strict';

	var MOD_NAME = 'scope';

	// 给 iframe 地址追加站点标识，子页据此读取同站点的主题缓存
	function appendScope(url, scope) {
		var value = String(url || '');
		if (
			!scope ||
			/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value) ||
			/[?&]mytsa_scope=/.test(value)
		) {
			return value;
		}
		var hash = '';
		var hashIndex = value.indexOf('#');
		if (hashIndex >= 0) {
			hash = value.slice(hashIndex);
			value = value.slice(0, hashIndex);
		}
		var sep = value.indexOf('?') >= 0 ? '&' : '?';
		return value + sep + 'mytsa_scope=' + encodeURIComponent(scope) + hash;
	}

	exports(MOD_NAME, { appendScope: appendScope });
});
