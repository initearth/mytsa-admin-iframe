<?php
declare(strict_types=1);

namespace app\controller;

use app\BaseController;
use Initearth\ThinkResponse\Faker\DebugResponse;
use think\Request;

/**
 * 调试接口：延迟、指定状态码、损坏 JSON
 */
class Debug extends BaseController
{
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
}
