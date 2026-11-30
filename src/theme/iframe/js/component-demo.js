layui.use(['jquery'], function () {
	'use strict';

	var $ = layui.jquery;
	var key = $('body').data('component') || '';
	var $content = $('.component-demo-content');

	// ?group=<id>：仅渲染 JSON groups 中对应分组的演示，供菜单按主题拆分页面
	var groupParam = (window.location.search || '').match(/[?&]group=([^&]+)/);
	var groupId = groupParam ? groupParam[1] : '';

	function esc(value) {
		return String(value === undefined || value === null ? '' : value)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	function demoCard(demo, index) {
		return [
			'<div class="layui-card layui-margin-bottom">',
			'<div class="layui-card-header">' + esc(demo.title || '示例 ' + (index + 1)) + '</div>',
			'<div class="layui-card-body"><div id="demo-' +
				esc(demo.id) +
				'">' +
				(demo.html || '') +
				'</div></div>',
			'</div>',
		].join('');
	}

	// Guide 页请求控制台预设：按分组提供交互参数（保存在 JS，避免演示数据 JSON 膨胀）
	var PLAYGROUNDS = {
		basic: { url: '../api/component-color.json', params: '{\n  "lang": "zh-CN"\n}' },
		config: { url: '../api/component-color.json', params: '{\n  "lang": "zh-CN"\n}' },
		interceptor: { url: '../api/component-color.json' },
		cancel: { url: '../api/mytsa.config.json', allowCancel: true, delay: 1500 },
		upload: { mode: 'upload' },
		download: { mode: 'download', url: '../api/mytsa.config.json' },
		error: { url: '../api/__not_found__.json' },
		auth: { url: '../api/component-color.json' },
		'auth-full': { url: '../api/component-color.json' },
		'normal-request': { url: '../api/component-color.json', params: '{\n  "lang": "zh-CN"\n}' },
	};

	function playgroundCard(preset) {
		var isAjax = !preset.mode || preset.mode === 'ajax';
		var html = [
			'<div class="layui-card layui-margin-bottom request-playground">',
			'<div class="layui-card-header">请求控制台</div>',
			'<div class="layui-card-body">',
		];
		if (isAjax) {
			html.push(
				'<div class="request-pg-row">' +
					'<select class="layui-input request-pg-method">' +
					['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
						.map(function (method) {
							return '<option value="' + method + '">' + method + '</option>';
						})
						.join('') +
					'</select>' +
					'<input type="text" class="layui-input request-pg-url" value="' +
					esc(preset.url || '') +
					'" placeholder="请求地址">' +
					'<button type="button" class="layui-btn layui-btn-normal request-pg-send">发送请求</button>' +
					(preset.allowCancel
						? '<button type="button" class="layui-btn layui-btn-primary request-pg-cancel" disabled>取消请求</button>'
						: '') +
					'</div>',
				'<div class="request-pg-row">' +
					'<textarea class="layui-textarea request-pg-params" rows="3" placeholder="查询参数（JSON 对象，可留空）">' +
					esc(preset.params || '') +
					'</textarea>' +
					'</div>',
				'<div class="request-pg-row request-pg-tuning">' +
					'<label>超时(ms) <input type="number" class="layui-input request-pg-timeout" value="' +
					(preset.timeout || 8000) +
					'"></label>' +
					(preset.allowCancel
						? '<label>模拟延迟(ms) <input type="number" class="layui-input request-pg-delay" value="' +
							(preset.delay || 0) +
							'"></label>'
						: '') +
					'</div>'
			);
		} else if (preset.mode === 'upload') {
			html.push(
				'<div class="request-pg-row">' +
					'<button type="button" class="layui-btn layui-btn-normal request-pg-file-btn">选择文件并上传</button>' +
					'<input type="file" class="request-pg-file layui-hide" />' +
					'</div>'
			);
		} else if (preset.mode === 'download') {
			html.push(
				'<div class="request-pg-row">' +
					'<input type="text" class="layui-input request-pg-url" value="' +
					esc(preset.url || '') +
					'" placeholder="下载地址">' +
					'<label class="request-pg-check"><input type="checkbox" class="request-pg-autosave" checked> 自动保存</label>' +
					'<button type="button" class="layui-btn layui-btn-normal request-pg-send">开始下载</button>' +
					'</div>'
			);
		}
		html.push(
			'<div class="request-pg-progress layui-hide"><div class="request-pg-progress-inner"></div></div>',
			'<div class="request-pg-status">待发送</div>',
			'<div class="request-demo-log request-pg-log layui-hide"></div>',
			'<div class="request-pg-history layui-hide"></div>',
			'</div>',
			'</div>'
		);
		return html.join('');
	}

	function render(data) {
		var sections = data.sections || [];
		var demos = data.demos || [];
		var group = null;
		if (groupId) {
			var matched = $.grep(data.groups || [], function (item) {
				return item.id === groupId;
			});
			group = matched[0] || null;
		}
		if (group) {
			$('.component-demo-title').text(group.title || data.title || key);
			$('.component-demo-desc').text(
				(
					$.grep(demos, function (demo) {
						return demo.group === group.title;
					})[0] || {}
				).groupDesc ||
					data.description ||
					''
			);
			sections = $.grep(sections, function (section) {
				return (group.sections || []).indexOf(section.title) >= 0;
			});
			demos = $.grep(demos, function (demo) {
				return demo.group === group.title;
			});
		} else {
			$('.component-demo-title').text(data.title || key);
			$('.component-demo-desc').text(data.description || '');
		}
		$('.component-demo-docs')
			.attr('href', data.docs || 'https://layui.dev/docs/2/')
			.text('官方文档');

		var html = '';
		sections.forEach(function (section) {
			html +=
				'<div class="layui-card layui-margin-bottom">' +
				'<div class="layui-card-header">' +
				esc(section.title || '') +
				'</div>' +
				'<div class="layui-card-body">' +
				(section.html || '') +
				'</div></div>';
		});
		var lastGroup = null;
		if (group && PLAYGROUNDS[group.id]) {
			html += playgroundCard(PLAYGROUNDS[group.id]);
		}
		demos.forEach(function (demo, index) {
			if (!group && demo.group && demo.group !== lastGroup) {
				html +=
					'<div class="component-demo-group">' +
					'<h2>' +
					esc(demo.group) +
					'</h2>' +
					(demo.groupDesc
						? '<p class="layui-text">' + esc(demo.groupDesc) + '</p>'
						: '') +
					'</div>';
				lastGroup = demo.group;
			}
			html += demoCard(demo, index);
		});
		if (group && group.code) {
			html +=
				'<div class="layui-card layui-margin-bottom">' +
				'<div class="layui-card-header">代码示例</div>' +
				'<div class="layui-card-body">' +
				'<pre class="layui-code" lay-title="' +
				esc(group.title || '') +
				' · 示例代码">' +
				group.code +
				'</pre></div></div>';
		}
		$content.html(html);

		var payload = $.extend({}, data, { demos: demos });
		var modules = data.modules || [];
		var ready = function () {
			init(payload);
			bindPlayground(group);
		};
		if (!modules.length) {
			ready();
			return;
		}
		layui.use(modules, ready);
	}

	// 请求控制台交互：Guide 页统一的交互式演示（真实 XHR + 模拟上传进度）
	function bindPlayground(group) {
		if (!group) {
			return;
		}
		var preset = PLAYGROUNDS[group.id];
		if (!preset) {
			return;
		}
		var request = layui.request;
		var $pg = $content.find('.request-playground');
		if (!$pg.length) {
			return;
		}

		var $send = $pg.find('.request-pg-send');
		var $cancel = $pg.find('.request-pg-cancel');
		var $status = $pg.find('.request-pg-status');
		var $log = $pg.find('.request-pg-log');
		var $bar = $pg.find('.request-pg-progress-inner');
		var $history = $pg.find('.request-pg-history');
		var http = request.createHttp({ timeout: preset.timeout || 8000 });
		var source = null;
		var pending = false;
		var startedAt = 0;
		var lastLabel = '';
		var history = [];

		function log(text) {
			$log.removeClass('layui-hide');
			$log.append('<div class="request-demo-line">' + esc(text) + '</div>');
		}

		function setStatus(text, state) {
			$status.text(text);
			$status.attr('class', 'request-pg-status' + (state ? ' request-pg-' + state : ''));
		}

		function setProgress(pct) {
			if (pct === null) {
				$pg.find('.request-pg-progress').addClass('layui-hide');
				$bar.css('width', '0%');
				return;
			}
			$pg.find('.request-pg-progress').removeClass('layui-hide');
			$bar.css('width', pct + '%');
		}

		function pushHistory(text) {
			history.unshift(text);
			history = history.slice(0, 5);
			$history.removeClass('layui-hide');
			$history.html(
				history
					.map(function (item) {
						return '<div class="request-pg-history-item">' + esc(item) + '</div>';
					})
					.join('')
			);
		}

		function begin(label) {
			pending = true;
			startedAt = Date.now();
			lastLabel = label;
			$send.prop('disabled', true);
			if ($cancel.length) {
				$cancel.prop('disabled', false);
			}
			setStatus('请求中…');
			log(label);
		}

		function finish(res) {
			var ms = Date.now() - startedAt;
			setStatus('✔ ' + (res.statusCode || 200) + ' · ' + ms + 'ms', 'ok');
			log('✔ 请求成功，耗时 ' + ms + 'ms');
			pushHistory(lastLabel + ' · ✔ ' + (res.statusCode || 200) + ' · ' + ms + 'ms');
			reset();
		}

		function fail(err) {
			var text = '✘ ' + (err.code || 'ERROR') + ': ' + (err.message || '');
			setStatus(text, 'err');
			log(text);
			pushHistory(lastLabel + ' · ✘ ' + (err.code || 'ERROR'));
			reset();
		}

		function reset() {
			setProgress(null);
			pending = false;
			$send.prop('disabled', false);
			if ($cancel.length) {
				$cancel.prop('disabled', true);
			}
		}

		if (!preset.mode || preset.mode === 'ajax') {
			$send.on('click', function () {
				if (pending) {
					return;
				}
				var rawParams = $.trim($pg.find('.request-pg-params').val() || '');
				var params = null;
				if (rawParams) {
					try {
						params = JSON.parse(rawParams);
					} catch (error) {
						setStatus('✘ 查询参数不是合法 JSON', 'err');
						return;
					}
					if (!params || typeof params !== 'object') {
						setStatus('✘ 查询参数必须是 JSON 对象', 'err');
						return;
					}
				}
				var url = $.trim($pg.find('.request-pg-url').val());
				if (!url) {
					setStatus('✘ 请求地址不能为空', 'err');
					return;
				}
				var delayMs = parseInt($pg.find('.request-pg-delay').val(), 10) || 0;
				var config = {
					url: url,
					method: $pg.find('.request-pg-method').val() || 'GET',
					params: params,
					timeout:
						parseInt($pg.find('.request-pg-timeout').val(), 10) ||
						preset.timeout ||
						8000,
				};
				var label = config.method + ' ' + url;
				if (preset.allowCancel) {
					source = request.createCancelSource();
					config.signal = source.signal;
					label += '（可取消）';
				}
				if (delayMs > 0) {
					config.adapter = function (delayed) {
						return new Promise(function (resolve, reject) {
							setTimeout(function () {
								layui.requestAjax.xhr(delayed).then(resolve, reject);
							}, delayMs);
						});
					};
					label += '，模拟延迟 ' + delayMs + 'ms';
				}
				begin(label);
				http.request(config).then(finish, fail);
			});
			$cancel.on('click', function () {
				if (source && pending) {
					log('已调用 source.cancel()');
					source.cancel('控制台手动取消');
				}
			});
			return;
		}

		if (preset.mode === 'upload') {
			var $file = $pg.find('.request-pg-file');
			$pg.find('.request-pg-file-btn').on('click', function () {
				$file[0].click();
			});
			$file.on('change', function () {
				var file = this.files && this.files[0];
				if (!file || pending) {
					return;
				}
				var total = file.size || 1;
				begin('开始上传 ' + file.name + '（' + file.size + ' 字节，模拟进度）');
				setProgress(0);
				http.upload('/api/mock/upload', {
					file: file,
					adapter: function (config) {
						return new Promise(function (resolve) {
							var sent = 0;
							var timer = setInterval(function () {
								sent = Math.min(total, sent + Math.ceil(total / 5));
								setProgress(Math.round((sent / total) * 100));
								if (typeof config.onUploadProgress === 'function') {
									config.onUploadProgress({ loaded: sent, total: total });
								}
								if (sent >= total) {
									clearInterval(timer);
									setTimeout(function () {
										resolve({
											statusCode: 200,
											header: {},
											data: { ok: true, name: file.name, size: file.size },
										});
									}, 150);
								}
							}, 120);
						});
					},
				}).then(function (res) {
					log('✔ 上传成功: ' + JSON.stringify(res.data));
					finish(res);
				}, fail);
			});
			return;
		}

		if (preset.mode === 'download') {
			$send.on('click', function () {
				if (pending) {
					return;
				}
				var url = $.trim($pg.find('.request-pg-url').val());
				if (!url) {
					setStatus('✘ 下载地址不能为空', 'err');
					return;
				}
				var autoSave = $pg.find('.request-pg-autosave').prop('checked');
				begin('GET ' + url + (autoSave ? '（blob + 自动保存）' : '（仅读取 blob）'));
				setProgress(0);
				http.download(url, {
					fileName: 'playground-download.json',
					autoSave: autoSave,
					onDownloadProgress: function (event) {
						if (event.total) {
							setProgress(Math.round((event.loaded / event.total) * 100));
						}
						log(
							'下载进度：' +
								event.loaded +
								(event.total ? '/' + event.total : '') +
								' 字节'
						);
					},
				}).then(function (res) {
					log(
						'✔ 下载完成，大小 ' +
							(res.data && res.data.size) +
							' 字节' +
							(autoSave ? '，已触发浏览器保存' : '')
					);
					finish(res);
				}, fail);
			});
		}
	}

	function optionsOf(demo) {
		var options = $.extend({}, demo, demo.options || {});
		if (options.id === demo.id) {
			delete options.id;
		}
		if (options.type === demo.type) {
			delete options.type;
		}
		delete options.title;
		delete options.options;
		delete options.template;
		options.elem = options.elem || '#demo-' + demo.id;
		return options;
	}

	function run(demo, callback) {
		try {
			callback(optionsOf(demo));
		} catch (error) {
			$('#demo-' + demo.id).html(
				'<div class="layui-text layui-font-red">示例初始化失败：' +
					esc(error.message) +
					'</div>'
			);
		}
	}

	var renderers = {
		form: function (demo) {
			$content.find('[data-indeterminate]').prop('indeterminate', true);
			layui.form.render(null, demo.filter || null);
		},
		table: function (demo) {
			run(demo, function (options) {
				layui.table.render(options);
			});
		},
		treeTable: function (demo) {
			run(demo, function (options) {
				layui.treeTable.render(options);
			});
		},
		tree: function (demo) {
			run(demo, function (options) {
				layui.tree.render(options);
			});
		},
		laypage: function (demo) {
			run(demo, function (options) {
				layui.laypage.render(options);
			});
		},
		carousel: function (demo) {
			run(demo, function (options) {
				layui.carousel.render(options);
			});
		},
		dropdown: function (demo) {
			run(demo, function (options) {
				layui.dropdown.render(options);
			});
		},
		colorpicker: function (demo) {
			run(demo, function (options) {
				layui.colorpicker.render(options);
			});
		},
		transfer: function (demo) {
			run(demo, function (options) {
				layui.transfer.render(options);
			});
		},
		slider: function (demo) {
			run(demo, function (options) {
				var target = options.target;
				delete options.target;
				options.change = function (value) {
					if (target) {
						$(target).text(value);
					}
				};
				layui.slider.render(options);
			});
		},
		rate: function (demo) {
			run(demo, function (options) {
				layui.rate.render(options);
			});
		},
		laydate: function (demo) {
			run(demo, function (options) {
				layui.laydate.render(options);
			});
		},
		upload: function (demo) {
			run(demo, function (options) {
				layui.upload.render(options);
			});
		},
		tabs: function (demo) {
			run(demo, function (options) {
				layui.tabs.render(options);
			});
		},
		element: function (demo) {
			layui.element.render(demo.filter || null);
		},
		laytpl: function (demo) {
			run(demo, function (options) {
				layui.laytpl(demo.template).render(demo.data || {}, function (html) {
					$(options.elem).html(html);
				});
			});
		},
		layer: function () {
			$content.find('[data-layer-demo]').on('click', function () {
				var type = $(this).data('layer-demo');
				if (type === 'alert') {
					layui.layer.alert('Layui 弹层组件演示');
				} else if (type === 'confirm') {
					layui.layer.confirm('确认执行该操作？', { icon: 3 }, function (index) {
						layui.layer.close(index);
						layui.layer.msg('已确认', { icon: 1 });
					});
				} else if (type === 'loading') {
					var index = layui.layer.load(2);
					setTimeout(function () {
						layui.layer.close(index);
						layui.layer.msg('加载完成', { icon: 1 });
					}, 800);
				} else {
					layui.layer.msg('Hello World', { icon: 6 });
				}
			});
		},
		util: function (demo) {
			$content.find('[data-util-demo]').on('click', function () {
				layui.layer.msg('util 事件：' + $(this).data('util-demo'));
			});
			if (demo.options && demo.options.mode === 'fixbar') {
				run(demo, function (options) {
					delete options.mode;
					layui.util.fixbar(options);
				});
			}
		},
		flow: function (demo) {
			run(demo, function (options) {
				var elem = options.elem || '#demo-' + demo.id;
				if (options.mode === 'lazyimg') {
					layui.flow.lazyimg({
						elem: elem + ' img',
						scrollElem: options.scrollElem || elem,
						id: options.id,
					});
					return;
				}
				var items = demo.items || [];
				var perPage = demo.perPage || 6;
				layui.flow.load({
					elem: elem,
					scrollElem: options.scrollElem,
					isAuto: options.isAuto === undefined ? true : options.isAuto,
					isLazyimg: options.isLazyimg || false,
					end: options.end || '<p class="layui-text layui-text-center">没有更多了</p>',
					id: options.id,
					done: function (page, next) {
						setTimeout(function () {
							var start = (page - 1) * perPage;
							var list = items.slice(start, start + perPage);
							next(list.join(''), start + perPage < items.length);
						}, 300);
					},
				});
			});
		},
		request: function (demo) {
			run(demo, function (options) {
				var request = layui.request;
				var requestError = layui.requestError;
				var out = $('#demo-' + demo.id);
				if (!out.find('.request-demo-log').length) {
					out.append('<div class="request-demo-log layui-text"></div>');
				}
				var $log = out.find('.request-demo-log');
				var log = function (text) {
					$log.append('<div class="request-demo-line">' + esc(text) + '</div>');
				};
				var mode = options.mode || 'basic';

				if (mode === 'basic') {
					var httpBasic = request.createHttp({ timeout: 8000 });
					log('GET ../api/component-color.json?lang=zh-CN');
					httpBasic
						.get('../api/component-color.json', { params: { lang: 'zh-CN' } })
						.then(function (res) {
							log('✔ statusCode: ' + res.statusCode);
							log('✔ 数据 title: ' + ((res.data && res.data.title) || ''));
							log('✔ 顶层字段: ' + Object.keys(res.data || {}).join(', '));
						})
						.catch(function (err) {
							log('✘ ' + err.code + ' ' + err.message);
						});
					return;
				}

				if (mode === 'alias') {
					var echoAdapter = function (config) {
						return Promise.resolve({
							statusCode: 200,
							header: {},
							data: {
								method: config.method,
								url: config.url,
								hasBody: config.data !== null && config.data !== undefined,
							},
						});
					};
					var httpEcho = request.createHttp({ adapter: echoAdapter });
					Promise.all([
						httpEcho.get('/api/users', { params: { id: 1 } }),
						httpEcho.post('/api/users', { name: 'layui' }),
						httpEcho.put('/api/users/1', { name: 'layui' }),
						httpEcho.delete('/api/users/1'),
					]).then(function (list) {
						list.forEach(function (res) {
							log(
								'✔ ' +
									res.data.method +
									' ' +
									res.data.url +
									'（携带请求体: ' +
									res.data.hasBody +
									'）'
							);
						});
					});
					return;
				}

				if (mode === 'interceptor') {
					var mockAdapter = function () {
						return new Promise(function (resolve) {
							setTimeout(function () {
								resolve({
									statusCode: 200,
									header: {},
									data: { code: 0, msg: 'ok', list: ['a', 'b', 'c'] },
								});
							}, 300);
						});
					};
					var httpMock = request.createHttp({ adapter: mockAdapter });
					httpMock.interceptors.request.use(function (config) {
						config.headers['X-Token'] = 'demo-token';
						log('请求拦截器：附加 X-Token，URL：' + config.url);
						return config;
					});
					httpMock.interceptors.response.use(function (res) {
						log('响应拦截器：code=' + res.data.code + '，解包 list 字段');
						res.data = res.data.list;
						return res;
					});
					httpMock.post('/api/mock/login', { user: 'layui' }).then(function (res) {
						log('✔ 最终数据: ' + JSON.stringify(res.data));
					});
					return;
				}

				if (mode === 'error') {
					var httpFail = request.createHttp({});
					log('GET ../api/__not_found__.json（预期 404）');
					httpFail.get('../api/__not_found__.json').catch(function (err) {
						log('✘ isRequestError: ' + request.isRequestError(err));
						log('✘ code: ' + err.code);
						log('✘ message: ' + err.message);
						log('✘ statusCode: ' + (err.response ? err.response.statusCode : '-'));
					});
					return;
				}

				if (mode === 'cancel') {
					var RequestError = requestError.RequestError;
					var CODES = requestError.CODES;
					var slowAdapter = function (config) {
						return new Promise(function (resolve, reject) {
							var timer = setTimeout(function () {
								resolve({ statusCode: 200, header: {}, data: 'ok' });
							}, 2000);
							var onAbort = function () {
								clearTimeout(timer);
								reject(
									new RequestError('请求已被取消', {
										code: CODES.CANCELED,
										config: config,
									})
								);
							};
							if (!config.signal) {
								return;
							}
							if (config.signal.aborted) {
								return onAbort();
							}
							config.signal.addEventListener('abort', onAbort);
						});
					};
					var httpSlow = request.createHttp({ adapter: slowAdapter });
					var source = request.createCancelSource();
					log('发出慢请求（约 2s 完成），400ms 后调用 source.cancel()');
					httpSlow
						.get('/api/mock/slow', { signal: source.signal })
						.then(function (res) {
							log('✔ 完成: ' + res.data);
						})
						.catch(function (err) {
							log('✘ isCancel: ' + request.isCancel(err) + '，code: ' + err.code);
						});
					setTimeout(function () {
						source.cancel('用户主动取消');
						log('已调用 source.cancel("用户主动取消")');
					}, 400);
					return;
				}

				if (mode === 'advanced') {
					var httpAdvanced = request.createHttp({
						baseURL: '../api',
						timeout: 8000,
						paramsSerializer: function (params) {
							return Object.keys(params)
								.map(function (key) {
									return (
										key + '=' + encodeURIComponent(params[key]).toUpperCase()
									);
								})
								.join('&');
						},
					});
					log(
						'GET ../api/component-color.json?lang=ZH-CN（baseURL + params + 自定义序列化）'
					);
					httpAdvanced
						.get('/component-color.json', {
							params: { lang: 'zh-CN' },
							validateStatus: function (status) {
								return status >= 200 && status < 400;
							},
							transformResponse: function (data) {
								var parsed = JSON.parse(data);
								return {
									title: parsed.title,
									sections: (parsed.sections || []).length,
									demos: (parsed.demos || []).length,
								};
							},
						})
						.then(function (res) {
							log('✔ statusCode: ' + res.statusCode);
							log('✔ 转换后数据: ' + JSON.stringify(res.data));
						})
						.catch(function (err) {
							log('✘ ' + err.code + ' ' + err.message);
						});
					return;
				}

				if (mode === 'timeout') {
					var TimeoutRequestError = requestError.RequestError;
					var TimeoutCODES = requestError.CODES;
					var timeoutAdapter = function (config) {
						return new Promise(function (resolve, reject) {
							setTimeout(function () {
								reject(
									new TimeoutRequestError(
										'模拟请求超时（真实场景由 XHR timeout 触发）',
										{
											code: TimeoutCODES.NETWORK,
											config: config,
										}
									)
								);
							}, 600);
						});
					};
					var httpTimeout = request.createHttp({ timeout: 8000 });
					log('GET /api/mock/slow（600ms 后适配器抛出网络错误）');
					httpTimeout
						.get('/api/mock/slow', { adapter: timeoutAdapter })
						.then(function (res) {
							log('✔ 完成: ' + res.data);
						})
						.catch(function (err) {
							log('✘ isRequestError: ' + request.isRequestError(err));
							log('✘ code: ' + err.code);
							log('✘ message: ' + err.message);
						});
					return;
				}

				if (mode === 'upload') {
					$log.before(
						'<div class="request-demo-controls"><button type="button" class="layui-btn layui-btn-sm request-demo-upload-btn">选择文件并上传</button><input type="file" class="request-demo-file layui-hide" /></div>'
					);
					var $file = out.find('.request-demo-file');
					out.find('.request-demo-upload-btn').on('click', function () {
						$file[0].click();
					});
					$file.on('change', function () {
						var file = this.files && this.files[0];
						if (!file) {
							return;
						}
						var total = file.size || 1;
						var progressAdapter = function (config) {
							return new Promise(function (resolve) {
								var sent = 0;
								var timer = setInterval(function () {
									sent = Math.min(total, sent + Math.ceil(total / 5));
									if (typeof config.onUploadProgress === 'function') {
										config.onUploadProgress({ loaded: sent, total: total });
									}
									if (sent >= total) {
										clearInterval(timer);
										setTimeout(function () {
											resolve({
												statusCode: 200,
												header: {},
												data: {
													ok: true,
													name: file.name,
													size: file.size,
												},
											});
										}, 150);
									}
								}, 120);
							});
						};
						var httpUpload = request.createHttp({ timeout: 8000 });
						log('开始上传 ' + esc(file.name) + '（' + file.size + ' 字节，模拟进度）');
						httpUpload
							.upload('/api/mock/upload', {
								file: file,
								adapter: progressAdapter,
								onUploadProgress: function (event) {
									var percent = event.total
										? Math.round((event.loaded / event.total) * 100)
										: 0;
									log('上传进度：' + percent + '%');
								},
							})
							.then(function (res) {
								log('✔ 上传成功: ' + JSON.stringify(res.data));
							})
							.catch(function (err) {
								log('✘ ' + err.code + ' ' + err.message);
							});
					});
					return;
				}

				if (mode === 'download') {
					$log.before(
						'<div class="request-demo-controls"><button type="button" class="layui-btn layui-btn-sm request-demo-download-btn">下载本地 JSON（自动保存）</button></div>'
					);
					out.find('.request-demo-download-btn').on('click', function () {
						var httpDownload = request.createHttp({ timeout: 8000 });
						log('GET ../api/mytsa.config.json（真实 XHR 下载，blob + 自动保存）');
						httpDownload
							.download('../api/mytsa.config.json', {
								fileName: 'mytsa-config.json',
								onDownloadProgress: function (event) {
									log(
										'下载进度：' +
											event.loaded +
											(event.total ? '/' + event.total : '') +
											' 字节'
									);
								},
							})
							.then(function (res) {
								log(
									'✔ 下载完成，大小 ' +
										(res.data && res.data.size) +
										' 字节，已触发浏览器保存'
								);
							})
							.catch(function (err) {
								log('✘ ' + err.code + ' ' + err.message);
							});
					});
					return;
				}

				if (mode === 'auth') {
					var AuthRequestError = requestError.RequestError;
					var AuthCODES = requestError.CODES;
					var tokenState = { token: 'old-token' };
					var authHttp = request.createHttp({ timeout: 8000 });
					var authAdapter = function (config) {
						return new Promise(function (resolve, reject) {
							setTimeout(function () {
								var authorization = String(
									(config.headers && config.headers['Authorization']) || ''
								);
								if (authorization.indexOf('new-token') >= 0) {
									resolve({
										statusCode: 200,
										header: {},
										data: { ok: true, user: 'layui' },
									});
									return;
								}
								reject(
									new AuthRequestError('请求失败（HTTP 401）', {
										code: AuthCODES.BAD_STATUS,
										config: config,
										response: {
											statusCode: 401,
											statusText: 'Unauthorized',
											header: {},
											data: { message: 'token expired' },
										},
									})
								);
							}, 200);
						});
					};
					var auth = request.createAuthInterceptor({
						getToken: function () {
							return tokenState.token;
						},
						refresh: function () {
							log('401 触发刷新令牌…');
							tokenState.token = 'new-token';
							return tokenState.token;
						},
					});
					authHttp.interceptors.request.use(auth.onRequest);
					authHttp.interceptors.response.use(null, auth.onResponseError);
					auth.setClient(authHttp);
					log('GET /api/mock/profile（携带过期令牌，预期 401 后自动重试）');
					authHttp
						.get('/api/mock/profile', { adapter: authAdapter })
						.then(function (res) {
							log('✔ 重试成功: ' + JSON.stringify(res.data));
						})
						.catch(function (err) {
							log('✘ ' + err.code + ' ' + err.message);
						});
					return;
				}

				if (mode === 'authFull') {
					var FullRequestError = requestError.RequestError;
					var FullCODES = requestError.CODES;
					// 演示内令牌状态：只存变量，不污染真实登录态（localStorage）
					var fullTokenState = { value: '' };
					// 受保护接口：Authorization 含 new-token 才放行，否则返回 401
					var secureAdapter = function (config) {
						return new Promise(function (resolve, reject) {
							setTimeout(function () {
								var authorization = String(
									(config.headers && config.headers.Authorization) || ''
								);
								if (authorization.indexOf('new-token') >= 0) {
									resolve({
										statusCode: 200,
										header: {},
										data: { ok: true, user: 'layui' },
									});
									return;
								}
								reject(
									new FullRequestError('请求失败（HTTP 401）', {
										code: FullCODES.BAD_STATUS,
										config: config,
										response: {
											statusCode: 401,
											statusText: 'Unauthorized',
											header: {},
											data: { message: 'token expired' },
										},
									})
								);
							}, 200);
						});
					};
					var loginAdapter = function () {
						return new Promise(function (resolve) {
							setTimeout(function () {
								resolve({
									statusCode: 200,
									header: {},
									data: { code: 0, token: 'old-token' },
								});
							}, 200);
						});
					};
					var httpLogin = request.createHttp({ timeout: 8000 });
					log('① 登录 /admin/login（meta.auth=false，免鉴权签发令牌）');
					httpLogin
						.post(
							'/admin/login',
							{ username: 'admin' },
							{
								adapter: loginAdapter,
								meta: { auth: false },
							}
						)
						.then(function (res) {
							fullTokenState.value = res.data.token;
							log('✔ 登录成功，令牌写入存储（演示内变量）: ' + fullTokenState.value);

							// 实例级鉴权插件：401 时单飞刷新并自动重试
							var auth = request.createAuthInterceptor({
								getToken: function () {
									return fullTokenState.value;
								},
								refresh: function () {
									log('③ 401 触发单飞刷新令牌…');
									fullTokenState.value = 'new-token';
									return fullTokenState.value;
								},
							});
							var httpAuth = request.createHttp({ timeout: 8000 });
							httpAuth.interceptors.request.use(auth.onRequest);
							httpAuth.interceptors.response.use(null, auth.onResponseError);
							auth.setClient(httpAuth);

							log('② GET /admin/secure（全局配置自动携带 Authorization）');
							return httpAuth.get('/admin/secure', { adapter: secureAdapter });
						})
						.then(function (res) {
							log('✔ 业务数据: ' + JSON.stringify(res.data));
							log('✔ 完整流程结束（401 后已用新令牌重试成功）');
						})
						.catch(function (err) {
							log('✘ ' + err.code + ' ' + err.message);
						});
					return;
				}

				if (mode === 'normalFull') {
					var httpNormal = request.createHttp({ timeout: 8000 });
					log('① GET ../api/component-color.json（真实 XHR，params 自动拼接）');
					httpNormal
						.get('../api/component-color.json', { params: { lang: 'zh-CN' } })
						.then(function (res) {
							log(
								'✔ statusCode: ' +
									res.statusCode +
									'，title: ' +
									((res.data && res.data.title) || '')
							);
							// 头部回显：展示全局配置自动附加的公共请求头
							var echoAdapter = function (config) {
								return Promise.resolve({
									statusCode: 200,
									header: {},
									data: { url: config.url, headers: config.headers },
								});
							};
							log('② GET /api/echo（适配器回显实际请求头）');
							return httpNormal.get('/api/echo', { adapter: echoAdapter });
						})
						.then(function (res) {
							var headers = (res.data && res.data.headers) || {};
							log(
								'✔ 公共头: X-Requested-With=' +
									(headers['X-Requested-With'] || '（无）') +
									', Accept=' +
									(headers.Accept || '（无）')
							);
							log(
								'✔ Authorization: ' +
									(headers.Authorization || '（未登录，未携带令牌）')
							);
							log('✔ 完整流程结束');
						})
						.catch(function (err) {
							log('✘ ' + err.code + ' ' + err.message);
						});
					return;
				}
			});
		},
	};

	function bindAnimDemos() {
		var $target = $content.find('#demo-anim-target');
		$content.find('#demo-anim-btn').on('click', function () {
			var anim = 'layui-anim-down';
			$target.removeClass(anim);
			setTimeout(function () {
				$target.addClass(anim);
			});
		});
		$content.find('[data-anim]').on('click', function () {
			var othis = $(this);
			var anim = othis.attr('data-anim') || '';
			if (!anim) {
				return;
			}
			if (othis.hasClass('layui-anim-loop')) {
				othis.removeClass(anim);
				return;
			}
			othis.removeClass(anim);
			setTimeout(function () {
				othis.addClass(anim);
			});
			if (anim === 'layui-anim-fadeout') {
				setTimeout(function () {
					othis.removeClass(anim);
				}, 1300);
			}
		});
	}

	var HLJS_BASE = '../theme/plugin/highlight/';

	// codeRender 输出的 HTML 会直接插入视图，必须自行转义兜底
	function escapeCode(value) {
		return String(value === undefined || value === null ? '' : value)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;');
	}

	// layui code 模块的高亮钩子：优先按声明语言高亮，否则自动检测
	// layui code 取的是 pre 的 innerHTML，文本中的 < 已被浏览器序列化为 &lt;；
	// 高亮前先还原实体，避免 highlight.js 二次转义把比较符、逻辑符显示成 &lt; 等
	function decodeEntities(value) {
		return String(value === undefined || value === null ? '' : value)
			.replace(/&lt;/g, '<')
			.replace(/&gt;/g, '>')
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/&amp;/g, '&');
	}

	function codeRender(code, opts) {
		var hljs = window.hljs;
		var source = decodeEntities(code);
		if (!hljs) {
			return escapeCode(source);
		}
		var lang = opts && opts.lang;
		try {
			if (lang && hljs.getLanguage(lang)) {
				return hljs.highlight(source, { language: lang, ignoreIllegals: true }).value;
			}
			return hljs.highlightAuto(source).value;
		} catch (error) {
			return escapeCode(source);
		}
	}

	// 仅在页面存在代码块时按需加载 highlight.js（浅色 + html.dark 作用域的暗色主题）
	function loadHighlightAssets(callback) {
		if (window.hljs) {
			callback();
			return;
		}
		var head = document.head;
		[HLJS_BASE + 'styles/github.min.css', HLJS_BASE + 'styles/github-dark.scoped.css'].forEach(
			function (href) {
				if (head.querySelector('link[href="' + href + '"]')) {
					return;
				}
				var link = document.createElement('link');
				link.rel = 'stylesheet';
				link.href = href;
				head.appendChild(link);
			}
		);
		var script = document.createElement('script');
		script.src = HLJS_BASE + 'highlight.min.js';
		script.onload = callback;
		// 加载失败不阻塞页面：codeRender 会退化为转义输出
		script.onerror = callback;
		head.appendChild(script);
	}

	function init(data) {
		bindAnimDemos();
		(data.demos || []).forEach(function (demo) {
			var renderer = renderers[demo.type];
			if (renderer) {
				renderer(demo);
			}
		});
		if (!$('pre.layui-code').length) {
			return;
		}
		loadHighlightAssets(function () {
			if (typeof layui.code === 'function') {
				// elem 默认为空，必须显式指向页面中的原始代码块
				layui.code({
					elem: 'pre.layui-code',
					highlighter: 'hljs',
					codeRender: codeRender,
				});
			} else if (window.hljs) {
				// code 模块不可用时直接高亮原始 pre 块
				$('pre.layui-code').each(function () {
					window.hljs.highlightElement(this);
				});
			}
		});
	}

	$.ajax({
		url: '../api/component-' + encodeURIComponent(key) + '.json',
		dataType: 'json',
		cache: false,
		success: render,
		error: function () {
			$content.html('<div class="layui-text layui-font-red">组件数据加载失败</div>');
		},
	});
});
