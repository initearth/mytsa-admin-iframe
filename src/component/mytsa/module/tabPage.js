layui.define(['jquery', 'element', 'dropdown', 'layer', 'scope'], function (exports) {
	'use strict';

	var MOD_NAME = 'tabPage',
		$ = layui.jquery,
		dropdown = layui.dropdown,
		layer = layui.layer,
		element = layui.element,
		scopeUtil = layui.scope;

	var tabPage = function (opt, state) {
		this.option = opt;
		// 标签、当前选中与加载状态都挂在实例上，多个 tabPage 实例互不影响
		this.state = state || {
			tabs: [],
			current: 0,
			pending: {},
			scope: '',
		};
	};

	function frameKey(elem, id) {
		return elem + ':' + id;
	}

	function currentFrameId(elem) {
		return $(".layui-tab[lay-filter='" + elem + "'] .layui-tab-title .layui-this").attr(
			'lay-id'
		);
	}

	function showTabLoading(elem) {
		var $load = $('#' + elem).find('.mytsa-tab-page-loading');
		if (!$load.length) {
			return;
		}
		$load.stop(true, true).css({
			display: 'block',
			opacity: 1,
		});
	}

	function hideTabLoading(elem) {
		var $load = $('#' + elem).find('.mytsa-tab-page-loading');
		if (!$load.length) {
			return;
		}
		$load.stop(true, true).fadeOut(300, function () {
			$load.css({
				display: 'none',
				opacity: '',
			});
		});
	}

	// 根据当前标签对应 iframe 的加载状态同步遮罩显示
	function syncTabLoading(option, state) {
		var id = currentFrameId(option.elem);
		if (id !== undefined && state.pending[frameKey(option.elem, id)]) {
			showTabLoading(option.elem);
		} else {
			hideTabLoading(option.elem);
		}
	}

	// 存储可能在隐私模式或配额不足时抛异常，统一包一层避免标签页初始化中断
	function readTabStorage(key) {
		try {
			return window.sessionStorage.getItem(key);
		} catch (error) {
			return null;
		}
	}

	function writeTabStorage(key, value) {
		try {
			window.sessionStorage.setItem(key, value);
		} catch (error) {
			// 存储不可用时忽略，标签仅在当前内存中保留
		}
	}

	function removeTabStorage(key) {
		try {
			window.sessionStorage.removeItem(key);
		} catch (error) {
			// 忽略
		}
	}

	function findFrame(elem, id) {
		return $(".layui-tab[lay-filter='" + elem + "'] .layui-tab-content [data-frameid]").filter(
			function () {
				return $(this).attr('data-frameid') === String(id);
			}
		);
	}

	function titleHtml(item) {
		return `<span class="mytsa-tab-page-active"></span>
					 <span class="${item.close ? 'able-close' : 'disable-close'} title">${item.title}</span>
					 <i class="layui-icon layui-unselect layui-tab-close">ဆ</i>`;
	}

	function frameHtml(item, scope) {
		return `<iframe id="${item.id}" type="_iframe" data-frameid="${item.id}" title="${item.title || item.id}" scrolling="auto" frameborder="0" src="${scopeUtil.appendScope(item.url, scope)}" style="width:100%;height:100%;" allowfullscreen="true"></iframe>`;
	}

	function findTabTitle(elem, id) {
		return $(".layui-tab[lay-filter='" + elem + "'] .layui-tab-title li").filter(function () {
			return $(this).attr('lay-id') === String(id);
		});
	}

	function showFrameError(frame, url) {
		var $frame = $(frame);
		if ($frame.siblings('.mytsa-frame-error').length) {
			return;
		}

		$frame.parent().css('position', 'relative');

		var $hint = $("<div class='mytsa-frame-error'></div>").css({
			position: 'absolute',
			top: 0,
			left: 0,
			right: 0,
			bottom: 0,
			'z-index': 2,
			display: 'flex',
			'flex-direction': 'column',
			'align-items': 'center',
			'justify-content': 'center',
			background: '#fff',
			color: '#666',
		});
		$hint.append(
			'<i class="layui-icon layui-icon-face-cry" style="font-size:42px;color:#c2c2c2"></i>'
		);
		$hint.append('<p style="margin:12px 0 4px">页面加载失败</p>');
		$hint.append(
			$(
				"<p class='mytsa-frame-error-url' style='margin:0 0 16px;font-size:12px;color:#999'></p>"
			).text(url || '')
		);

		var $retry = $('<button type="button" class="layui-btn layui-btn-sm">重新加载</button>');
		$retry.on('click', function () {
			$hint.remove();
			var target = url || frame.getAttribute('src') || '';
			if (target) {
				frame.setAttribute('src', target);
				return;
			}
			try {
				frame.contentWindow.location.reload();
			} catch (error) {
				// 忽略：无可用地址时保持原状
			}
		});
		$hint.append($retry);

		$frame.after($hint);
	}

	// 判断 iframe 的目标文档是否已加载完成。
	// 组件页正文由脚本在 load 之后注入，不能用 body 文本是否为空判断失败；
	// 初始 about:blank 的文档 URL 仍是 about:blank，据此与真实目标文档区分。
	function isFrameLoaded(frame) {
		try {
			var doc = frame && frame.contentDocument;
			return !!doc && doc.readyState === 'complete' && !!doc.URL && doc.URL !== 'about:blank';
		} catch (error) {
			// 跨域文档无法读取，按已导航处理，避免把可访问的 iframe 误判为失败
			return true;
		}
	}

	function clearFrameError(frame) {
		$(frame).siblings('.mytsa-frame-error').remove();
	}

	function guardFrame(state, elem, id, url) {
		var frame = findFrame(elem, id).get(0);
		if (!frame) {
			return;
		}

		var timer = null;
		var settled = false;

		function settle(failed) {
			if (settled) {
				return;
			}
			settled = true;
			window.clearTimeout(timer);
			// 加载结束（成功或失败）都清除加载状态；失败时由错误遮罩接管
			state.pending[frameKey(elem, id)] = false;
			if (String(currentFrameId(elem)) === String(id)) {
				hideTabLoading(elem);
			}
			clearFrameError(frame);
			if (failed) {
				showFrameError(frame, url);
			}
		}

		// 新建 iframe 会先产生一次初始 about:blank 的 load 事件，
		// 此时目标文档尚未就绪，不应判为失败
		$(frame).on('load.mytsaGuard', function () {
			if (!isFrameLoaded(frame)) {
				return;
			}
			settle(false);
		});

		timer = window.setTimeout(function () {
			settle(true);
		}, 15000);

		// 缓存命中等情况下 iframe 可能在绑定事件前就已完成导航，补一次同步判定
		if (isFrameLoaded(frame)) {
			settle(false);
		}
	}

	function readTabSession(elem) {
		var stored = readTabStorage(elem + '-mytsa-tab-page-data');
		try {
			return stored ? JSON.parse(stored) : [];
		} catch (error) {
			return [];
		}
	}

	function saveTabSession(option, state, currentId) {
		if (!option.session) {
			return;
		}
		writeTabStorage(option.elem + '-mytsa-tab-page-data', JSON.stringify(state.tabs));
		if (currentId !== undefined) {
			writeTabStorage(option.elem + '-mytsa-tab-page-data-current', currentId);
		}
	}

	// tab.max 可能是数字、false 或未配置，只有正整数才截断
	function limitTabsByMax(list, max) {
		if (typeof max !== 'number' || max <= 0) {
			return list;
		}
		return list.slice(0, max);
	}

	tabPage.prototype.render = function (opt) {
		var option = {
			elem: opt.elem,
			data: opt.data,
			index: opt.index,
			tool: opt.tool || true,
			roll: opt.roll || true,
			success: opt.success ? opt.success : function () {},
			session: opt.session ? opt.session : false,
			height: opt.height || '100%',
			width: opt.width || '100%',
			closeEvent: opt.closeEvent,
			tabMax: opt.tabMax,
			scope: opt.scope,
		};

		option.tool = opt.tool !== false;
		option.roll = opt.roll !== false;

		// iframe 打开时统一带上站点标识，确保子页读取同一站点的主题缓存
		var state = {
			tabs: [],
			current: 0,
			pending: {},
			scope: option.scope || '',
		};

		if (option.session) {
			var storedTabs = readTabSession(option.elem);
			if (storedTabs.length > 0) {
				// 会话里的标签可能来自旧版本（此前上限更宽），恢复时同样要受 tabMax 约束
				var restoredTabs = limitTabsByMax(storedTabs, option.tabMax);
				state.tabs = restoredTabs;
				option.data = restoredTabs;
				state.current = readTabStorage(option.elem + '-mytsa-tab-page-data-current');
				var matched = false;
				state.tabs.forEach(function (item, index) {
					if (item.id == state.current) {
						matched = true;
						option.index = index;
					}
				});
				if (!matched && state.tabs.length > 0) {
					state.current = state.tabs[0].id;
					option.index = 0;
					writeTabStorage(option.elem + '-mytsa-tab-page-data-current', state.current);
				}
				if (restoredTabs.length !== storedTabs.length) {
					saveTabSession(option, state);
				}
			} else {
				state.tabs = opt.data || [];
			}
		} else {
			state.tabs = opt.data || [];
		}

		var tab = createTab(option);
		$('#' + option.elem).html(tab);
		$(".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-prev").click(function () {
			rollPage('left', option);
		});
		$(".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-next").click(function () {
			rollPage('right', option);
		});
		element.init();

		$.each(option.data || [], function (i, item) {
			element.tabAdd(option.elem, {
				id: item.id,
				title: titleHtml(item),
				content: frameHtml(item, state.scope),
			});
		});

		// 初始标签页同样走加载遮罩：打开即显示动画，iframe 加载完成后由守卫关闭
		$.each(option.data || [], function (i, item) {
			if (findFrame(option.elem, item.id).length) {
				state.pending[frameKey(option.elem, item.id)] = true;
				guardFrame(state, option.elem, item.id, item.url);
			}
		});

		var defaultTab = option.data && option.data[option.index];
		if (defaultTab) {
			element.tabChange(option.elem, defaultTab.id);
			syncTabLoading(option, state);
		}

		$('#' + option.elem).width(opt.width);
		$('#' + option.elem).height(opt.height);
		$('#' + option.elem).css({
			position: 'relative',
		});

		closeEvent(option, state);

		// 切换标签时按目标 iframe 的加载状态同步加载遮罩
		element.on('tab(' + option.elem + ')', function () {
			syncTabLoading(option, state);
		});

		option.success(readTabStorage(option.elem + '-mytsa-tab-page-data-current'));

		dropdown.render({
			elem: `#${option.elem} .layui-tab-control > .layui-icon-down`,
			className: 'mytsa-tab-tool-dropdown',
			trigger: 'hover',
			data: [
				{
					title: '关 闭 当 前',
					id: 1,
				},
				{
					title: '关 闭 其 他',
					id: 2,
				},
				{
					title: '关 闭 全 部',
					id: 3,
				},
			],
			click: function (obj) {
				const id = obj.id;
				var currentId, tabtitle;

				if (id === 1) {
					var currentTab = $(
						".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-title .layui-this"
					);
					if (currentTab.find('span').is('.able-close')) {
						currentId = currentTab.attr('lay-id');
						tabDelete(state, option, currentId, option.closeEvent);
					} else {
						layer.msg('当前页面不允许关闭', {
							icon: 3,
							time: 1000,
						});
					}
				} else if (id === 2) {
					currentId = $(
						".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-title .layui-this"
					).attr('lay-id');
					tabtitle = $(
						".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-title li"
					);
					$.each(tabtitle, function () {
						if ($(this).attr('lay-id') != currentId) {
							if ($(this).find('span').is('.able-close')) {
								tabDelete(state, option, $(this).attr('lay-id'), option.closeEvent);
							}
						}
					});
				} else {
					currentId = $(
						".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-title .layui-this"
					).attr('lay-id');
					tabtitle = $(
						".layui-tab[lay-filter='" + option.elem + "'] .layui-tab-title li"
					);
					$.each(tabtitle, function () {
						if ($(this).find('span').is('.able-close')) {
							tabDelete(state, option, $(this).attr('lay-id'), option.closeEvent);
						}
					});
				}
			},
		});

		mousewheelAndTouchmoveHandler(option);
		return new tabPage(option, state);
	};

	var clickCallbacks = {};
	var boundClickElems = {};

	tabPage.prototype.click = function (callback) {
		var elem = this.option.elem;
		var option = this.option;
		var state = this.state;
		clickCallbacks[elem] = callback;

		if (boundClickElems[elem]) {
			return;
		}
		boundClickElems[elem] = true;

		element.on('tab(' + elem + ')', function () {
			var id = $('#' + elem + ' .layui-tab-title .layui-this').attr('lay-id');
			state.current = id;
			if (option.session) {
				writeTabStorage(elem + '-mytsa-tab-page-data-current', id);
			}
			var handler = clickCallbacks[elem];
			if (typeof handler === 'function') {
				handler(id);
			}
		});
	};

	tabPage.prototype.positionTab = function () {
		var $tabTitle = $('.layui-tab[lay-filter=' + this.option.elem + ']  .layui-tab-title');
		var autoLeft = 0;
		$tabTitle.children('li').each(function () {
			if ($(this).hasClass('layui-this')) {
				return false;
			} else {
				autoLeft += $(this).outerWidth();
			}
		});
		$tabTitle.animate(
			{
				scrollLeft: autoLeft - $tabTitle.width() / 3,
			},
			200
		);
	};

	tabPage.prototype.clear = function () {
		removeTabStorage(this.option.elem + '-mytsa-tab-page-data');
		removeTabStorage(this.option.elem + '-mytsa-tab-page-data-current');
		this.state.tabs = [];
		this.state.current = 0;
	};

	tabPage.prototype.changeTabTitleById = function (id, title) {
		var currentTab = findTabTitle(this.option.elem, id).find('.title');
		currentTab.text(title === undefined || title === null ? '' : String(title));
	};

	/**
	 * @since MyTSA Admin 4.0
	 *
	 * 删除指定选项卡
	 *
	 * @param id 编号
	 */
	tabPage.prototype.removeTab = function (id) {
		var elem = this.option.elem;
		var option = this.option;
		var state = this.state;
		if (id != undefined) {
			var currentTab = findTabTitle(elem, id);
			if (currentTab.find('span').is('.able-close')) {
				tabDelete(state, option, id, () => {});
			}
		} else {
			var tabtitle = $(".layui-tab[lay-filter='" + elem + "'] .layui-tab-title li");
			$.each(tabtitle, function () {
				if ($(this).find('span').is('.able-close')) {
					tabDelete(state, option, $(this).attr('lay-id'), () => {});
				}
			});
		}
	};

	/**
	 * @since MyTSA Admin 4.0
	 *
	 * 删除其他选项卡
	 */
	tabPage.prototype.removeOtherTab = function () {
		var elem = this.option.elem;
		var option = this.option;
		var state = this.state;
		var currentId = $(
			".layui-tab[lay-filter='" + elem + "'] .layui-tab-title .layui-this"
		).attr('lay-id');
		var tabtitle = $(".layui-tab[lay-filter='" + elem + "'] .layui-tab-title li");
		$.each(tabtitle, function () {
			if ($(this).attr('lay-id') != currentId) {
				if ($(this).find('span').is('.able-close')) {
					tabDelete(state, option, $(this).attr('lay-id'), () => {});
				}
			}
		});
	};

	/**
	 * @since MyTSA Admin 4.0
	 *
	 * 删除选中选项卡
	 */
	tabPage.prototype.removeCurrentTab = function () {
		var currentTab = $(
			".layui-tab[lay-filter='" + this.option.elem + "'] .layui-tab-title .layui-this"
		);
		if (currentTab.find('span').is('.able-close')) {
			var currentId = currentTab.attr('lay-id');
			tabDelete(this.state, this.option, currentId, () => {});
		}
	};

	/**
	 * @since MyTSA Admin 4.0
	 *
	 * 切换选项卡
	 *
	 * @param opt 内容
	 */
	tabPage.prototype.changePage = function (opt) {
		var that = this;
		var state = this.state;

		if (opt.type === '_blank') {
			return;
		}
		opt.type = '_iframe';

		var title = titleHtml(opt);

		if (
			$(".layui-tab[lay-filter='" + this.option.elem + "'] .layui-tab-title li[lay-id]")
				.length <= 0
		) {
			state.pending[frameKey(this.option.elem, opt.id)] = true;
			element.tabAdd(this.option.elem, {
				id: opt.id,
				title: title,
				content: frameHtml(opt, state.scope),
			});
			guardFrame(state, that.option.elem, opt.id, opt.url);

			state.tabs.push(opt);
			saveTabSession(this.option, state, opt.id);
		} else {
			var isData = false;
			$.each(
				$(".layui-tab[lay-filter='" + this.option.elem + "'] .layui-tab-title li[lay-id]"),
				function () {
					if ($(this).attr('lay-id') == opt.id) {
						isData = true;
					}
				}
			);

			if (isData == false) {
				if (this.option.tabMax != false) {
					if (
						$(
							".layui-tab[lay-filter='" +
								this.option.elem +
								"'] .layui-tab-title li[lay-id]"
						).length >= this.option.tabMax
					) {
						layer.msg('最多打开' + this.option.tabMax + '个标签页', {
							icon: 2,
							time: 1000,
							shift: 6,
						});
						return false;
					}
				}

				state.pending[frameKey(this.option.elem, opt.id)] = true;
				element.tabAdd(this.option.elem, {
					id: opt.id,
					title: title,
					content: frameHtml(opt, state.scope),
				});
				guardFrame(state, that.option.elem, opt.id, opt.url);
				state.tabs.push(opt);
				saveTabSession(this.option, state, opt.id);
			}
		}
		state.current = opt.id;
		element.tabChange(this.option.elem, opt.id);
		if (this.option.session) {
			writeTabStorage(this.option.elem + '-mytsa-tab-page-data-current', opt.id);
		}
		syncTabLoading(this.option, state);
	};

	/**
	 * 刷新当前选型卡
	 *
	 * @param time 动画时长
	 */
	tabPage.prototype.refresh = function (time) {
		var $iframe = $(
			".layui-tab[lay-filter='" +
				this.option.elem +
				"'] .layui-tab-content .layui-show > div[data-frameid], " +
				".layui-tab[lay-filter='" +
				this.option.elem +
				"'] .layui-tab-content .layui-show > iframe[data-frameid]"
		);
		var $iframeLoad;

		if (time != false && time != 0) {
			$iframeLoad = $('#' + this.option.elem).find('.mytsa-tab-page-loading');
			$iframeLoad.css({
				display: 'block',
			});
		}

		$iframe.each(function () {
			clearFrameError(this);
		});
		$iframe.attr('src', $iframe.attr('src'));
		// 只用独立命名空间解绑刷新回调，保留 load.mytsaGuard 的加载守卫
		$iframe.off('load.mytsaRefresh').on('load.mytsaRefresh', function () {
			if (!$iframeLoad || !$iframeLoad.length) {
				return;
			}
			$iframeLoad.fadeOut(1000, function () {
				$iframeLoad.css({
					display: 'none',
				});
			});
		});
	};

	function tabDelete(state, option, id, callback) {
		var elem = option.elem;
		var removeTab = findTabTitle(elem, id);
		var nextNode = removeTab.next('li');
		delete state.pending[frameKey(elem, id)];
		if (!removeTab.hasClass('layui-this')) {
			removeTab.remove();
			findFrame(elem, id).parent().remove();

			state.tabs = state.tabs.filter(function (item) {
				return item.id != id;
			});
			saveTabSession(option, state);
			return false;
		}

		var currId;
		if (nextNode.length) {
			nextNode.addClass('layui-this');
			currId = nextNode.attr('lay-id');
			findFrame(elem, currId).parent().addClass('layui-show');
		} else {
			var prevNode = removeTab.prev('li');
			prevNode.addClass('layui-this');
			currId = prevNode.attr('lay-id');
			findFrame(elem, currId).parent().addClass('layui-show');
		}
		state.current = currId;
		callback(currId);
		state.tabs = state.tabs.filter(function (item) {
			return item.id != id;
		});
		saveTabSession(option, state, currId);
		removeTab.remove();
		findFrame(elem, id).parent().remove();
	}

	/**
	 * @since MyTSA Admin 4.0
	 */
	function createTab(option) {
		var type = '';
		if (option.roll == true) {
			type = 'layui-tab-roll';
		}
		if (option.tool != false) {
			type = 'layui-tab-tool';
		}
		if (option.roll == true && option.tool != false) {
			type = 'layui-tab-rollTool';
		}

		var control = `<div class="layui-tab-control">
							<li class="layui-tab-prev layui-icon layui-icon-left"></li>
							<li class="layui-tab-next layui-icon layui-icon-right"></li>
							<li class="layui-tab-tool layui-icon layui-icon-down"></li>
						</div>`;
		var loading =
			'<div class="mytsa-tab-page-loading"><div class="ball-loader"><span></span><span></span><span></span><span></span></div></div>';

		return (
			'<div class="mytsa-tab-page ' +
			type +
			' layui-tab" lay-filter="' +
			option.elem +
			'" lay-allowClose="true">' +
			'<ul class="layui-tab-title"></ul>' +
			control +
			'<div class="layui-tab-content"></div>' +
			loading +
			'</div>'
		);
	}

	function rollPage(d, option) {
		var $tabTitle = $('#' + option.elem + '  .layui-tab-title');
		var left = $tabTitle.scrollLeft();
		if ('left' === d) {
			$tabTitle.animate(
				{
					scrollLeft: left - 450,
				},
				200
			);
		} else {
			$tabTitle.animate(
				{
					scrollLeft: left + 450,
				},
				200
			);
		}
	}

	function closeEvent(option, state) {
		$(".layui-tab[lay-filter='" + option.elem + "']")
			.on('click', '.layui-tab-close', function () {
				var layid = $(this).parent().attr('lay-id');
				tabDelete(state, option, layid, option.closeEvent);
			})
			.on('mousedown', '.layui-tab-title li', function (e) {
				if (e.buttons === 4 && $(this).find('span').is('.able-close')) {
					tabDelete(state, option, $(this).attr('lay-id'), option.closeEvent);
				}
			});
	}

	function mousewheelAndTouchmoveHandler(option) {
		var $bodyTab = $("body .layui-tab[lay-filter='" + option.elem + "'] .layui-tab-title");
		var $tabTitle = $('#' + option.elem + '  .layui-tab-title');
		var mouseScrollStep = 100;
		// 鼠标滚轮
		$bodyTab.on('mousewheel DOMMouseScroll', function (e) {
			e.originalEvent.preventDefault();
			var delta =
				(e.originalEvent.wheelDelta && (e.originalEvent.wheelDelta > 0 ? 'top' : 'down')) || // chrome & ie
				(e.originalEvent.detail && (e.originalEvent.detail > 0 ? 'down' : 'top')); // firefox
			var scrollLeft = $tabTitle.scrollLeft();

			if (delta === 'top') {
				scrollLeft -= mouseScrollStep;
			} else if (delta === 'down') {
				scrollLeft += mouseScrollStep;
			}
			$tabTitle.scrollLeft(scrollLeft);
		});

		// 触摸移动
		var touchX = 0;
		$bodyTab.on('touchstart', function (e) {
			var touch = e.originalEvent.targetTouches[0];
			touchX = touch.pageX;
		});

		$bodyTab.on('touchmove', function (e) {
			var event = e.originalEvent;
			if (event.targetTouches.length > 1) return;
			event.preventDefault();
			var touch = event.targetTouches[0];
			var distanceX = touchX - touch.pageX;
			var scrollLeft = $tabTitle.scrollLeft();
			touchX = touch.pageX;
			$tabTitle.scrollLeft(scrollLeft + distanceX);
		});
	}

	exports(MOD_NAME, new tabPage());
});
