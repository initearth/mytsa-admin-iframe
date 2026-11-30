<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\enums;

use Initearth\ThinkResponse\support\EnumEnhance;

/**
 * 令牌错误类型枚举（string backed）
 */
enum TokenErrorEnum: string
{
    use EnumEnhance;

    case TOKEN_MISSING = 'missing';
    case TOKEN_EXPIRED = 'expired';
    case TOKEN_INVALID = 'invalid';

    protected function fallbackDesc(): string
    {
        return match ($this) {
            self::TOKEN_MISSING => '缺少认证令牌',
            self::TOKEN_EXPIRED => '认证令牌已过期',
            self::TOKEN_INVALID => '认证令牌无效',
        };
    }
}
