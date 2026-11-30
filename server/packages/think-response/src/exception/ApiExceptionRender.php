<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\exception;

use Initearth\ThinkResponse\Response;
use think\exception\Handle;
use think\Request;
use think\Response as ThinkResponse;
use Throwable;

/**
 * 统一异常渲染器：UnauthorizedException 输出 401 信封，其余走框架默认
 */
class ApiExceptionRender extends Handle
{
    protected $ignoreReport = [
        \think\exception\HttpException::class,
        \think\exception\HttpResponseException::class,
        \think\db\exception\ModelNotFoundException::class,
        \think\db\exception\DataNotFoundException::class,
        \think\exception\ValidateException::class,
        UnauthorizedException::class,
    ];

    public function render(Request $request, Throwable $e): ThinkResponse
    {
        if ($e instanceof UnauthorizedException) {
            return Response::errorUnauthorized($e->getMessage(), $e->getTokenError());
        }
        return parent::render($request, $e);
    }
}
