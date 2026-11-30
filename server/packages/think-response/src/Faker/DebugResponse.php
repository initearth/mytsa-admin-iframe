<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\Faker;

use Initearth\ThinkResponse\Response;
use think\Response as ThinkResponse;

/**
 * 调试响应构造器：延迟、指定状态码、损坏 JSON
 */
class DebugResponse
{
    /**
     * 延迟 $seconds 秒后返回成功信封（模拟慢接口）
     */
    public static function delay(float $seconds, mixed $data = null): ThinkResponse
    {
        usleep((int) round($seconds * 1_000_000));
        return Response::success($data);
    }

    /**
     * 返回指定 HTTP 状态码的失败信封
     */
    public static function status(int $status, ?string $message = null): ThinkResponse
    {
        return Response::fail($status, null, $message);
    }

    /**
     * 返回损坏的 JSON（模拟异常响应体）
     */
    public static function broken(): ThinkResponse
    {
        return ThinkResponse::create('{"status":"broken', 'html', 200);
    }
}
