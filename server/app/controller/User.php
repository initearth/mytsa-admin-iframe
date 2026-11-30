<?php
declare(strict_types=1);

namespace app\controller;

use app\BaseController;
use Initearth\ThinkResponse\Auth\Jwt;
use Initearth\ThinkResponse\Auth\TokenGuard;
use Initearth\ThinkResponse\Response;
use think\Request;

/**
 * 需要鉴权的示例接口：回显令牌载荷与请求头
 */
class User extends BaseController
{
    public function me(Request $request)
    {
        $token   = TokenGuard::token($request);
        $payload = Jwt::parse((string) $token);

        return Response::success([
            'username' => $payload['sub'] ?? null,
            'claims'   => [
                'iat'        => $payload['iat'] ?? null,
                'nbf'        => $payload['nbf'] ?? null,
                'exp'        => $payload['exp'] ?? null,
                'jti'        => $payload['jti'] ?? null,
            ],
            'headers'  => [
                'user-agent' => $request->header('user-agent', ''),
                'x-requested-with' => $request->header('x-requested-with', ''),
            ],
        ]);
    }

    public function secure(Request $request)
    {
        $token   = TokenGuard::token($request);
        $payload = Jwt::parse((string) $token);

        return Response::success([
            'message'       => '这是受保护的资源',
            'authorization' => $request->header('authorization', ''),
            'sub'           => $payload['sub'] ?? null,
        ]);
    }
}
