<?php
declare (strict_types = 1);

use app\middleware\Auth;
use think\facade\Route;

Route::get('api/health', function () {
	return json([
		'status'  => 'success',
		'code'    => 0,
		'message' => 'ok',
		'data'    => ['service' => 'mytsa-debug-backend'],
	]);
});

Route::post('admin/login', 'Admin/login');
Route::get('admin/me', 'Admin/me')->middleware(Auth::class);
Route::get('api/dashboard', 'Dashboard/index')->middleware(Auth::class);
Route::get('api/user.json', 'Dashboard/users')->middleware(Auth::class);
