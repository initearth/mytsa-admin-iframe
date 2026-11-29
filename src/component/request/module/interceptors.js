layui.define([], function (exports) {
	'use strict';

	function createInterceptorManager() {
		var handlers = [];

		return {
			use: function (onFulfilled, onRejected) {
				var handler = {
					onFulfilled: typeof onFulfilled === 'function' ? onFulfilled : undefined,
					onRejected: typeof onRejected === 'function' ? onRejected : undefined,
				};
				handlers.push(handler);
				return handler;
			},
			eject: function (id) {
				var index = handlers.indexOf(id);
				if (index >= 0) {
					handlers.splice(index, 1);
					return true;
				}
				return false;
			},
			clear: function () {
				handlers.length = 0;
			},
			size: function () {
				return handlers.length;
			},
			run: function (initial) {
				return handlers.reduce(function (chain, handler) {
					return chain.then(handler.onFulfilled, handler.onRejected);
				}, Promise.resolve(initial));
			},
		};
	}

	exports('requestInterceptors', {
		createInterceptorManager: createInterceptorManager,
	});
});
