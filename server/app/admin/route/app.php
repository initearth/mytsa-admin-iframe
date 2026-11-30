<?php
// +----------------------------------------------------------------------
// | admin 应用路由：
// | - 页面入口（后台调试，复用前端 src/ 资源）：/admin 主界面入口、/admin/login 登录页
// | - 认证接口：login/refresh 白名单，其余需令牌
// +----------------------------------------------------------------------
use think\facade\Route;

// 页面入口
Route::get('login', 'index/login');

// 认证接口
Route::post('login', 'admin/login');
Route::post('refresh', 'admin/refresh');

Route::get('me', 'admin/me')->middleware('auth_check');
Route::get('secure', 'admin/secure')->middleware('auth_check');
Route::post('logout', 'admin/logout')->middleware('auth_check');
