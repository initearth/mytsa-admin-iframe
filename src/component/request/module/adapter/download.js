layui.define(['requestError', 'requestAjax'], function (exports) {
	'use strict';

	var ajax = layui.requestAjax;

	function headerValue(header, name) {
		var target = String(name).toLowerCase();
		var keys = Object.keys(header || {});
		for (var i = 0; i < keys.length; i += 1) {
			if (keys[i].toLowerCase() === target) {
				return header[keys[i]];
			}
		}
		return '';
	}

	function cleanFileName(value) {
		return (
			String(value || '')
				.replace(/^\s+|\s+$/g, '')
				.replace(/[\\/:*?"<>|]+/g, '_') || 'download'
		);
	}

	function decodeFileName(value) {
		try {
			return decodeURIComponent(value);
		} catch (error) {
			return value;
		}
	}

	function resolveFileName(config, header) {
		var disposition = String(headerValue(header, 'Content-Disposition') || '');
		var encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition);
		if (encoded && encoded[1]) {
			return cleanFileName(decodeFileName(encoded[1].replace(/^"|"$/g, '')));
		}
		var plain = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition);
		if (plain) {
			return cleanFileName((plain[1] || plain[2] || '').trim());
		}
		if (config.fileName) {
			return cleanFileName(config.fileName);
		}
		var url = String(config.url || '').split(/[?#]/)[0];
		var matched = /\/([^/]+)$/.exec(url);
		return cleanFileName(matched ? decodeFileName(matched[1]) : 'download');
	}

	function saveBlob(blob, fileName) {
		if (
			typeof document === 'undefined' ||
			typeof URL === 'undefined' ||
			typeof URL.createObjectURL !== 'function'
		) {
			return false;
		}
		var objectURL = URL.createObjectURL(blob);
		var link = document.createElement('a');
		link.href = objectURL;
		link.download = fileName;
		if (document.body && typeof document.body.appendChild === 'function') {
			document.body.appendChild(link);
		}
		if (typeof link.click === 'function') {
			link.click();
		}
		if (document.body && typeof document.body.removeChild === 'function') {
			document.body.removeChild(link);
		}
		if (typeof URL.revokeObjectURL === 'function') {
			setTimeout(function () {
				URL.revokeObjectURL(objectURL);
			}, 0);
		}
		return true;
	}

	function downloadAdapter(config) {
		var responseType = config.responseType || 'blob';
		var transportType = responseType === 'json' ? '' : responseType;
		return ajax
			.createXHRTransport(config, {
				method: config.method || 'GET',
				body: ajax.prepareBody(config),
				responseType: transportType,
				onDownloadProgress: config.onDownloadProgress,
			})
			.then(function (response) {
				if (
					config.autoSave !== false &&
					typeof Blob !== 'undefined' &&
					response.data instanceof Blob
				) {
					saveBlob(response.data, resolveFileName(config, response.header));
				}
				return response;
			});
	}

	exports('requestDownload', {
		adapter: downloadAdapter,
		resolveFileName: resolveFileName,
		saveBlob: saveBlob,
	});
});
