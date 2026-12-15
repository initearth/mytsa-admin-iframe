<?php
declare (strict_types = 1);

// 仅用于本地调试的固定账号与示例数据。
return [
	'accounts'  => [
		'admin' => [
			'id'       => 1,
			'password' => 'admin123',
			'name'     => '超级管理员',
			'group'    => '超级管理员组',
		],
		'demo'  => [
			'id'       => 2,
			'password' => 'demo123',
			'name'     => '演示用户',
			'group'    => '演示用户组',
		],
	],
	'dashboard' => [
		'metrics'      => [
			['label' => '今日访问', 'value' => '12,846', 'trend' => '+12.5%'],
			['label' => '新增用户', 'value' => '1,024', 'trend' => '+8.2%'],
			['label' => '订单总数', 'value' => '3,680', 'trend' => '+5.1%'],
			['label' => '待处理事项', 'value' => '28', 'trend' => '-3.4%'],
		],
		'todos'        => [
			['id' => 1, 'title' => '处理待审核内容', 'level' => 'high', 'time' => '10:30'],
			['id' => 2, 'title' => '回复用户反馈', 'level' => 'normal', 'time' => '14:00'],
			['id' => 3, 'title' => '检查系统运行状态', 'level' => 'normal', 'time' => '17:30'],
		],
		'quickEntries' => [
			['id' => 'workbench', 'title' => '工作台'],
			['id' => 'request', 'title' => '请求模块'],
			['id' => 'colors', 'title' => '配色参考'],
		],
	],
	'users'     => [
		['id' => 1, 'username' => 'admin', 'sex' => '男', 'city' => '北京', 'sign' => '超级管理员', 'experience' => 82, 'logins' => 126, 'words' => 12, 'classify' => 1, 'score' => 98],
		['id' => 2, 'username' => 'demo', 'sex' => '女', 'city' => '上海', 'sign' => '演示用户', 'experience' => 45, 'logins' => 88, 'words' => 24, 'classify' => 2, 'score' => 86],
		['id' => 3, 'username' => 'layui', 'sex' => '男', 'city' => '杭州', 'sign' => '前端工程师', 'experience' => 63, 'logins' => 57, 'words' => 31, 'classify' => 1, 'score' => 92],
		['id' => 4, 'username' => 'thinkphp', 'sex' => '男', 'city' => '深圳', 'sign' => '后端工程师', 'experience' => 71, 'logins' => 64, 'words' => 18, 'classify' => 2, 'score' => 95],
	],
];
