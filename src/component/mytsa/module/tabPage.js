layui.define(
	// 依赖由 Layui 内核与本项目模块组成
	['jquery', 'tabs', 'dropdown', 'layer', 'scope', 'frame'],
	function (exports) {
		'use strict';

		var MOD_NAME = 'tabPage',
			$ = layui.jquery,
			tabs = layui.tabs,
			dropdown = layui.dropdown,
			layer = layui.layer,
			scopeUtil = layui.scope,
			frameUtil = layui.frame;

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

		function escapeHtml(value) {
			return String(value === undefined || value === null ? '' : value).replace(
				/[&<>"']/g,
				function (char) {
					return {
						'&': '&amp;',
						'<': '&lt;',
						'>': '&gt;',
						'"': '&quot;',
						"'": '&#39;',
					}[char];
				}
			);
		}

		// 标签头与内容区分别位于框架的两个节点，缓存选择器对应的容器 id
		var headerElemCache = {};
		var bodyElemCache = {};
		var loadingElemCache = {};
		var renderContext = {};
		var tabChangeCallbacks = {};
		var boundTabsEvents = {};
		var boundUiElems = {};

		function headerRoot(elem) {
			return $('#' + (headerElemCache[elem] || elem + '-header'));
		}

		function firstOrEmpty($collection) {
			var node = $collection && $collection.get && $collection.get(0);
			return node ? $(node) : $();
		}

		function tabHoverBar(elem) {
			return firstOrEmpty(headerRoot(elem).children('.mytsa-tab-hover-bar'));
		}

		function activeTabItem(elem) {
			return firstOrEmpty(headerRoot(elem).children('li.layui-this'));
		}

		function positionTabHoverBar(elem, $item) {
			var node = $item && $item[0];
			var $bar = tabHoverBar(elem);
			if (!node || !$bar.length) {
				return;
			}
			var isActive = $item.hasClass && $item.hasClass('layui-this');
			$bar.css({
				left: node.offsetLeft,
				width: node.offsetWidth,
				opacity: isActive ? 0 : 1,
			});
		}

		function bodyContent(elem) {
			return $('#' + (bodyElemCache[elem] || elem + '-body'));
		}

		function loadingNode(elem) {
			return $('#' + (loadingElemCache[elem] || elem + '-loading'));
		}

		function currentTabId(elem, state) {
			var data = tabs.data(elem) || {};
			var id =
				data.thisHeaderItem && data.thisHeaderItem.attr
					? data.thisHeaderItem.attr('lay-id')
					: undefined;
			return id === undefined || id === null ? state.current : id;
		}

		function showTabLoading(elem) {
			var $load = loadingNode(elem);
			if (!$load.length) {
				return;
			}
			$load.stop(true, true).css({
				display: 'block',
				opacity: 1,
			});
		}

		function hideTabLoading(elem) {
			var $load = loadingNode(elem);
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
			var id = currentTabId(option.elem, state);
			if (id !== undefined && state.pending[frameKey(option.elem, id)]) {
				showTabLoading(option.elem);
			} else {
				hideTabLoading(option.elem);
			}
		}

		// 标签缓存写入 sessionStorage，直接使用 Layui 内置的 layui.sessionData
		var TAB_TABLE = 'mytsa-tab-page';

		function readTab(key) {
			var table = layui.sessionData(TAB_TABLE);
			return table && table[key] !== undefined ? table[key] : null;
		}

		function writeTab(key, value) {
			layui.sessionData(TAB_TABLE, { key: key, value: value });
		}

		function removeTab(key) {
			layui.sessionData(TAB_TABLE, { key: key, remove: true });
		}

		function findFrame(elem, id) {
			return bodyContent(elem)
				.find('[data-frameid]')
				.filter(function () {
					return $(this).attr('data-frameid') === String(id);
				});
		}

		function titleHtml(item) {
			return (
				'<span class="mytsa-tab-page-active"></span><span class="title">' +
				escapeHtml(item.title) +
				'</span>'
			);
		}

		function headerItemHtml(item) {
			return item.close === false ? '<li lay-closable="false"></li>' : '<li></li>';
		}

		function frameHtml(item, scope) {
			return `<iframe id="${escapeHtml(item.id)}" type="_iframe" data-frameid="${escapeHtml(
				item.id
			)}" title="${escapeHtml(
				item.title || item.id
			)}" scrolling="auto" frameborder="0" src="${escapeHtml(
				scopeUtil.appendScope(item.url, scope)
			)}" style="width:100%;height:100%;" allowfullscreen="true"></iframe>`;
		}

		function findPane(elem, id) {
			return bodyContent(elem).children(
				'.layui-tabs-item[lay-id="' + String(id).replace(/"/g, '\\"') + '"]'
			);
		}

		function findTabData(state, id) {
			var tabsData = state.tabs || [];
			for (var i = 0; i < tabsData.length; i++) {
				if (String(tabsData[i].id) === String(id)) {
					return tabsData[i];
				}
			}
			return null;
		}

		function findTabTitle(elem, id) {
			return headerRoot(elem).children(
				'li[lay-id="' + String(id).replace(/"/g, '\\"') + '"]'
			);
		}

		function isClosable($tab) {
			return $tab.length > 0 && $tab.attr('lay-closable') !== 'false';
		}

		// layui 关闭最后一个可关闭标签时，next() 可能命中 hover 条等非标签节点，
		// 此时不会回退到 prev()；这里显式给出首页（不可关闭标签）或首个剩余标签。
		function findFallbackTabId(option) {
			var $items = headerRoot(option.elem).children('li[lay-id]');
			var $home = firstOrEmpty(
				$items.filter(function () {
					return $(this).attr('lay-closable') === 'false';
				})
			);
			if ($home.length) {
				return $home.attr('lay-id');
			}
			var $first = firstOrEmpty($items);
			return $first.length ? $first.attr('lay-id') : null;
		}

		function decorateHeaderItem($tab) {
			if (!$tab || !$tab.length) {
				return;
			}
			// layui.tabs 负责创建关闭图标，这里补齐无障碍属性
			$tab.find('.layui-tabs-close').attr({
				role: 'button',
				tabindex: '0',
				'aria-label': '关闭标签',
				title: '关闭标签',
			});
		}

		function decorateAllHeaderItems(elem) {
			headerRoot(elem)
				.children('li[lay-id]')
				.each(function () {
					decorateHeaderItem($(this));
				});
		}

		// 标签首次激活时才写入 iframe：会话恢复时只加载当前页，其余保持空容器
		function activateFrame(option, state, id) {
			if (!id || findFrame(option.elem, id).length) {
				return;
			}
			var item = findTabData(state, id);
			var $pane = findPane(option.elem, id);
			if (!item || !$pane.length) {
				return;
			}
			state.pending[frameKey(option.elem, id)] = true;
			$pane.html(frameHtml(item, state.scope));
			guardFrame(state, option.elem, id, item.url);
		}

		function onTabChange(elem, callback) {
			if (!tabChangeCallbacks[elem]) {
				tabChangeCallbacks[elem] = [];
			}
			if (tabChangeCallbacks[elem].indexOf(callback) < 0) {
				tabChangeCallbacks[elem].push(callback);
			}
		}

		function fireTabChange(elem, id) {
			$.each(tabChangeCallbacks[elem] || [], function (i, callback) {
				callback(id);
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

			var $retry = $(
				'<button type="button" class="layui-btn layui-btn-sm">重新加载</button>'
			);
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
				if (String(currentTabId(elem, state)) === String(id)) {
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
				if (!frameUtil.isFrameLoaded(frame)) {
					return;
				}
				settle(false);
			});

			timer = window.setTimeout(function () {
				settle(true);
			}, 15000);

			// 缓存命中等情况下 iframe 可能在绑定事件前就已完成导航，补一次同步判定
			if (frameUtil.isFrameLoaded(frame)) {
				settle(false);
			}
		}

		function readTabSession(elem) {
			var stored = readTab(elem + '-mytsa-tab-page-data');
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
			writeTab(option.elem + '-mytsa-tab-page-data', JSON.stringify(state.tabs));
			if (currentId !== undefined) {
				writeTab(option.elem + '-mytsa-tab-page-data-current', currentId);
			}
		}

		// tab.max 可能是数字、false 或未配置，只有正整数才截断
		function limitTabsByMax(list, max) {
			if (typeof max !== 'number' || max <= 0) {
				return list;
			}
			return list.slice(0, max);
		}

		// 关闭事件由 layui.tabs 自己触发，这里只同步项目状态与会话缓存
		function syncStateAfterClose(option, state) {
			var ids = [];
			headerRoot(option.elem)
				.children('li[lay-id]')
				.each(function () {
					ids.push(String($(this).attr('lay-id')));
				});

			state.tabs = (state.tabs || []).filter(function (item) {
				return ids.indexOf(String(item.id)) >= 0;
			});
			Object.keys(state.pending).forEach(function (key) {
				var matched = ids.some(function (id) {
					return key === frameKey(option.elem, id);
				});
				if (!matched) {
					delete state.pending[key];
				}
			});

			var current = currentTabId(option.elem, state);
			state.current = current;
			saveTabSession(option, state, current);
			return current;
		}

		function bindTabsEvents(elem) {
			if (boundTabsEvents[elem]) {
				return;
			}
			boundTabsEvents[elem] = true;

			tabs.on('afterChange(' + elem + ')', function (data) {
				var context = renderContext[elem];
				if (!context) {
					return;
				}
				var id =
					data && data.thisHeaderItem && data.thisHeaderItem.attr
						? data.thisHeaderItem.attr('lay-id')
						: undefined;
				if (id === undefined || id === null) {
					id = currentTabId(elem, context.state);
				}
				context.state.current = id;
				if (context.option.session) {
					writeTab(elem + '-mytsa-tab-page-data-current', id);
				}
				fireTabChange(elem, id);
			});

			tabs.on('afterClose(' + elem + ')', function () {
				var context = renderContext[elem];
				if (!context) {
					return;
				}
				var current = syncStateAfterClose(context.option, context.state);
				if (!activeTabItem(elem).length) {
					var fallback = findFallbackTabId(context.option);
					if (fallback !== null && fallback !== undefined) {
						tabs.change(elem, fallback, true);
						context.state.current = fallback;
						saveTabSession(context.option, context.state, fallback);
						current = fallback;
					}
				}
				if (typeof context.option.closeEvent === 'function') {
					context.option.closeEvent(current);
				}
			});
		}

		function addTab(option, state, item, activate) {
			tabs.add(option.elem, {
				id: item.id,
				title: titleHtml(item),
				headerItem: headerItemHtml(item),
				content: '',
				active: false,
				done: function (data) {
					if (!data || !data.headerItem) {
						return;
					}
					var $header = $(data.headerItem);
					decorateHeaderItem($header);
					bindTabContextMenu(option, state, $header);
				},
			});
			if (activate) {
				tabs.change(option.elem, item.id, true);
			}
		}

		// 关闭除指定标签外的其他可关闭标签。
		// 不使用 layui.tabs.closeMult：标签栏内包含 hover 滑动条等非 li 节点，
		// Layui 的 closeMult 混用 DOM 兄弟索引与集合索引，会保留错标签甚至全部关闭。
		function closeOtherTabs(elem, keepId) {
			var $keep = findTabTitle(elem, keepId);
			if (!$keep.length) {
				return;
			}
			headerRoot(elem)
				.children('li[lay-id]')
				.each(function () {
					var $item = $(this);
					if (
						$item.attr('lay-closable') !== 'false' &&
						String($item.attr('lay-id')) !== String(keepId)
					) {
						tabs.close(elem, $item.attr('lay-id'));
					}
				});
			if (findTabTitle(elem, keepId).length) {
				tabs.change(elem, keepId, true);
			}
		}

		function handleTabMenuAction(action, id, option) {
			if (id === undefined || id === null || id === '') {
				return;
			}
			var $tab = findTabTitle(option.elem, id);
			if (!$tab.length) {
				return;
			}

			if (action === 1) {
				if (!isClosable($tab)) {
					layer.msg('当前页面不允许关闭', {
						icon: 3,
						time: 1000,
					});
					return;
				}
				tabs.close(option.elem, id);
				return;
			}
			if (action === 2) {
				closeOtherTabs(option.elem, id);
				return;
			}
			if (action === 3) {
				tabs.closeMult(option.elem, 'all');
			}
		}

		function bindTabContextMenu(option, state, $tab) {
			if (!$tab || !$tab.length || $tab.data('mytsaContextMenu')) {
				return;
			}
			var id = $tab.attr('lay-id');
			var api = dropdown.render({
				elem: $tab,
				trigger: 'contextmenu',
				className: 'mytsa-tab-tool-dropdown',
				data: [
					{
						title: '关闭当前',
						id: 1,
					},
					{
						title: '关闭其他',
						id: 2,
					},
					{
						title: '关闭全部',
						id: 3,
					},
				],
				click: function (obj) {
					handleTabMenuAction(obj.id, id, option);
				},
			});
			$tab.data('mytsaContextMenu', api);
		}

		function bindTabUi(option) {
			var elem = option.elem;
			if (boundUiElems[elem]) {
				return;
			}
			boundUiElems[elem] = true;
			var $root = $('#' + elem);

			$root
				.on('mousedown', '.layui-tabs-header > li[lay-id]', function (e) {
					if (e.buttons !== 4) {
						return;
					}
					var context = renderContext[elem];
					if (!context || !isClosable($(this))) {
						return;
					}
					tabs.close(elem, $(this).attr('lay-id'));
				})
				.on('keydown', '.layui-tabs-close', function (e) {
					if (e.key !== 'Enter' && e.key !== ' ') {
						return;
					}
					e.preventDefault();
					var context = renderContext[elem];
					if (!context) {
						return;
					}
					tabs.close(elem, $(this).parent().attr('lay-id'));
				});

			var $header = headerRoot(elem);
			var mouseScrollStep = 100;

			if (!tabHoverBar(elem).length) {
				$header.append('<div class="mytsa-tab-hover-bar"></div>');
			}
			$header
				.on('mouseover.mytsaTabBar', 'li[lay-id]', function () {
					positionTabHoverBar(elem, $(this));
				})
				.on('mouseleave.mytsaTabBar', function () {
					positionTabHoverBar(elem, activeTabItem(elem));
				});
			positionTabHoverBar(elem, activeTabItem(elem));

			// 鼠标滚轮：wheel 为标准事件，deltaY > 0 表示向下滚动
			$header.off('.mytsaTabs').on('wheel.mytsaTabs', function (e) {
				e.preventDefault();
				var delta = (e.originalEvent || e).deltaY;
				if (!delta) {
					return;
				}
				var scrollLeft = $header.scrollLeft();
				$header.scrollLeft(scrollLeft + (delta > 0 ? mouseScrollStep : -mouseScrollStep));
			});

			// 触摸移动：touchmove 必须以 non-passive 注册才能阻止页面跟随滚动
			var touchX = 0;
			$header.on('touchstart.mytsaTabs', function (e) {
				touchX = e.originalEvent.targetTouches[0].pageX;
			});

			var headerElement = $header[0];
			if (headerElement) {
				headerElement.addEventListener(
					'touchmove',
					function (event) {
						if (event.targetTouches.length > 1) {
							return;
						}
						event.preventDefault();
						var touch = event.targetTouches[0];
						var distanceX = touchX - touch.pageX;
						touchX = touch.pageX;
						$header.scrollLeft($header.scrollLeft() + distanceX);
					},
					{ passive: false }
				);
			}
		}

		tabPage.prototype.render = function (opt) {
			var option = {
				elem: opt.elem,
				headerElem: opt.headerElem || opt.elem + '-header',
				bodyElem: opt.bodyElem || opt.elem + '-body',
				loadingElem: opt.loadingElem || opt.elem + '-loading',
				data: opt.data,
				index: opt.index,
				tool: opt.tool !== false,
				roll: opt.roll !== false,
				success: opt.success ? opt.success : function () {},
				session: opt.session ? opt.session : false,
				height: opt.height || '100%',
				width: opt.width || '100%',
				closeEvent: opt.closeEvent,
				tabMax: opt.tabMax,
				scope: opt.scope,
			};

			headerElemCache[option.elem] = option.headerElem;
			bodyElemCache[option.elem] = option.bodyElem;
			loadingElemCache[option.elem] = option.loadingElem;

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
					state.current = readTab(option.elem + '-mytsa-tab-page-data-current');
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
						writeTab(option.elem + '-mytsa-tab-page-data-current', state.current);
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

			renderContext[option.elem] = { option: option, state: state };
			bindTabsEvents(option.elem);

			tabs.render({
				elem: '#' + option.elem,
				id: option.elem,
				closable: true,
				headerMode: option.roll ? 'scroll' : 'normal',
				header: ['#' + option.headerElem, '>li'],
				body: ['#' + option.bodyElem, '>.layui-tabs-item'],
			});

			$.each(option.data || [], function (i, item) {
				addTab(option, state, item, false);
			});
			decorateAllHeaderItems(option.elem);
			headerRoot(option.elem)
				.children('li[lay-id]')
				.each(function () {
					bindTabContextMenu(option, state, $(this));
				});

			// 标签首次激活时才创建 iframe，避免会话恢复时并发加载全部页面
			onTabChange(option.elem, function (id) {
				activateFrame(option, state, id || currentTabId(option.elem, state));
				syncTabLoading(option, state);
				positionTabHoverBar(option.elem, activeTabItem(option.elem));
			});

			var defaultTab = option.data && option.data[option.index];
			if (defaultTab) {
				tabs.change(option.elem, defaultTab.id, true);
			}

			$('#' + option.elem).width(opt.width);
			$('#' + option.elem).height(opt.height);
			$('#' + option.elem).css({
				position: 'relative',
			});

			bindTabUi(option);
			option.success(readTab(option.elem + '-mytsa-tab-page-data-current'));
			return new tabPage(option, state);
		};

		var clickCallbacks = {};
		var boundClickElems = {};

		tabPage.prototype.click = function (callback) {
			var elem = this.option.elem;
			clickCallbacks[elem] = callback;

			if (boundClickElems[elem]) {
				return;
			}
			boundClickElems[elem] = true;

			onTabChange(elem, function (id) {
				var handler = clickCallbacks[elem];
				if (typeof handler === 'function') {
					handler(id);
				}
			});
		};

		tabPage.prototype.positionTab = function () {
			// 官方 tabs 通过偏移标签头实现滚动，refresh 会把当前项滚动到可视区域
			tabs.refresh(this.option.elem);
		};

		tabPage.prototype.clear = function () {
			removeTab(this.option.elem + '-mytsa-tab-page-data');
			removeTab(this.option.elem + '-mytsa-tab-page-data-current');
			this.state.tabs = [];
			this.state.current = 0;
		};

		tabPage.prototype.changeTabTitleById = function (id, title) {
			findTabTitle(this.option.elem, id)
				.find('.title')
				.text(title === undefined || title === null ? '' : String(title));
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
			if (id != undefined) {
				if (isClosable(findTabTitle(elem, id))) {
					tabs.close(elem, id);
				}
				return;
			}
			tabs.closeMult(elem, 'all');
		};

		/**
		 * @since MyTSA Admin 4.0
		 *
		 * 删除其他选项卡
		 */
		tabPage.prototype.removeOtherTab = function () {
			closeOtherTabs(this.option.elem, currentTabId(this.option.elem, this.state));
		};

		/**
		 * @since MyTSA Admin 4.0
		 *
		 * 删除选中选项卡
		 */
		tabPage.prototype.removeCurrentTab = function () {
			tabs.close(this.option.elem, currentTabId(this.option.elem, this.state));
		};

		/**
		 * @since MyTSA Admin 4.0
		 *
		 * 切换选项卡
		 *
		 * @param opt 内容
		 */
		tabPage.prototype.changePage = function (opt) {
			var state = this.state;
			var option = this.option;

			if (opt.type === '_blank') {
				return;
			}
			opt.type = '_iframe';

			if (!findTabTitle(option.elem, opt.id).length) {
				var count = headerRoot(option.elem).children('li[lay-id]').length;
				if (option.tabMax != false && count >= option.tabMax) {
					layer.msg('最多打开' + option.tabMax + '个标签页', {
						icon: 2,
						time: 1000,
						shift: 6,
					});
					return false;
				}
				state.tabs.push(opt);
				addTab(option, state, opt, true);
				saveTabSession(option, state, opt.id);
				return;
			}

			tabs.change(option.elem, opt.id, true);
		};

		/**
		 * 刷新当前选型卡
		 *
		 * @param time 动画时长
		 */
		tabPage.prototype.refresh = function (time) {
			var id = currentTabId(this.option.elem, this.state);
			var $iframe = findPane(this.option.elem, id).find('[data-frameid]');
			// 自动刷新（keepState=false 切换标签）时跳过仍在加载的 iframe，
			// 避免懒加载刚创建的页面在激活后立即被再次请求
			if (time === false || time === 0) {
				$iframe = $iframe.filter(function () {
					return frameUtil.isFrameLoaded(this);
				});
			}

			var $iframeLoad;

			if (time != false && time != 0) {
				$iframeLoad = loadingNode(this.option.elem);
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

		exports(MOD_NAME, new tabPage());
	}
);
