// 统一存储工具：localStorage / sessionStorage 的安全读写。
// 同时作为 layui 模块（storage）与 iframe 子页可直接引入的同步全局（window.MytsaStorage）提供。
(function (global) {
	'use strict';

	// 隐私模式、禁用 Cookie 或配额不足时，访问存储本身就可能抛异常
	function resolveStorage(type) {
		try {
			return type === 'session' ? global.sessionStorage : global.localStorage;
		} catch (error) {
			return null;
		}
	}

	// prefix 用于同源多站点隔离，key 存在时拼在业务键之前
	function createStore(type, prefix) {
		var keyPrefix = prefix || '';

		function fullKey(key) {
			return keyPrefix + key;
		}

		function get(key) {
			var storage = resolveStorage(type);
			if (!storage) {
				return null;
			}
			try {
				return storage.getItem(fullKey(key));
			} catch (error) {
				return null;
			}
		}

		function set(key, value) {
			var storage = resolveStorage(type);
			if (!storage) {
				return false;
			}
			try {
				storage.setItem(fullKey(key), value);
				return true;
			} catch (error) {
				// 存储不可用时忽略，配置仅在本次会话生效
				return false;
			}
		}

		function setMany(values) {
			var storage = resolveStorage(type);
			if (!storage) {
				return false;
			}
			var success = true;
			Object.keys(values || {}).forEach(function (key) {
				try {
					storage.setItem(fullKey(key), values[key]);
				} catch (error) {
					success = false;
				}
			});
			return success;
		}

		function remove(key) {
			var storage = resolveStorage(type);
			if (!storage) {
				return;
			}
			try {
				storage.removeItem(fullKey(key));
			} catch (error) {
				// 忽略
			}
		}

		// 读写均通过闭包引用实现，不依赖调用时的 this：
		// 方法被解绑（const { getJSON } = store）后依然可用
		function getJSON(key) {
			var raw = get(key);
			if (raw === null || raw === '') {
				return null;
			}
			try {
				return JSON.parse(raw);
			} catch (error) {
				return null;
			}
		}

		function setJSON(key, value) {
			return set(key, JSON.stringify(value));
		}

		return {
			get: get,
			set: set,
			setMany: setMany,
			remove: remove,
			getJSON: getJSON,
			setJSON: setJSON,
		};
	}

	var api = {
		createStore: createStore,
		local: function (prefix) {
			return createStore('local', prefix);
		},
		session: function (prefix) {
			return createStore('session', prefix);
		},
	};

	// iframe 子页以普通 script 引入，需要保证 iframe.js 首屏能同步读取主题缓存
	global.MytsaStorage = api;

	if (global.layui && typeof global.layui.define === 'function') {
		global.layui.define(function (exports) {
			exports('storage', api);
		});
	}
})(window);
