<?php
declare(strict_types=1);

namespace app\admin\controller;

use app\BaseController;
use Initearth\ThinkResponse\Auth\Jwt;
use Initearth\ThinkResponse\Auth\TokenGuard;
use Initearth\ThinkResponse\enums\ResponseCodeEnum;
use Initearth\ThinkResponse\enums\TokenErrorEnum;
use Initearth\ThinkResponse\Response;
use think\Request;

/**
 * admin 应用：认证控制器（登录 / 刷新 / 登出 / 当前用户）
 * 调试账号硬编码 admin/123456，仅供演示，禁止生产使用
 */
class Admin extends BaseController
{
    private const DEBUG_USER     = 'admin';
    private const DEBUG_PASSWORD = '123456';

    public function login(Request $request)
    {
        $username = (string) $request->param('username', '');
        $password = (string) $request->param('password', '');

        if ('' === $username || '' === $password) {
            return Response::errorBadRequest('username 和 password 不能为空');
        }

        if (self::DEBUG_USER !== $username || self::DEBUG_PASSWORD !== $password) {
            return Response::fail(401, ResponseCodeEnum::SERVICE_LOGIN_ERROR);
        }

        $token = Jwt::issue($username);

        // 后台调试登录态：同时写入 Cookie，供 /admin 入口页校验
        $response = Response::success(array_merge($token, [
            'user' => ['username' => $username, 'nickname' => '管理员'],
        ]), ResponseCodeEnum::SERVICE_LOGIN_SUCCESS);
        return $response->header([
            'Set-Cookie' => sprintf(
                'mytsa-token=%s; Path=/; Max-Age=%d; SameSite=Lax',
                $token['token'],
                (int) $token['ttl']
            ),
        ]);
    }

    public function refresh(Request $request)
    {
        $token = TokenGuard::token($request);
        if (null === $token || '' === $token) {
            return Response::errorUnauthorized(null, TokenErrorEnum::TOKEN_MISSING);
        }

        // 刷新只校验签名、忽略过期，重签发新令牌
        $newToken = Jwt::refresh($token);
        return Response::success($newToken);
    }

    public function logout(Request $request)
    {
        $token = TokenGuard::token($request);
        $payload = null !== $token ? Jwt::parse($token) : [];
        // JWT 无状态：客户端删除本地令牌即视为登出；此处仅返回确认并清除调试 Cookie
        $response = Response::success([
            'username' => $payload['sub'] ?? null,
        ]);
        return $response->header([
            'Set-Cookie' => 'mytsa-token=; Path=/; Max-Age=0; SameSite=Lax',
        ]);
    }

    public function me(Request $request)
    {
        $token   = TokenGuard::token($request);
        $payload = Jwt::parse((string) $token);

        return Response::success([
            'username' => $payload['sub'] ?? null,
            'claims'   => [
                'iat' => $payload['iat'] ?? null,
                'nbf' => $payload['nbf'] ?? null,
                'exp' => $payload['exp'] ?? null,
                'jti' => $payload['jti'] ?? null,
            ],
            'headers'  => [
                'user-agent'       => $request->header('user-agent', ''),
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
