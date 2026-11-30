<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\enums;

use Initearth\ThinkResponse\support\EnumEnhance;

/**
 * 业务响应码枚举（int backed）
 */
enum ResponseCodeEnum: int
{
    use EnumEnhance;

    /** 通用成功 */
    case SUCCESS = 0;
    /** 通用失败 */
    case ERROR = 1;
    /** 登录成功 */
    case SERVICE_LOGIN_SUCCESS = 10000;
    /** 登录失败 */
    case SERVICE_LOGIN_ERROR = 10001;
    /** 客户端参数错误 */
    case CLIENT_PARAM_ERROR = 400001;
    /** 客户端校验失败 */
    case CLIENT_VALIDATE_ERROR = 400002;
    /** 令牌缺失 */
    case CLIENT_TOKEN_MISSING = 401003;
    /** 令牌过期 */
    case CLIENT_TOKEN_EXPIRED = 401001;
    /** 令牌无效 */
    case CLIENT_TOKEN_INVALID = 401002;
    /** 禁止访问 */
    case CLIENT_FORBIDDEN = 403001;
    /** 资源不存在 */
    case CLIENT_NOT_FOUND = 404001;
    /** 服务器内部错误 */
    case SERVER_ERROR = 500001;

    protected function fallbackDesc(): string
    {
        return match ($this) {
            self::SUCCESS              => '成功',
            self::ERROR                => '失败',
            self::SERVICE_LOGIN_SUCCESS => '登录成功',
            self::SERVICE_LOGIN_ERROR  => '账号或密码错误',
            self::CLIENT_PARAM_ERROR   => '请求参数错误',
            self::CLIENT_VALIDATE_ERROR => '数据校验失败',
            self::CLIENT_TOKEN_MISSING => '缺少认证令牌',
            self::CLIENT_TOKEN_EXPIRED => '认证令牌已过期',
            self::CLIENT_TOKEN_INVALID => '认证令牌无效',
            self::CLIENT_FORBIDDEN     => '禁止访问该资源',
            self::CLIENT_NOT_FOUND     => '请求的资源不存在',
            self::SERVER_ERROR         => '服务器内部错误',
        };
    }
}
