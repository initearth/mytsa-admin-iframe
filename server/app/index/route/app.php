<?php
// +----------------------------------------------------------------------
// | index 应用路由：首页即文档页（/index），另含调试三件套与上传下载
// +----------------------------------------------------------------------
use think\facade\Route;

// 调试接口
Route::get('debug/sleep', 'index/sleep');
Route::get('debug/status', 'index/status');
Route::get('debug/broken', 'index/broken');

// 上传下载
Route::post('upload', 'index/upload');
Route::get('download', 'index/download');
