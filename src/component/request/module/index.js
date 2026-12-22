layui.define([], function (exports) {
	'use strict';

	var axios = window.axios;

	if (!axios) {
		throw new Error('axios 未加载：请先引入 component/axios/axios.min.js');
	}

	exports('request', window.MYTSA_HTTP || axios);
});
