layui.define([], function (exports) {
	'use strict';

	function noop() {}

	function createSource() {
		if (typeof AbortController === 'function') {
			var controller = new AbortController();
			return {
				signal: controller.signal,
				cancel: function (reason) {
					controller.abort(reason);
				},
			};
		}

		var listeners = [];
		var signal = {
			aborted: false,
			reason: undefined,
			onabort: null,
			addEventListener: function (type, handler) {
				if (
					type === 'abort' &&
					typeof handler === 'function' &&
					listeners.indexOf(handler) < 0
				) {
					listeners.push(handler);
				}
			},
			removeEventListener: function (type, handler) {
				if (type !== 'abort') {
					return;
				}
				var index = listeners.indexOf(handler);
				if (index >= 0) {
					listeners.splice(index, 1);
				}
			},
		};

		return {
			signal: signal,
			cancel: function (reason) {
				if (signal.aborted) {
					return;
				}
				signal.aborted = true;
				signal.reason = reason;
				var event = { type: 'abort', target: signal };
				listeners.slice().forEach(function (handler) {
					handler(event);
				});
				if (typeof signal.onabort === 'function') {
					signal.onabort(event);
				}
			},
		};
	}

	function isAborted(signal) {
		return Boolean(signal && signal.aborted);
	}

	function reason(signal) {
		if (!signal) {
			return undefined;
		}
		return signal.reason;
	}

	function onAbort(signal, handler) {
		if (!signal) {
			return noop;
		}
		if (isAborted(signal)) {
			handler({ type: 'abort', target: signal });
			return noop;
		}
		if (typeof signal.addEventListener === 'function') {
			signal.addEventListener('abort', handler, { once: true });
			return function () {
				if (typeof signal.removeEventListener === 'function') {
					signal.removeEventListener('abort', handler);
				}
			};
		}
		var previous = signal.onabort;
		var wrapped = function (event) {
			if (typeof previous === 'function') {
				previous(event);
			}
			handler(event);
		};
		signal.onabort = wrapped;
		return function () {
			if (signal.onabort === wrapped) {
				signal.onabort = previous;
			}
		};
	}

	exports('requestCancel', {
		noop: noop,
		createSource: createSource,
		isAborted: isAborted,
		reason: reason,
		onAbort: onAbort,
	});
});
