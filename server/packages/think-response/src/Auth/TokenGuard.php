<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\Auth;

use think\Request;

/**
 * 令牌提取器：优先 Authorization 头（可配置 scheme），兼容 param token
 */
class TokenGuard
{
    public static function token(Request $request): ?string
    {
        $conf  = \Initearth\ThinkResponse\Auth\Jwt::config();
        $header = (string) $conf['header'];
        $scheme = (string) ($conf['scheme'] ?? 'Bearer');

        $authorization = $request->header($header, '');
        if ('' !== $authorization) {
            if (preg_match('/^' . preg_quote($scheme, '/') . '\s+(.+)$/i', $authorization, $matches)) {
                return trim($matches[1]);
            }
        }

        $param = $request->param('token', '');
        return '' !== $param ? (string) $param : null;
    }
}
