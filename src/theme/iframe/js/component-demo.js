layui.use(['jquery'], function () {
	'use strict';

	var $ = layui.jquery;
	var key = $('body').data('component') || '';
	var $content = $('.component-demo-content');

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

	function render(data) {
		$('.component-demo-title').text(data.title || key);
		$('.component-demo-desc').text(data.description || '');
		$('.component-demo-docs')
			.attr('href', data.docs || 'https://layui.dev/docs/2/')
			.text('官方文档');

		var html = '';
		(data.sections || []).forEach(function (section) {
			html +=
				'<div class="layui-card layui-margin-bottom">' +
				'<div class="layui-card-header">' +
				esc(section.title || '') +
				'</div>' +
				'<div class="layui-card-body">' +
				(section.html || '') +
				'</div></div>';
		});
		(data.demos || []).forEach(function (demo, index) {
			html += demoCard(demo, index);
		});
		$content.html(html);

		var modules = data.modules || [];
		if (!modules.length) {
			init(data);
			return;
		}
		layui.use(modules, function () {
			init(data);
		});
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

	function init(data) {
		bindAnimDemos();
		(data.demos || []).forEach(function (demo) {
			var renderer = renderers[demo.type];
			if (renderer) {
				renderer(demo);
			}
		});
		if (typeof layui.code === 'object' && typeof layui.code.render === 'function') {
			layui.code.render();
		}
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
