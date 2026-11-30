<?php
declare(strict_types=1);

namespace app\controller;

use app\BaseController;
use Initearth\ThinkResponse\Response;
use think\Request;
use think\Response as ThinkResponse;

/**
 * 上传下载示例（存储目录 public/uploads）
 */
class File extends BaseController
{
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
            'download'  => '/api/download?name=' . rawurlencode($saveName),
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
        return dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'uploads';
    }
}
