<?php
declare(strict_types=1);

namespace app\index\controller;

use app\BaseController;
use Initearth\ThinkResponse\Faker\DebugResponse;
use Initearth\ThinkResponse\Response;
use think\facade\View;
use think\Request;
use think\Response as ThinkResponse;

/**
 * index 应用（默认应用）：首页为在线接口调试控制台，
 * 另提供调试三件套与上传下载示例接口
 */
class Index extends BaseController
{
    public function hello($name = 'ThinkPHP8')
    {
        return 'hello,' . $name;
    }

    public function sleep(Request $request)
    {
        $seconds = min(max((float) $request->param('t', 1), 0), 5);
        return DebugResponse::delay($seconds, ['slept' => $seconds]);
    }

    public function status(Request $request)
    {
        $code = (int) $request->param('code', 500);
        return DebugResponse::status($code);
    }

    public function broken()
    {
        return DebugResponse::broken();
    }

    /**
     * GET /index（应用首页）：在线接口调试控制台
     * 模板：app/index/view/index/index.html（think-template）
     */
    public function index()
    {
        $rows = [
            ['method' => 'POST', 'path' => '/admin/login', 'auth' => '免', 'desc' => '登录，返回 JWT 并写入调试 Cookie'],
            ['method' => 'POST', 'path' => '/admin/refresh', 'auth' => '免', 'desc' => '刷新令牌（仅校验签名、忽略过期后重签）'],
            ['method' => 'GET', 'path' => '/admin/me', 'auth' => '需', 'desc' => '当前用户信息与令牌载荷'],
            ['method' => 'GET', 'path' => '/admin/secure', 'auth' => '需', 'desc' => '受保护资源示例'],
            ['method' => 'POST', 'path' => '/admin/logout', 'auth' => '需', 'desc' => '登出（清除调试 Cookie）'],
            ['method' => 'GET', 'path' => '/index/debug/sleep?t=1', 'auth' => '免', 'desc' => '延迟响应（0~5 秒）'],
            ['method' => 'GET', 'path' => '/index/debug/status?code=500', 'auth' => '免', 'desc' => '指定 HTTP 状态码的失败信封'],
            ['method' => 'GET', 'path' => '/index/debug/broken', 'auth' => '免', 'desc' => '返回损坏 JSON（模拟异常响应）'],
            ['method' => 'POST', 'path' => '/index/upload', 'auth' => '免', 'desc' => '上传文件到 public/uploads/'],
            ['method' => 'GET', 'path' => '/index/download?name=...', 'auth' => '免', 'desc' => '下载已上传文件'],
        ];

        return View::fetch('index', ['rows' => $rows]);
    }

    public function upload(Request $request)
    {
        $file = $request->file('file');
        if (null === $file) {
            return Response::errorBadRequest('缺少上传文件字段 file');
        }

        $dir = $this->uploadDir();
        if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
            return Response::errorInternal('上传目录创建失败');
        }

        $original = (string) $file->getOriginalName();
        $ext      = (string) $file->getOriginalExtension();
        $saveName = date('Ymd') . '/' . bin2hex(random_bytes(8)) . ('' !== $ext ? '.' . $ext : '');
        $target   = $dir . '/' . $saveName;

        if (!is_dir(dirname($target)) && !mkdir(dirname($target), 0755, true)) {
            return Response::errorInternal('上传子目录创建失败');
        }
        if (!@file_put_contents($target, file_get_contents($file->getPathname()))) {
            return Response::errorInternal('文件保存失败');
        }

        return Response::created([
            'original'  => $original,
            'save_name' => $saveName,
            'size'      => filesize($target),
            'url'       => '/uploads/' . $saveName,
            'download'  => '/index/download?name=' . rawurlencode($saveName),
        ]);
    }

    public function download(Request $request)
    {
        $name = (string) $request->param('name', '');
        if ('' === $name) {
            return Response::errorBadRequest('缺少参数 name');
        }
        // 防目录穿越
        $name  = str_replace('\\', '/', $name);
        $parts = explode('/', $name);
        foreach ($parts as $part) {
            if ('' === $part || '.' === $part || '..' === $part) {
                return Response::errorBadRequest('非法文件名');
            }
        }

        $path = $this->uploadDir() . '/' . $name;
        if (!is_file($path)) {
            return Response::errorNotFound('文件不存在');
        }

        $content  = (string) file_get_contents($path);
        $basename = basename($path);
        $ascii    = preg_replace('/[^\x20-\x7e]/', '_', $basename);

        return ThinkResponse::create($content)
            ->contentType('application/octet-stream')
            ->header([
                'Content-Disposition' => 'attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($basename),
            ]);
    }

    protected function uploadDir(): string
    {
        return dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'uploads';
    }
}
