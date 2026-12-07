/**
 * 全局请求基础配置（所有页面共用的 request 默认值）。
 *
 * request 模块（component/request）在合并配置时以最低优先级读取
 * window.REQUEST_GLOBAL_DEFAULTS，优先级从低到高为：
 *   模块内置默认值 < 本文件全局配置 < 实例 defaults < 单次配置
 * headers / meta / params / envelope 为按字段合并，其余字段整体覆盖。
 *
 * 需要调整全局请求行为时只改本文件；需要运行时动态调整时可用
 * layui.request.setGlobalDefaults(partial)。
 */
(function () {
	'use strict';

	window.REQUEST_GLOBAL_DEFAULTS = {
		// 基础地址：与 url 拼接（url 为绝对地址时不拼接），部署到后端时改为网关地址即可
		baseURL: '',
		// 统一超时（毫秒）：全局收紧默认的 30000
		timeout: 10000,
		// 统一请求头：与实例 / 单次配置的 headers 按字段合并
		headers: {
			'X-Requested-With': 'XMLHttpRequest',
			Accept: 'application/json, text/plain, */*',
		},
		// 全局令牌鉴权：登录成功后把令牌写入 localStorage（键见 storageKey），
		// 此后所有请求自动携带 Authorization: Bearer <token>；
		// 免鉴权接口（如登录本身）在单次配置传 meta: { auth: false } 跳过；
		// 令牌失效需要刷新重试时，使用实例级 request.createAuthInterceptor 插件（优先级更高）。
		// scope 用于按站点隔离令牌，存储键为 mytsa:<scope>:<storageKey>，
		// 与 storage.js 的站点前缀保持一致；需与 mytsa.config.json 的 site.scope 保持一致。
		auth: {
			header: 'Authorization',
			scheme: 'Bearer',
			storageKey: 'mytsa-token',
			scope: 'default',
		},
		// 业务失败信封：HTTP 2xx 但响应显式声明失败状态（status=fail）时，
		// 抛出 ERR_BUSINESS，避免调用方把业务失败当成成功；
		// 完整信封保留在 error.response.data，与 4xx/5xx 路径的读法一致。
		// 置为 false 可关闭该判定，失败信封将原样返回给调用方。
		envelope: {
			statusKey: 'status',
			failValue: 'fail',
			throwOnFail: true,
		},
		// 统一响应解包：适配 restful 信封（成功 2xx + success，失败 4xx/5xx + fail）
		// restful 严格模式信封 { status, code, message, data, error }：
		//   - 成功（status=success）时解包，返回 data 作为 res.data；
		//   - 失败（status=fail）时保留完整信封，便于调用方读取 code / message；
		//   - 非信封响应（本地 JSON、第三方接口）原样返回。
		transformResponse: function (data, raw, config) {
			var payload = data;
			if (!config || config.responseType === 'json') {
				if (payload === undefined || payload === null || payload === '') {
					return null;
				}
				// 自定义转换器会绕过模块内置的 JSON 解析，这里显式解析 XHR 原始文本
				if (typeof payload === 'string') {
					payload = JSON.parse(payload);
				}
			}
			// 仅当响应显式声明 status 时才按信封解包：
			//   - status === 'success'：解包，返回 data 作为 res.data；
			//   - status === 'fail'：保留完整信封，便于调用方读取 code / message；
			//   - 未声明 status：视为普通响应原样返回，避免误吞 count 等同级字段。
			if (payload && payload.status === 'success') {
				return payload.data !== undefined ? payload.data : payload;
			}
			return payload;
		},
	};
})();
