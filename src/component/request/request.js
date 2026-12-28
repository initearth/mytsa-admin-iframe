layui.define([], function (exports) {
	'use strict';

	var axios = window.axios;

	if (!axios) {
		throw new Error('axios 未加载：请先引入 component/axios/axios.min.js');
	}

	// 项目自有实例由 theme/request/js/request.config.js 装配，导出给 layui 模块使用
	exports('request', window.MYTSA_HTTP);
});
