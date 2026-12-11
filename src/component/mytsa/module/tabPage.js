layui.define(
	['jquery', 'element', 'dropdown', 'layer', 'scope', 'storage', 'frame'],
	function (exports) {
		'use strict';

		var MOD_NAME = 'tabPage',
			$ = layui.jquery,
			dropdown = layui.dropdown,
			layer = layui.layer,
			element = layui.element,
			scopeUtil = layui.scope,
			storage = layui.storage,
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

		// 标签容器在渲染后不会整体替换，缓存 jQuery 对象减少热路径上的选择器解析
		var tabRootCache = {};

		function tabRoot(elem) {
			var $root = tabRootCache[elem];
			if (!$root || !$root.length) {
				$root = $(".layui-tab[lay-filter='" + elem + "']");
				tabRootCache[elem] = $root;
			}
			return $root;
		}

		function currentFrameId(elem) {
			return tabRoot(elem).find('.layui-tab-title .layui-this').attr('lay-id');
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

		// 标签缓存写入 sessionStorage，存储不可用时自动忽略
		var tabStore = storage.session();

		function findFrame(elem, id) {
			return tabRoot(elem)
				.find('.layui-tab-content [data-frameid]')
				.filter(function () {
					return $(this).attr('data-frameid') === String(id);
				});
		}

		function titleHtml(item) {
			return `<span class="mytsa-tab-page-active"></span>
					 <span class="${item.close ? 'able-close' : 'disable-close'} title">${item.title}</span>
					 <i class="layui-icon layui-unselect layui-tab-close" role="button" tabindex="0" aria-label="关闭标签" title="关闭标签">ဆ</i>`;
		}

		function frameHtml(item, scope) {
			return `<iframe id="${item.id}" type="_iframe" data-frameid="${item.id}" title="${item.title || item.id}" scrolling="auto" frameborder="0" src="${scopeUtil.appendScope(item.url, scope)}" style="width:100%;height:100%;" allowfullscreen="true"></iframe>`;
		}

		// 标签内容容器由 layui 以 lay-id 标记，未激活时只有空容器
		function findPane(elem, id) {
			return tabRoot(elem)
				.find('.layui-tab-content > .layui-tab-item')
				.filter(function () {
					return $(this).attr('lay-id') === String(id);
				});
		}

		function findTabData(state, id) {
			var tabs = state.tabs || [];
			for (var i = 0; i < tabs.length; i++) {
				if (String(tabs[i].id) === String(id)) {
					return tabs[i];
				}
			}
			return null;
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

		function findTabTitle(elem, id) {
			return tabRoot(elem)
				.find('.layui-tab-title li')
				.filter(function () {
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
			var stored = tabStore.get(elem + '-mytsa-tab-page-data');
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
			tabStore.set(option.elem + '-mytsa-tab-page-data', JSON.stringify(state.tabs));
			if (currentId !== undefined) {
				tabStore.set(option.elem + '-mytsa-tab-page-data-current', currentId);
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
					state.current = tabStore.get(option.elem + '-mytsa-tab-page-data-current');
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
						tabStore.set(option.elem + '-mytsa-tab-page-data-current', state.current);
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
			// 重复渲染会替换 DOM，先让缓存的标签根节点失效
			delete tabRootCache[option.elem];
			$('#' + option.elem).html(tab);
			tabRoot(option.elem)
				.find('.layui-tab-prev')
				.click(function () {
					rollPage('left', option);
				});
			tabRoot(option.elem)
				.find('.layui-tab-next')
				.click(function () {
					rollPage('right', option);
				});
			element.init();

			$.each(option.data || [], function (i, item) {
				element.tabAdd(option.elem, {
					id: item.id,
					title: titleHtml(item),
					content: '',
				});
			});
			bindTabContextMenu(option, state);

			// 标签首次激活时才创建 iframe，避免会话恢复时并发加载全部页面
			element.on('tab(' + option.elem + ')', function () {
				activateFrame(option, state, currentFrameId(option.elem));
				syncTabLoading(option, state);
			});

			var defaultTab = option.data && option.data[option.index];
			if (defaultTab) {
				element.tabChange(option.elem, defaultTab.id);
				// tabChange 已触发事件时此处为空操作，兼容不同 layui 版本的触发时机
				activateFrame(option, state, defaultTab.id);
				syncTabLoading(option, state);
			}

			$('#' + option.elem).width(opt.width);
			$('#' + option.elem).height(opt.height);
			$('#' + option.elem).css({
				position: 'relative',
			});

			closeEvent(option, state);

			option.success(tabStore.get(option.elem + '-mytsa-tab-page-data-current'));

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
					handleTabMenuAction(obj.id, currentFrameId(option.elem), option, state);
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
					tabStore.set(elem + '-mytsa-tab-page-data-current', id);
				}
				var handler = clickCallbacks[elem];
				if (typeof handler === 'function') {
					handler(id);
				}
			});
		};

		tabPage.prototype.positionTab = function () {
			// 属性值必须加引号：elem 不是合法 CSS 标识符时（如以数字开头）未加引号的选择器会直接报错
			var $tabTitle = $(".layui-tab[lay-filter='" + this.option.elem + "'] .layui-tab-title");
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
			tabStore.remove(this.option.elem + '-mytsa-tab-page-data');
			tabStore.remove(this.option.elem + '-mytsa-tab-page-data-current');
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
				var tabtitle = tabRoot(elem).find('.layui-tab-title li');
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
			var currentId = currentFrameId(elem);
			var tabtitle = tabRoot(elem).find('.layui-tab-title li');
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
			var currentTab = tabRoot(this.option.elem).find('.layui-tab-title .layui-this');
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
			var state = this.state;

			if (opt.type === '_blank') {
				return;
			}
			opt.type = '_iframe';

			var title = titleHtml(opt);

			if (tabRoot(this.option.elem).find('.layui-tab-title li[lay-id]').length <= 0) {
				element.tabAdd(this.option.elem, {
					id: opt.id,
					title: title,
					content: '',
				});

				state.tabs.push(opt);
				saveTabSession(this.option, state, opt.id);
			} else {
				var hasTab = findTabTitle(this.option.elem, opt.id).length > 0;

				if (!hasTab) {
					if (this.option.tabMax != false) {
						if (
							tabRoot(this.option.elem).find('.layui-tab-title li[lay-id]').length >=
							this.option.tabMax
						) {
							layer.msg('最多打开' + this.option.tabMax + '个标签页', {
								icon: 2,
								time: 1000,
								shift: 6,
							});
							return false;
						}
					}

					element.tabAdd(this.option.elem, {
						id: opt.id,
						title: title,
						content: '',
					});
					state.tabs.push(opt);
					saveTabSession(this.option, state, opt.id);
				}
			}
			bindTabContextMenu(this.option, this.state);
			state.current = opt.id;
			element.tabChange(this.option.elem, opt.id);
			activateFrame(this.option, state, opt.id);
			if (this.option.session) {
				tabStore.set(this.option.elem + '-mytsa-tab-page-data-current', opt.id);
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
			// 自动刷新（keepState=false 切换标签）时跳过仍在加载的 iframe，
			// 避免懒加载刚创建的页面在激活后立即被再次请求
			if (time === false || time === 0) {
				$iframe = $iframe.filter(function () {
					return frameUtil.isFrameLoaded(this);
				});
			}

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

		// 关闭当前标签后，下一个标签可能尚未激活，先补建 iframe 再显示
		function showPane(option, state, id) {
			activateFrame(option, state, id);
			findPane(option.elem, id).addClass('layui-show');
		}

		function tabDelete(state, option, id, callback) {
			var elem = option.elem;
			var removeTab = findTabTitle(elem, id);
			var nextNode = removeTab.next('li');
			closeTabContextMenu(removeTab);
			delete state.pending[frameKey(elem, id)];
			if (!removeTab.hasClass('layui-this')) {
				removeTab.remove();
				findPane(elem, id).remove();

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
				showPane(option, state, currId);
			} else {
				var prevNode = removeTab.prev('li');
				prevNode.addClass('layui-this');
				currId = prevNode.attr('lay-id');
				showPane(option, state, currId);
			}
			state.current = currId;
			syncTabLoading(option, state);
			callback(currId);
			state.tabs = state.tabs.filter(function (item) {
				return item.id != id;
			});
			saveTabSession(option, state, currId);
			removeTab.remove();
			findPane(elem, id).remove();
		}

		function closeTabContextMenu($tab) {
			if (!$tab || !$tab.length) {
				return;
			}
			var api = $tab.data('mytsaContextMenu');
			var id = api && api.config ? api.config.id : $tab.attr('lay-dropdown-id');
			if (id) {
				dropdown.close(id);
			}
			$tab.removeData('mytsaContextMenu');
		}

		function handleTabMenuAction(action, id, option, state) {
			if (id === undefined || id === null || id === '') {
				return;
			}

			if (action === 1) {
				if (!findTabTitle(option.elem, id).find('span').is('.able-close')) {
					layer.msg('当前页面不允许关闭', {
						icon: 3,
						time: 1000,
					});
					return;
				}
				tabDelete(state, option, id, option.closeEvent);
				return;
			}

			$.each(tabRoot(option.elem).find('.layui-tab-title li'), function () {
				var $tab = $(this);
				var targetId = $tab.attr('lay-id');
				if (!targetId || !$tab.find('span').is('.able-close')) {
					return;
				}
				if (action === 2 && String(targetId) === String(id)) {
					return;
				}
				tabDelete(state, option, targetId, option.closeEvent);
			});

			if (action === 2 && findTabTitle(option.elem, id).length) {
				element.tabChange(option.elem, id);
			}
		}

		function bindTabContextMenu(option, state) {
			tabRoot(option.elem)
				.find('.layui-tab-title li[lay-id]')
				.each(function () {
					var $tab = $(this);
					if ($tab.data('mytsaContextMenu')) {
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
							handleTabMenuAction(obj.id, id, option, state);
						},
					});
					$tab.data('mytsaContextMenu', api);
				});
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
			var $tabTitle = tabRoot(option.elem).find('.layui-tab-title');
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
			tabRoot(option.elem)
				.on('click', '.layui-tab-close', function () {
					var layid = $(this).parent().attr('lay-id');
					tabDelete(state, option, layid, option.closeEvent);
				})
				.on('mousedown', '.layui-tab-title li', function (e) {
					if (e.buttons === 4 && $(this).find('span').is('.able-close')) {
						tabDelete(state, option, $(this).attr('lay-id'), option.closeEvent);
					}
				})
				.on('keydown', '.layui-tab-close', function (e) {
					// 关闭按钮声明为 role=button，需支持 Enter/Space 键盘触发
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						tabDelete(
							state,
							option,
							$(this).parent().attr('lay-id'),
							option.closeEvent
						);
					}
				});
		}

		function mousewheelAndTouchmoveHandler(option) {
			var $tabTitle = tabRoot(option.elem).find('.layui-tab-title');
			var mouseScrollStep = 100;

			// 鼠标滚轮：wheel 为标准事件，deltaY > 0 表示向下滚动
			$tabTitle.on('wheel', function (e) {
				e.preventDefault();
				var delta = (e.originalEvent || e).deltaY;
				if (!delta) {
					return;
				}
				var scrollLeft = $tabTitle.scrollLeft();
				$tabTitle.scrollLeft(scrollLeft + (delta > 0 ? mouseScrollStep : -mouseScrollStep));
			});

			// 触摸移动：touchmove 必须以 non-passive 注册才能阻止页面跟随滚动
			var touchX = 0;
			$tabTitle.on('touchstart', function (e) {
				touchX = e.originalEvent.targetTouches[0].pageX;
			});

			var titleElement = $tabTitle[0];
			if (titleElement) {
				titleElement.addEventListener(
					'touchmove',
					function (event) {
						if (event.targetTouches.length > 1) {
							return;
						}
						event.preventDefault();
						var touch = event.targetTouches[0];
						var distanceX = touchX - touch.pageX;
						touchX = touch.pageX;
						$tabTitle.scrollLeft($tabTitle.scrollLeft() + distanceX);
					},
					{ passive: false }
				);
			}
		}

		exports(MOD_NAME, new tabPage());
	}
);
