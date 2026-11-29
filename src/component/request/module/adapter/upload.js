layui.define(['requestError', 'requestAjax'], function (exports) {
	'use strict';

	var requestError = layui.requestError;
	var ajax = layui.requestAjax;
	var CODES = requestError.CODES;
	var RequestError = requestError.RequestError;

	function isFormData(value) {
		return (
			typeof FormData !== 'undefined' &&
			typeof value === 'object' &&
			value instanceof FormData
		);
	}

	function appendValue(form, key, value) {
		if (value === undefined || value === null) {
			return;
		}
		if (Array.isArray(value)) {
			value.forEach(function (item) {
				appendValue(form, key, item);
			});
			return;
		}
		form.append(key, value);
	}

	function buildFormData(config) {
		if (typeof FormData !== 'function') {
			throw new Error('当前环境不支持 FormData');
		}
		var form = isFormData(config.formData) ? config.formData : new FormData();
		if (!isFormData(config.formData) && config.formData) {
			Object.keys(config.formData).forEach(function (key) {
				appendValue(form, key, config.formData[key]);
			});
		}
		var fileName = config.fileName || (config.file && config.file.name);
		if (fileName) {
			form.append(config.name || 'file', config.file, fileName);
		} else {
			form.append(config.name || 'file', config.file);
		}
		return form;
	}

	function uploadAdapter(config) {
		if (config.file === undefined || config.file === null) {
			return Promise.reject(
				new RequestError('上传文件不能为空', {
					code: CODES.INVALID_CONFIG,
					config: config,
				})
			);
		}

		var form;
		try {
			form = buildFormData(config);
		} catch (error) {
			return Promise.reject(
				requestError.from(error, {
					code: CODES.INVALID_CONFIG,
					message: '构造上传数据失败',
					config: config,
				})
			);
		}

		var responseType = config.responseType === 'json' ? '' : config.responseType;
		return ajax.createXHRTransport(config, {
			method: config.method || 'POST',
			body: form,
			responseType: responseType,
			onUploadProgress: config.onUploadProgress,
			onDownloadProgress: config.onDownloadProgress,
		});
	}

	exports('requestUpload', uploadAdapter);
});
