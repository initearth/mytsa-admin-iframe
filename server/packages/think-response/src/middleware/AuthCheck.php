<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\middleware;

use Closure;
use Initearth\ThinkResponse\Auth\Jwt;
use Initearth\ThinkResponse\Auth\TokenGuard;
use Initearth\ThinkResponse\enums\TokenErrorEnum;
use Initearth\ThinkResponse\exception\UnauthorizedException;
use think\Request;
use think\Response;

/**
 * JWT 鉴权中间件：白名单直通，其余请求必须携带有效令牌
 */
class AuthCheck
{
    public function handle(Request $request, Closure $next): Response
    {
        $whitelist = (array) (\think\facade\Config::get('think-response.whitelist', []));
        if (self::inWhitelist($request->pathinfo(), $whitelist)) {
            return $next($request);
        }

        $token = TokenGuard::token($request);
        if (null === $token || '' === $token) {
            throw new UnauthorizedException(TokenErrorEnum::TOKEN_MISSING);
        }

        Jwt::parse($token);
        return $next($request);
    }

    /**
     * 白名单匹配：精确匹配或以 * 结尾的前缀匹配
     */
    public static function inWhitelist(string $path, array $whitelist): bool
    {
        $path = strtolower(trim($path, '/'));
        foreach ($whitelist as $pattern) {
            $pattern = strtolower(trim((string) $pattern, '/'));
            if ('' === $pattern) {
                continue;
            }
            if (str_ends_with($pattern, '*')) {
                if (str_starts_with($path, rtrim($pattern, '*'))) {
                    return true;
                }
            } elseif ($path === $pattern) {
                return true;
            }
        }
        return false;
    }
}
