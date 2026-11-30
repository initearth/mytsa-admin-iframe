<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse\enums;

use Initearth\ThinkResponse\support\EnumEnhance;

/**
 * HTTP 状态码枚举（int backed）
 */
enum HttpStatusCodeEnum: int
{
    use EnumEnhance;

    case CONTINUE            = 100;
    case SWITCHING_PROTOCOLS = 101;
    case OK                  = 200;
    case CREATED             = 201;
    case ACCEPTED            = 202;
    case NO_CONTENT          = 204;
    case PARTIAL_CONTENT     = 206;
    case MOVED_PERMANENTLY   = 301;
    case FOUND               = 302;
    case NOT_MODIFIED        = 304;
    case BAD_REQUEST         = 400;
    case UNAUTHORIZED        = 401;
    case FORBIDDEN           = 403;
    case NOT_FOUND           = 404;
    case METHOD_NOT_ALLOWED  = 405;
    case REQUEST_TIMEOUT     = 408;
    case CONFLICT            = 409;
    case PAYLOAD_TOO_LARGE   = 413;
    case UNSUPPORTED_MEDIA   = 415;
    case UNPROCESSABLE       = 422;
    case TOO_MANY_REQUESTS   = 429;
    case INTERNAL_ERROR      = 500;
    case NOT_IMPLEMENTED     = 501;
    case BAD_GATEWAY         = 502;
    case SERVICE_UNAVAILABLE = 503;
    case GATEWAY_TIMEOUT     = 504;

    protected function fallbackDesc(): string
    {
        return match ($this) {
            self::CONTINUE            => '继续',
            self::SWITCHING_PROTOCOLS => '切换协议',
            self::OK                  => '成功',
            self::CREATED             => '已创建',
            self::ACCEPTED            => '已接受',
            self::NO_CONTENT          => '无内容',
            self::PARTIAL_CONTENT     => '部分内容',
            self::MOVED_PERMANENTLY   => '永久移动',
            self::FOUND               => '临时移动',
            self::NOT_MODIFIED        => '未修改',
            self::BAD_REQUEST         => '请求错误',
            self::UNAUTHORIZED        => '未授权',
            self::FORBIDDEN           => '禁止访问',
            self::NOT_FOUND           => '资源不存在',
            self::METHOD_NOT_ALLOWED  => '方法不允许',
            self::REQUEST_TIMEOUT     => '请求超时',
            self::CONFLICT            => '资源冲突',
            self::PAYLOAD_TOO_LARGE   => '请求体过大',
            self::UNSUPPORTED_MEDIA   => '不支持的媒体类型',
            self::UNPROCESSABLE       => '参数校验失败',
            self::TOO_MANY_REQUESTS   => '请求过于频繁',
            self::INTERNAL_ERROR      => '服务器内部错误',
            self::NOT_IMPLEMENTED     => '功能未实现',
            self::BAD_GATEWAY         => '网关错误',
            self::SERVICE_UNAVAILABLE => '服务不可用',
            self::GATEWAY_TIMEOUT     => '网关超时',
        };
    }
}
