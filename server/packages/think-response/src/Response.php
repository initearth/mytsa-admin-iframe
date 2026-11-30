<?php
declare(strict_types=1);

namespace Initearth\ThinkResponse;

use Initearth\ThinkResponse\enums\HttpStatusCodeEnum;
use Initearth\ThinkResponse\enums\ResponseCodeEnum;
use Initearth\ThinkResponse\enums\TokenErrorEnum;
use think\Response as ThinkResponse;

/**
 * 统一响应封装（restful 严格模式）
 *
 * 成功：2xx 状态码 + { status: success, code, message, data, error: null }
 * 失败：4xx/5xx 状态码 + { status: fail, code, message, data: null, error }
 */
class Response
{
    /**
     * 成功响应（HTTP 200）
     */
    public static function success(mixed $data = null, ResponseCodeEnum|int|null $code = null, ?string $message = null, array $headers = []): ThinkResponse
    {
        [$code, $message] = self::resolveCode($code ?? ResponseCodeEnum::SUCCESS, $message);
        return self::json(self::envelope('success', $code, $message, $data, null), 200, $headers);
    }

    /**
     * 成功响应（HTTP 201），语义化别名
     */
    public static function ok(mixed $data = null, ResponseCodeEnum|int|null $code = null, ?string $message = null, array $headers = []): ThinkResponse
    {
        return self::success($data, $code, $message, $headers);
    }

    /**
     * 创建成功（HTTP 201）
     */
    public static function created(mixed $data = null, ResponseCodeEnum|int|null $code = null, ?string $message = null, array $headers = []): ThinkResponse
    {
        [$code, $message] = self::resolveCode($code ?? ResponseCodeEnum::SUCCESS, $message);
        return self::json(self::envelope('success', $code, $message, $data, null), 201, $headers);
    }

    /**
     * 无内容（HTTP 204，严格模式不输出 body）
     */
    public static function noContent(array $headers = []): ThinkResponse
    {
        return ThinkResponse::create('', 'html', 204)->header($headers);
    }

    /**
     * 通用失败响应，$httpStatus 必须是 4xx/5xx
     */
    public static function fail(int $httpStatus = 400, HttpStatusCodeEnum|ResponseCodeEnum|int|null $code = null, ?string $message = null, mixed $data = null, array $headers = []): ThinkResponse
    {
        if ($httpStatus < 400) {
            $httpStatus = 400;
        }
        if (null === $code) {
            $code = self::defaultBizCode($httpStatus);
        }
        [$code, $message] = self::resolveCode($code, $message, $httpStatus);
        $error = [
            'code'    => $code,
            'message' => $message,
        ];
        return self::json(self::envelope('fail', $code, $message, $data, $error), $httpStatus, $headers);
    }

    public static function errorBadRequest(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(400, $code ?? ResponseCodeEnum::CLIENT_PARAM_ERROR, $message, null, $headers);
    }

    public static function errorUnauthorized(?string $message = null, TokenErrorEnum|ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        if ($code instanceof TokenErrorEnum) {
            $code = self::tokenBizCode($code);
        }
        return self::fail(401, $code ?? ResponseCodeEnum::CLIENT_TOKEN_INVALID, $message, null, $headers);
    }

    public static function errorForbidden(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(403, $code ?? ResponseCodeEnum::CLIENT_FORBIDDEN, $message, null, $headers);
    }

    public static function errorNotFound(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(404, $code ?? ResponseCodeEnum::CLIENT_NOT_FOUND, $message, null, $headers);
    }

    public static function errorInternal(?string $message = null, ResponseCodeEnum|int|null $code = null, array $headers = []): ThinkResponse
    {
        return self::fail(500, $code ?? ResponseCodeEnum::SERVER_ERROR, $message, null, $headers);
    }

    /**
     * 构造统一信封
     */
    protected static function envelope(string $status, int $code, string $message, mixed $data, mixed $error): array
    {
        return [
            'status'  => $status,
            'code'    => $code,
            'message' => $message,
            'data'    => $data,
            'error'   => $error,
        ];
    }

    protected static function json(array $payload, int $httpStatus, array $headers = []): ThinkResponse
    {
        return ThinkResponse::create($payload, 'json', $httpStatus)->header($headers);
    }

    /**
     * 解析业务码与描述文案（枚举优先，语言包可用时优先走语言包）
     *
     * @return array{0: int, 1: string}
     */
    protected static function resolveCode(ResponseCodeEnum|TokenErrorEnum|HttpStatusCodeEnum|int $code, ?string $message, int $httpStatus = 200): array
    {
        $value = $code instanceof \BackedEnum ? $code->value : (int) $code;
        if (null === $message) {
            $message = $code instanceof \BackedEnum && method_exists($code, 'desc')
                ? $code->desc()
                : self::httpDesc($httpStatus);
        }
        return [$value, $message];
    }

    protected static function defaultBizCode(int $httpStatus): int
    {
        return match (true) {
            401 === $httpStatus     => ResponseCodeEnum::CLIENT_TOKEN_INVALID->value,
            403 === $httpStatus     => ResponseCodeEnum::CLIENT_FORBIDDEN->value,
            404 === $httpStatus     => ResponseCodeEnum::CLIENT_NOT_FOUND->value,
            $httpStatus >= 500      => ResponseCodeEnum::SERVER_ERROR->value,
            default                 => ResponseCodeEnum::CLIENT_PARAM_ERROR->value,
        };
    }

    protected static function tokenBizCode(TokenErrorEnum $error): int
    {
        return match ($error) {
            TokenErrorEnum::TOKEN_MISSING => ResponseCodeEnum::CLIENT_TOKEN_MISSING->value,
            TokenErrorEnum::TOKEN_EXPIRED => ResponseCodeEnum::CLIENT_TOKEN_EXPIRED->value,
            TokenErrorEnum::TOKEN_INVALID => ResponseCodeEnum::CLIENT_TOKEN_INVALID->value,
        };
    }

    protected static function httpDesc(int $httpStatus): string
    {
        try {
            $case = HttpStatusCodeEnum::from($httpStatus);
            return method_exists($case, 'desc') ? $case->desc() : $case->name;
        } catch (\ValueError) {
            return 'HTTP ' . $httpStatus;
        }
    }
}
