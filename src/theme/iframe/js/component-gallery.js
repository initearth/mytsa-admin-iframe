layui.use(
	[
		'jquery',
		'element',
		'form',
		'table',
		'laypage',
		'layer',
		'laydate',
		'colorpicker',
		'slider',
		'rate',
		'carousel',
		'dropdown',
		'tree',
		'transfer',
		'util',
	],
	function () {
		var $ = layui.jquery;
		var layer = layui.layer;
		var form = layui.form;
		var element = layui.element;
		var table = layui.table;
		var laypage = layui.laypage;
		var laydate = layui.laydate;
		var colorpicker = layui.colorpicker;
		var slider = layui.slider;
		var rate = layui.rate;
		var carousel = layui.carousel;
		var dropdown = layui.dropdown;
		var tree = layui.tree;
		var transfer = layui.transfer;

		$('.component-gallery').html(
			[
				'<div class="layui-row layui-col-space15">',
				'<div class="layui-col-md6"><div class="layui-card">',
				'<div class="layui-card-header">按钮 / 徽章 / 图标</div>',
				'<div class="layui-card-body">',
				'<div class="layui-btn-container">',
				'<button type="button" class="layui-btn">主按钮</button>',
				'<button type="button" class="layui-btn layui-btn-normal">常规</button>',
				'<button type="button" class="layui-btn layui-btn-warm">警示</button>',
				'<button type="button" class="layui-btn layui-btn-danger">危险</button>',
				'<button type="button" class="layui-btn layui-btn-radius">圆角</button>',
				'<button type="button" class="layui-btn" id="gallery-msg">消息</button>',
				'<button type="button" class="layui-btn layui-btn-primary" id="gallery-confirm">弹层</button>',
				'</div>',
				'<p><span class="layui-badge">6</span> <span class="layui-badge layui-bg-orange">热门</span> <span class="layui-badge layui-bg-green">通过</span> <span class="layui-badge-dot"></span></p>',
				'<p class="layui-text"><i class="layui-icon layui-icon-home"></i> <i class="layui-icon layui-icon-notice"></i> <i class="layui-icon layui-icon-set"></i> <i class="layui-icon layui-icon-date"></i></p>',
				'</div></div></div>',
				'<div class="layui-col-md6"><div class="layui-card">',
				'<div class="layui-card-header">表单</div>',
				'<div class="layui-card-body">',
				'<form class="layui-form" lay-filter="gallery-form">',
				'<div class="layui-form-item"><label class="layui-form-label">输入框</label><div class="layui-input-block"><input type="text" name="title" required lay-verify="required" placeholder="请输入内容" class="layui-input" /></div></div>',
				'<div class="layui-form-item"><label class="layui-form-label">选择框</label><div class="layui-input-block"><select name="city"><option value="">请选择</option><option value="bj">北京</option><option value="sh">上海</option></select></div></div>',
				'<div class="layui-form-item"><label class="layui-form-label">开关</label><div class="layui-input-block"><input type="checkbox" name="switch" lay-skin="switch" lay-text="ON|OFF" checked /></div></div>',
				'<div class="layui-form-item"><label class="layui-form-label">复选 / 单选</label><div class="layui-input-block"><input type="checkbox" name="write" title="写作" checked /><input type="checkbox" name="read" title="阅读" /><input type="radio" name="gender" value="male" title="男" checked /><input type="radio" name="gender" value="female" title="女" /></div></div>',
				'</form>',
				'</div></div></div>',
				'</div>',
				'<div class="layui-row layui-col-space15">',
				'<div class="layui-col-md6"><div class="layui-card">',
				'<div class="layui-card-header">标签页 / 折叠面板</div>',
				'<div class="layui-card-body">',
				'<div class="layui-tab" lay-filter="gallery-tab">',
				'<ul class="layui-tab-title"><li class="layui-this">标签一</li><li>标签二</li><li>标签三</li></ul>',
				'<div class="layui-tab-content"><div class="layui-tab-item layui-show">标签页内容一</div><div class="layui-tab-item">标签页内容二</div><div class="layui-tab-item">标签页内容三</div></div>',
				'</div>',
				'<div class="layui-collapse" lay-accordion>',
				'<div class="layui-colla-item"><h2 class="layui-colla-title">折叠面板一</h2><div class="layui-colla-content layui-show">面板内容一</div></div>',
				'<div class="layui-colla-item"><h2 class="layui-colla-title">折叠面板二</h2><div class="layui-colla-content">面板内容二</div></div>',
				'</div>',
				'</div></div></div>',
				'<div class="layui-col-md6"><div class="layui-card">',
				'<div class="layui-card-header">表格 / 分页</div>',
				'<div class="layui-card-body">',
				'<table class="layui-table" id="gallery-table"></table>',
				'<div id="gallery-laypage"></div>',
				'</div></div></div>',
				'</div>',
				'<div class="layui-row layui-col-space15">',
				'<div class="layui-col-md6"><div class="layui-card">',
				'<div class="layui-card-header">轮播 / 时间线</div>',
				'<div class="layui-card-body">',
				'<div class="layui-carousel" id="gallery-carousel"><div carousel-item>',
				'<div style="background:#16b777;color:#fff;line-height:180px;text-align:center">轮播一</div>',
				'<div style="background:#1e9fff;color:#fff;line-height:180px;text-align:center">轮播二</div>',
				'<div style="background:#ffb800;color:#fff;line-height:180px;text-align:center">轮播三</div>',
				'</div></div>',
				'<ul class="layui-timeline" style="margin-top:15px">',
				'<li class="layui-timeline-item"><i class="layui-icon layui-timeline-axis">&#xe63f;</i><div class="layui-timeline-content layui-text"><h3 class="layui-timeline-title">组件演示</h3><p>统一展示默认模式与暗黑模式下的 Layui 组件。</p></div></li>',
				'<li class="layui-timeline-item"><i class="layui-icon layui-timeline-axis">&#xe63f;</i><div class="layui-timeline-content layui-text"><p id="gallery-timeago">刚刚</p></div></li>',
				'</ul>',
				'</div></div></div>',
				'<div class="layui-col-md6"><div class="layui-card">',
				'<div class="layui-card-header">树 / 穿梭框</div>',
				'<div class="layui-card-body">',
				'<div id="gallery-tree"></div>',
				'<div id="gallery-transfer" style="margin-top:15px"></div>',
				'</div></div></div>',
				'</div>',
				'<div class="layui-row">',
				'<div class="layui-col-md12"><div class="layui-card">',
				'<div class="layui-card-header">日期 / 颜色 / 滑块 / 评分 / 下拉</div>',
				'<div class="layui-card-body">',
				'<form class="layui-form" action="">',
				'<div class="layui-form-item">',
				'<label class="layui-form-label">日期选择</label><div class="layui-input-inline"><input type="text" id="gallery-date" class="layui-input" placeholder="选择日期" /></div>',
				'<label class="layui-form-label">颜色选择</label><div class="layui-input-inline"><div id="gallery-color"></div></div>',
				'<label class="layui-form-label">下拉菜单</label><div class="layui-input-inline"><button type="button" class="layui-btn" id="gallery-dropdown">下拉菜单</button></div>',
				'</div>',
				'<div class="layui-form-item"><label class="layui-form-label">滑块</label><div class="layui-input-block"><div id="gallery-slider"></div></div></div>',
				'<div class="layui-form-item"><label class="layui-form-label">评分</label><div class="layui-input-block"><div id="gallery-rate"></div></div></div>',
				'<div class="layui-form-item"><label class="layui-form-label">进度</label><div class="layui-input-block"><div class="layui-progress" lay-showpercent="true"><div class="layui-progress-bar" lay-percent="60%"></div></div></div></div>',
				'</form>',
				'</div></div></div>',
				'</div>',
			].join('')
		);

		form.render(null, 'gallery-form');
		element.render(null);

		table.render({
			elem: '#gallery-table',
			data: [
				{ id: 1, name: '按钮组件', status: '已演示', score: 92 },
				{ id: 2, name: '表单组件', status: '已演示', score: 88 },
				{ id: 3, name: '弹层组件', status: '已演示', score: 95 },
			],
			cols: [
				[
					{ field: 'id', title: 'ID', width: 70 },
					{ field: 'name', title: '组件' },
					{ field: 'status', title: '状态' },
					{ field: 'score', title: '评分', sort: true },
				],
			],
			page: false,
		});

		laypage.render({ elem: '#gallery-laypage', count: 36, limit: 6, curr: 1 });
		laydate.render({ elem: '#gallery-date' });
		colorpicker.render({ elem: '#gallery-color', color: '#16b777', size: 'sm' });
		slider.render({ elem: '#gallery-slider', value: 45 });
		rate.render({ elem: '#gallery-rate', value: 4 });
		carousel.render({
			elem: '#gallery-carousel',
			width: '100%',
			height: '180px',
			arrow: 'hover',
		});
		dropdown.render({
			elem: '#gallery-dropdown',
			data: [
				{ title: '选项一', id: 'one' },
				{ title: '选项二', id: 'two' },
			],
			click: function (data) {
				layer.msg(data.title);
			},
		});
		tree.render({
			elem: '#gallery-tree',
			data: [
				{
					title: '父节点',
					id: 'parent',
					children: [
						{ title: '子节点一', id: 'child-1' },
						{ title: '子节点二', id: 'child-2' },
					],
				},
			],
			showCheckbox: true,
		});
		transfer.render({
			elem: '#gallery-transfer',
			title: ['待选', '已选'],
			data: [
				{ title: '组件 A', value: 'a' },
				{ title: '组件 B', value: 'b' },
				{ title: '组件 C', value: 'c' },
			],
			value: ['a'],
		});

		$('#gallery-timeago').text(layui.util.timeAgo(Date.now() - 3600000));
		$('#gallery-msg').on('click', function () {
			layer.msg('Hello Layui');
		});
		$('#gallery-confirm').on('click', function () {
			layer.confirm('这是一个确认弹层', function () {
				layer.msg('已确定');
			});
		});
	}
);
