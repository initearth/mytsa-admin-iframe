<?php
// +----------------------------------------------------------------------
// | API 路由（统一响应信封，严格 restful 状态码）
// +----------------------------------------------------------------------
use think\facade\Route;

Route::group('api', function () {

    // 登录与令牌（白名单，无需令牌）
    Route::post('login', 'auth/login');
    Route::post('refresh', 'auth/refresh');

    // 需要鉴权
    Route::get('me', 'user/me')->middleware('auth_check');
    Route::get('secure', 'user/secure')->middleware('auth_check');
    Route::post('logout', 'auth/logout')->middleware('auth_check');

    // 调试接口
    Route::get('debug/sleep', 'debug/sleep');
    Route::get('debug/status', 'debug/status');
    Route::get('debug/broken', 'debug/broken');

    // 上传下载
    Route::post('upload', 'file/upload');
    Route::get('download', 'file/download');
});
