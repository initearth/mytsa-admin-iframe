<?php
declare (strict_types = 1);

namespace app\controller;

use app\BaseController;

class Dashboard extends BaseController
{
	public function index()
	{
		return json([
			'status'  => 'success',
			'code'    => 0,
			'message' => 'ok',
			'data'    => config('debug.dashboard') ?: [],
		]);
	}

	// Layui 表格直接读取 code/msg/count/data，不能套统一信封。
	public function users()
	{
		$users = config('debug.users') ?: [];

		return json([
			'code'  => 0,
			'msg'   => '',
			'count' => count($users),
			'data'  => $users,
		]);
	}
}
